from pathlib import Path
import argparse,hashlib,json
from install_quality import install,MODIFIED,PUBLIC_ADDED
def digest(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):digest(p) for p in site.rglob('*') if p.is_file()}
def apply(site):
    before=snapshot(site)
    assert before['v700/vocab-search-index.json']=='26922e17d2667dda8eca0e717e7c82a1cf93d3954ec181e6917045856fcae1ba'
    assert before['v700/revision-data.js']=='044d32d90e093527f4ceee78a0309945ede57f9200f64fc35763e13957937c77'
    assert before['v700/adaptive-index.json']=='1bcdac1c6aedcbbcdfa465bcd251991ed9cbf4c4fcf02963c4a005a3290d7d95'
    result=install(site);after=snapshot(site)
    assert set(before)<=set(after)
    added=set(after)-set(before);assert added<=PUBLIC_ADDED,added
    changed={p for p in before if before[p]!=after[p]};assert changed<=MODIFIED|PUBLIC_ADDED,changed
    assert result['questionCount']==10000 and result['examCount']==50
    size=sum(p.stat().st_size for p in site.rglob('*') if p.is_file());assert size<970_000_000
    print(f'Preserved {len(before)-len(changed):,} files exactly; {len(changed)} changed; {len(added)} added; {size:,} bytes.')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
