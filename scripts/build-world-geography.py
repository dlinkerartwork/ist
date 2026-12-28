"""Compile verified GeoNames country packs into portable, read-only FTS4 SQLite databases."""
import argparse
import hashlib
import json
import math
import re
import sqlite3
import tempfile
import unicodedata
import zipfile
from pathlib import Path

SCHEMA="ist.geography.sqlite.v1"
PACK="ist.geonames.pack.v1"
CC=re.compile(r"[A-Z]{2}")
SNAP=re.compile(r"[a-f0-9]{64}")

def sha(file):
    h=hashlib.sha256()
    with file.open("rb") as src:
        for b in iter(lambda:src.read(1024*1024),b""):
            h.update(b)
    return h.hexdigest()

def create_db(path, rows):
    with sqlite3.connect(path) as db:
        db.executescript("""
        PRAGMA journal_mode=OFF;
        PRAGMA synchronous=OFF;
        PRAGMA temp_store=MEMORY;
        CREATE TABLE places(id INTEGER PRIMARY KEY,name TEXT NOT NULL,aliases TEXT NOT NULL,
          admin TEXT NOT NULL,admin_json TEXT NOT NULL,lat REAL NOT NULL,lon REAL NOT NULL,
          feature TEXT NOT NULL,zone TEXT NOT NULL);
        CREATE VIRTUAL TABLE names USING fts4(name,aliases,admin,content='places',tokenize=unicode61);
        """)
        db.executemany("INSERT INTO places VALUES(?,?,?,?,?,?,?,?,?)",rows)
        db.execute("INSERT INTO names(names) VALUES('rebuild')")
        db.execute("INSERT INTO names(names) VALUES('optimize')")
        db.execute("INSERT INTO names(names) VALUES('integrity-check')")
        count=db.execute("SELECT count(*) FROM places").fetchone()[0]
        if db.execute("PRAGMA integrity_check").fetchone()[0]!="ok":
            raise ValueError("SQLite integrity failure")
    return count

def normalized(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s) if not unicodedata.category(c).startswith('M')).lower()

def convert(r):
    if not isinstance(r,list) or len(r)!=8:
        raise ValueError("Invalid record")
    i,n,a,lat,lon,f,adm,z=r
    if type(i)!=int or not 0<i<=2147483647 or not isinstance(n,str) or not n.strip() or not isinstance(a,list) or len(a)>32 or not isinstance(adm,list) or len(adm)>4 or not all(isinstance(s,str) for s in [*a,*adm,f,z]) or not re.fullmatch(r"P\.[A-Z0-9]+|A\.ADM[1-5]",f) or not isinstance(lat,(int,float)) or not isinstance(lon,(int,float)) or not math.isfinite(lat) or not math.isfinite(lon) or abs(lat)>90 or abs(lon)>180:
        raise ValueError("Invalid record "+str(i))
    return i,n," ".join(normalized(s) for s in [n,*a])," ".join(normalized(s) for s in adm),json.dumps(adm,ensure_ascii=False,separators=(",",":")),lat,lon,f,z

def compile_country(src,record,snapshot,dest):
    cc=record["country"];archive=src/("IST-GeoNames-"+cc+".zip")
    if sha(archive)!=record["sha256"]:
        raise ValueError("Source archive checksum mismatch "+cc)
    with zipfile.ZipFile(archive) as z:
        names=["IST-GeoNames-%s-%06d.json"%(cc,n) for n in range(1,record["parts"]+1)]
        if sorted(z.namelist())!=names:
            raise ValueError("Unexpected source members "+cc)
        def rows():
            for n,name in enumerate(names,1):
                if z.getinfo(name).file_size>16*1024*1024:
                    raise ValueError("Oversized source part")
                p=json.loads(z.read(name))
                if (p["schema"],p["source"],p["country"],p["snapshot"],p["part"],p["parts"])!=(PACK,"GeoNames",cc,snapshot,n,record["parts"]) or not 0<len(p["rows"])<=5000:
                    raise ValueError("Source part metadata mismatch")
                for r in p["rows"]:
                    yield convert(r)
        count=create_db(dest,rows())
    if count!=record["places"]:
        raise ValueError("Record count mismatch "+cc)
    return {"country":cc,"count":count,"bytes":dest.stat().st_size,"sha256":sha(dest)}

