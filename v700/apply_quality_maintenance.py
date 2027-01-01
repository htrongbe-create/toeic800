from pathlib import Path
import argparse,hashlib,json
from install_quality import install,MODIFIED,PUBLIC_ADDED
def digest(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):digest(p) for p in site.rglob('*') if p.is_file()}
def apply(site):
    before=snapshot(site)
    assert before['v700/vocab-search-index.json']=='30b7cfcc5cf594fb0d7752c9407af1deb55ec4c6aba5ded97efe8bac66b5a12b'
    assert before['v700/revision-data.js']=='40700f846778e18fa8f2f5b519d1abe0bec47e9fddcd49aeec53b91e75d93e06'
    assert before['v700/adaptive-index.json']=='1f6555a30e071e8265c11877d20c72fa701a0d2974e3d78c97455b73fc40406f'
    result=install(site);after=snapshot(site)
    assert set(before)<=set(after)
    added=set(after)-set(before);assert added<=PUBLIC_ADDED,added
    changed={p for p in before if before[p]!=after[p]};assert changed<=MODIFIED|PUBLIC_ADDED,changed
    assert result['questionCount']==10000 and result['examCount']==50
    size=sum(p.stat().st_size for p in site.rglob('*') if p.is_file());assert size<970_000_000
    print(f'Preserved {len(before)-len(changed):,} files exactly; {len(changed)} changed; {len(added)} added; {size:,} bytes.')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
