"""Build bounded offline IST country packs from official GeoNames UTF-8 dumps.
No live location requests, no population cutoff, no third-party code."""
import argparse
import hashlib
import json
import math
import re
import tempfile
import unicodedata
import zipfile
from collections import Counter
from pathlib import Path
from contextlib import ExitStack

SCHEMA = "ist.geonames.pack.v1"
MAX_ROWS = 5000
MAX_PAYLOAD = 15 * 1024 * 1024
CC = re.compile(r"^[A-Z]{2}$")
FEATURE = re.compile(r"^(P\.[A-Z0-9]+|A\.ADM[1-5])$")
# Preserve current settlements including zero/unknown population. Exclude explicitly historical/abandoned/destroyed.
EXCLUDE = {"P.PPLH", "P.PPLQ", "P.PPLW"}

def clean(s, limit=180):
    s = "".join(c for c in s if ord(c) >= 32 and ord(c) != 127).strip()
    # Match JavaScript UTF-16 length limit, without splitting Unicode characters.
    return s.encode("utf-16-le")[:limit*2].decode("utf-16-le", errors="ignore")

def sha(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024*1024), b""):
            h.update(block)
    return h.hexdigest()

def compact(x):
    return json.dumps(x, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")

def fields(line):
    r = line.rstrip("\r\n").split("\t")
    if len(r) != 19:
        return None
    country, feature = r[8], r[6]+"."+r[7]
    if not CC.fullmatch(country) or not FEATURE.fullmatch(feature) or feature in EXCLUDE:
        return None
    try:
        i, lat, lon = int(r[0]), float(r[4]), float(r[5])
        if not (0 < i <= 2147483647 and math.isfinite(lat) and math.isfinite(lon) and abs(lat)<=90 and abs(lon)<=180 and clean(r[1])):
            return None
    except ValueError:
        return None
    return r

def admin_key(r, level):
    codes = tuple(r[10:10+level])
    return codes if all(codes) else None

def country_pack(raw, country, snapshot, out, tmp):
    admin = {}
    with raw.open(encoding="utf-8") as src:
        for line in src:
            r = fields(line)
            if r and r[6] == "A" and r[7] in {"ADM1","ADM2","ADM3","ADM4"}:
                k = admin_key(r,int(r[7][-1]))
                if k is not None:
                    admin.setdefault(k, clean(r[1]))
    counts=Counter()
    ids=set()
    chunks=[]
    rows=[]
    payload=2
    def flush():
        nonlocal rows,payload
        if not rows:
            return
        file=tmp/("%s-%06d.rows"%(country,len(chunks)+1))
        file.write_bytes(b"["+b",".join(rows)+b"]")
        chunks.append(file)
        rows=[]
        payload=2
    with raw.open(encoding="utf-8") as src:
        for line in src:
            r=fields(line)
            if not r:
                continue
            i=int(r[0])
            if i in ids:
                counts["duplicate_ids"]+=1
                continue
            ids.add(i)
            name=clean(r[1])
            aliases=[]
            seen={name.casefold()}
            for a in [r[2],*r[3].split(",")]:
                a=clean(a)
                if not a or a.casefold() in seen:
                    continue
                seen.add(a.casefold())
                if len(aliases)>=32:
                    counts["aliases_omitted"]+=1
                    continue
                # bound index size on unusually verbose alternate names
                candidate=" ".join([name,*aliases,a])
                if len(re.findall(r"[^\W_]+",candidate,flags=re.UNICODE))>200:
                    counts["aliases_omitted"]+=1
                    continue
                aliases.append(a)
            labels=[]
            for level in range(1,5):
                k=admin_key(r,level)
                if k is None:
                    break
                label=admin.get(k)
                if label:
                    labels.append(label)
                else:
                    labels.append("ADM"+str(level)+":"+clean(k[-1],100))
                    counts["missing_admin_labels"]+=1
            row=[i,name,aliases,float(r[4]),float(r[5]),r[6]+"."+r[7],labels,clean(r[17],80)]
            encoded=compact(row)
            if len(rows)>=MAX_ROWS or payload+len(encoded)+1>MAX_PAYLOAD:
                flush()
            rows.append(encoded)
            payload+=len(encoded)+1
            counts["places"]+=1
            counts[r[6]]+=1
    flush()
    if not chunks:
        return None
    target=out/("IST-GeoNames-"+country+".zip")
    with zipfile.ZipFile(target,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=6,allowZip64=True) as z:
        for n,file in enumerate(chunks,1):
            header={"schema":SCHEMA,"source":"GeoNames","country":country,"snapshot":snapshot,"part":n,"parts":len(chunks)}
            data=compact(header)[:-1]+b',"rows":'+file.read_bytes()+b"}"
            if len(data)>16*1024*1024:
                raise ValueError("Oversized pack")
            z.writestr("IST-GeoNames-%s-%06d.json"%(country,n),data)
            file.unlink()
    return {"country":country,"parts":len(chunks),"archive":target.name,"bytes":target.stat().st_size,"sha256":sha(target),**counts}

def build(source,out,scope):
    out.mkdir(parents=True,exist_ok=True)
    snapshot=sha(source)
    expected=("allCountries" if scope=="ALL" else scope)+".txt"
    counters=Counter()
    with tempfile.TemporaryDirectory() as td:
        tmp=Path(td)
        # Spool per country; never load the global dataset into memory.
        with zipfile.ZipFile(source) as z, ExitStack() as stack:
            info=z.getinfo(expected)
            if info.file_size>12*1024**3:
                raise ValueError("Source dump too large")
            import io
            reader=stack.enter_context(io.TextIOWrapper(z.open(info),encoding="utf-8",errors="strict"))
            handles={}
            for line in reader:
                counters["input_rows"]+=1
                r=fields(line)
                if r is None:
                    counters["excluded_or_invalid"]+=1
                    continue
                country=r[8]
                if scope!="ALL" and country!=scope:
                    counters["other_country"]+=1
                    continue
                if country not in handles:
                    handles[country]=stack.enter_context((tmp/(country+".tsv")).open("w",encoding="utf-8"))
                handles[country].write(line)
        result=[]
        for raw in sorted(tmp.glob("*.tsv")):
            report=country_pack(raw,raw.stem,snapshot,out,tmp)
            if report:
                result.append(report)
                print(json.dumps(report,ensure_ascii=False),flush=True)
        if not result:
            raise ValueError("No eligible country records")
        manifest={"schema":"ist.geonames.catalog.v1","source":"GeoNames","source_url":"https://download.geonames.org/export/dump/"+("allCountries" if scope=="ALL" else scope)+".zip","attribution":"GeoNames, https://www.geonames.org/; Creative Commons Attribution (CC BY). Modified by IST: feature selection, admin labels, aliases capped, country partitioning.","license_url":"https://www.geonames.org/export/","snapshot":snapshot,"scope":scope,"countries":result,"total_places":sum(x["places"] for x in result),**counters}
        (out/"catalog.json").write_bytes(json.dumps(manifest,ensure_ascii=False,indent=2).encode("utf-8"))
        (out/"ATTRIBUTION.txt").write_text(manifest["attribution"]+"\nSource: "+manifest["source_url"]+"\nLicense terms: "+manifest["license_url"]+"\nData provided as is; no guarantee of completeness or accuracy.\n",encoding="utf-8")
        print(json.dumps({k:v for k,v in manifest.items() if k!="countries"},ensure_ascii=False),flush=True)
        return manifest

def self_test():
    with tempfile.TemporaryDirectory() as d:
        root=Path(d)
        def row(i,name,feature,lat="-6.9",lon="110.4",country="ID",alias=""):
            a=[str(i),name,name,alias,lat,lon,*feature.split("."),country,"","07","01","02","","0","","","Asia/Jakarta","2026-01-01"]
            return "\t".join(a)+"\n"
        source=root/"ID.zip"
        with zipfile.ZipFile(source,"w") as z:
            z.writestr("ID.txt",row(1,"Jawa Tengah","A.ADM1")+row(2,"Desa Uji","P.PPL",alias="Desa Test")+row(2,"Duplikat","P.PPL")+row(3,"Lama","P.PPLH")+row(4,"Invalid","P.PPL",lat="91")+row(5,"Other","P.PPL",country="US"))
        m=build(source,root/"out","ID")
        assert m["total_places"]==2 and m["countries"][0]["duplicate_ids"]==1
        with zipfile.ZipFile(root/"out"/"IST-GeoNames-ID.zip") as z:
            p=json.loads(z.read(z.namelist()[0]))
            assert p["schema"]==SCHEMA and p["parts"]==1
            assert p["rows"][1][1]=="Desa Uji" and p["rows"][1][2]==["Desa Test"] and p["rows"][1][6][0]=="Jawa Tengah"
        print("GeoNames generator synthetic fixture PASS")

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--source",type=Path)
    parser.add_argument("--out",type=Path)
    parser.add_argument("--scope",default="ID")
    parser.add_argument("--self-test",action="store_true")
    args=parser.parse_args()
    if args.self_test:
        self_test()
    elif args.source and args.out and (args.scope=="ALL" or CC.fullmatch(args.scope)):
        build(args.source,args.out,args.scope)
    else:
        parser.error("Supply --source, --out and --scope ID/ALL (or another ISO country code)")