def build(src,out):
    catalog=json.loads((src/"catalog.json").read_text(encoding="utf-8"))
    if catalog["schema"]!="ist.geonames.catalog.v1" or catalog["source"]!="GeoNames" or catalog["scope"]!="ALL" or not SNAP.fullmatch(catalog["snapshot"]):
        raise ValueError("Expected a worldwide GeoNames catalog")
    countries=catalog["countries"]
    if len(countries)<240 or len({x["country"] for x in countries})!=len(countries) or sum(x["places"] for x in countries)!=catalog["total_places"] or catalog["total_places"]<5000000:
        raise ValueError("Incomplete worldwide data")
    out.mkdir(parents=True,exist_ok=True)
    if any(out.iterdir()):
        raise ValueError("Output directory must be empty")
    records=[]
    for c in sorted(countries,key=lambda c:c["country"]):
        cc=c["country"]
        if not CC.fullmatch(cc):
            raise ValueError("Invalid country code")
        record=compile_country(src,c,catalog["snapshot"],out/(cc+".db"))
        records.append(record)
        print(json.dumps(record),flush=True)
    m={"schema":SCHEMA,"snapshot":catalog["snapshot"],"source":"GeoNames","source_url":catalog["source_url"],"attribution":catalog["attribution"],"license_url":catalog["license_url"],"total_places":sum(x["count"] for x in records),"countries":records}
    (out/"catalog.json").write_text(json.dumps(m,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    (out/"ATTRIBUTION.txt").write_text(m["attribution"]+"\nSource: "+m["source_url"]+"\nLicense terms: "+m["license_url"]+"\nNo warranty of completeness or accuracy.\n",encoding="utf-8")
    print(json.dumps({"countries":len(records),"total_places":m["total_places"],"bytes":sum(x["bytes"] for x in records),"snapshot":m["snapshot"]}),flush=True)

def verify(root,apk=None):
    if apk:
        with zipfile.ZipFile(apk) as z:
            prefix="assets/assets/geography/"
            catalog=json.loads(z.read(prefix+"catalog.json"))
            for c in catalog["countries"]:
                h=hashlib.sha256();size=0
                with z.open(prefix+c["country"]+".db") as f:
                    for b in iter(lambda:f.read(1024*1024),b""):
                        h.update(b);size+=len(b)
                if size!=c["bytes"] or h.hexdigest()!=c["sha256"]:
                    raise ValueError("APK geography mismatch "+c["country"])
            if z.read(prefix+"catalog.json")!=(root/"catalog.json").read_bytes() or z.read(prefix+"ATTRIBUTION.txt")!=(root/"ATTRIBUTION.txt").read_bytes():
                raise ValueError("APK catalog/attribution mismatch")
    else:
        catalog=json.loads((root/"catalog.json").read_text(encoding="utf-8"))
        for c in catalog["countries"]:
            f=root/(c["country"]+".db")
            if f.stat().st_size!=c["bytes"] or sha(f)!=c["sha256"]:
                raise ValueError("Installed geography mismatch "+c["country"])
    if catalog["schema"]!=SCHEMA or len(catalog["countries"])<240 or catalog["total_places"]<5000000 or sum(x["count"] for x in catalog["countries"])!=catalog["total_places"]:
        raise ValueError("Incomplete embedded world database")
    print("Embedded geography verified:",len(catalog["countries"]),catalog["total_places"],catalog["snapshot"])

def self_test():
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/"ID.db"
        rows=[convert([1,"Srondol Wetan",["Śrondol","Test Village"],-7.04,110.43,"P.PPL",["Jawa Tengah","Banyumanik"],"Asia/Jakarta"]),convert([2,"Srondol Kulon",[],-7.05,110.42,"P.PPL",["Semarang"],"Asia/Jakarta"])]
        rows.append(convert([3,"दिल्ली",["Delhi"],28.6,77.2,"P.PPL",["भारत"],"Asia/Kolkata"]))
        assert create_db(path,rows)==3
        with sqlite3.connect("file:"+path.as_posix()+"?mode=ro",uri=True) as db:
            q="SELECT p.id FROM names JOIN places p ON p.id=names.docid WHERE names MATCH ?"
            assert db.execute(q,("srond* admin:banyu*",)).fetchall()==[(1,)]
            assert db.execute(q,("vill*",)).fetchall()==[(1,)]
            assert db.execute(q,("srond*",)).fetchall()==[(1,),(2,)]
            assert db.execute(q,(normalized("दिल्ली")+"* admin:"+normalized("भारत")+"*",)).fetchall()==[(3,)]
        print("SQLite FTS4 generator and alias/admin search PASS (synthetic data)")

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--source",type=Path);ap.add_argument("--out",type=Path)
    ap.add_argument("--verify",type=Path);ap.add_argument("--apk",type=Path)
    ap.add_argument("--self-test",action="store_true")
    a=ap.parse_args()
    if a.self_test:self_test()
    elif a.verify:verify(a.verify,a.apk)
    elif a.source and a.out:build(a.source,a.out)
    else:ap.error("Supply --source/--out, --verify, or --self-test")
