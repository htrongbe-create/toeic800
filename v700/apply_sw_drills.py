"""Overlay speaking and writing mini drills with cache-safe HTML, preserve all data."""
from pathlib import Path
import argparse, hashlib, re
SRC=Path(__file__).resolve().parent
def hash_(b):return hashlib.sha256(b).hexdigest()
def scan(root):return {p.relative_to(root).as_posix():(p.stat().st_size,hash_(p.read_bytes())) for p in root.rglob('*') if p.is_file()}
def main(site):
    before=scan(site)
    paths=('speaking-toeic-v700.html','writing-v700.html')
    assets=('v700/sw-guide.js','v700/sw-guide.css')
    out={p:(SRC/Path(p).name).read_bytes() for p in assets}
    for p in paths:
        html=(site/p).read_text()
        for file in assets:
            pattern=r'((?:src|href)="\./'+re.escape(file)+r')(?:\?v=[A-Za-z0-9-]+)?(")'
            html,n=re.subn(pattern,lambda m:m[1]+'?v='+hash_(out[file])[:12]+m[2],html)
            assert n==1,(p,file,n)
        out[p]=html.encode()
    for p,data in out.items():(site/p).write_bytes(data)
    after=scan(site)
    assert before.keys()==after.keys()
    assert {p for p in before if before[p]!=after[p]}==set(out)
    assert sum(n for n,_ in after.values())<980_000_000
    print('PASS 4 Speaking/Writing guide and cache payloads only; every other file byte unchanged')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);main(p.parse_args().site)
