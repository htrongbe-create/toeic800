"""Bounded backup and diagnostics update over the verified vocabulary release."""
from pathlib import Path
import argparse,hashlib,json
from install_adaptive import install as adaptive,PUBLIC_ADDED,PUBLIC_CHANGED
from install_backup import install as backup,ASSETS
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):sha(p) for p in site.rglob('*') if p.is_file()}
def apply(site):
    before=snapshot(site)
    expected_vocab='26922e17d2667dda8eca0e717e7c82a1cf93d3954ec181e6917045856fcae1ba'
    assert before['v700/vocab-search-index.json']==expected_vocab
    assert before['v86/v86-toeic.json']=='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
    assert before['v700/revision-data.js']=='044d32d90e093527f4ceee78a0309945ede57f9200f64fc35763e13957937c77'
    stats=json.loads((site/'v700/vocab-search-index.json').read_bytes())['stats']
    assert stats['releasedExams']==50 and stats['courseDays']==120
    adaptive(site)
    backup(site)
    after=snapshot(site)
    allowed_add=PUBLIC_ADDED|{f'v700/{x}' for x in ASSETS}
    allowed_change=PUBLIC_CHANGED|{'v260/tools.html','v260/tools.js'}
    assert set(before)<=set(after)
    assert set(after)-set(before)==allowed_add,(set(after)-set(before),allowed_add)
    changed={p for p,h in before.items() if after[p]!=h};assert changed==allowed_change,(changed,allowed_change)
    size=sum(p.stat().st_size for p in site.rglob('*') if p.is_file());assert size<970_000_000
    print(f'Preserved {len(before)-len(changed):,} files exactly, including all exams, audio, photos, and vocabulary. {len(changed)} approved UI files changed; {len(allowed_add)} bounded new files. Site {size:,} bytes.')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
