"""Import only the seven explicitly approved IST v1 binary-overlay entries."""
import hashlib
from pathlib import Path
import stat
import sys
import zipfile

EXPECTED = {
    "assets/azan/Adzan.mp3": [
        1423360,
        "43ade766272ff9c89c86908959df6ddd7f3a34961897caf09f965a3841e1bcd2"
    ],
    "assets/azan/Adzan_Subuh.mp3": [
        706744,
        "29b076d0e0eb2b279768d3e7a7787144131435400be2ddc3ed00049d60e2db34"
    ],
    "assets/branding/ist-clock.ico": [
        134132,
        "ac1ff0afd257be495bfec3877044241f1b0bb6874ab6f876aa67607b6a3e3fbf"
    ],
    "assets/branding/ist-clock.png": [
        1334677,
        "5bb22ab578c3b91ffc35aa662f5fdd124900e69586d23b37bd33a4272fa33cce"
    ],
    "assets/branding/manifest.json": [
        824,
        "246725cbfbbd3396d1d4d4043b15da2099a92c30327690b5982ce0be7ea12a32"
    ],
    "icon-192.png": [
        53742,
        "c6767d9469c9d902c32bdb9fb410211c053531ae0f4b1134224b86409884a501"
    ],
    "icon-512.png": [
        264398,
        "70679ca014c603aad9003cb68ba9b1f4ec0c4b146c9f944836ab8a94528a5e1a"
    ]
}
ARCHIVE = "IST-v1-icon-and-azan-assets.zip"

def validate(archive):
    if archive.is_symlink() or not archive.is_file() or archive.stat().st_size > 8 * 1024 * 1024:
        raise ValueError("Missing or oversized approved ZIP")
    with zipfile.ZipFile(archive) as z:
        infos = z.infolist()
        if len(infos) != len(EXPECTED) or {i.filename for i in infos} != set(EXPECTED):
            raise ValueError("ZIP entries differ from approved list")
        data = {}
        for i in infos:
            size, digest = EXPECTED[i.filename]
            if i.file_size != size or i.flag_bits & 1 or stat.S_ISLNK(i.external_attr >> 16):
                raise ValueError("Unexpected ZIP entry: " + i.filename)
            with z.open(i) as entry:
                b = entry.read(size + 1)
            if len(b) != size or hashlib.sha256(b).hexdigest() != digest:
                raise ValueError("SHA-256 mismatch: " + i.filename)
            data[i.filename] = b
        return data

def main():
    root = Path(__file__).resolve().parent.parent
    data = validate(root / ARCHIVE)
    if sys.argv[1:] == ["--check"]:
        print("Approved ZIP: seven exact files verified; no writes")
        return
    if sys.argv[1:]:
        raise ValueError("Unexpected arguments")
    for name in data:
        dest = root / name
        if dest.is_symlink() or any(p.is_symlink() for p in dest.parents if p != root and root in p.parents):
            raise ValueError("Refusing symlink destination: " + name)
    for name, content in data.items():
        dest = root / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(content)
    print("Imported seven approved assets without modification")

if __name__ == "__main__":
    main()
