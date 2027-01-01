"""Bounded autocomplete-only maintenance on verified broad dictionary release."""
from pathlib import Path
import argparse,hashlib,json
from install_vocab_search import install, SINGLE_EXTRA
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):sha(p) for p in site.rglob('*') if p.is_file()}
def apply(site):
    before=snapshot(site)
    assert before['v700/vocab-search-index.json']=='26922e17d2667dda8eca0e717e7c82a1cf93d3954ec181e6917045856fcae1ba'
    assert before['v86/v86-toeic.json']=='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
    assert before['v700/revision-data.js']=='044d32d90e093527f4ceee78a0309945ede57f9200f64fc35763e13957937c77'
    assert before['v700/adaptive-index.json']=='1bcdac1c6aedcbbcdfa465bcd251991ed9cbf4c4fcf02963c4a005a3290d7d95'
    assert 'v700/backup-core.js' in before and 'v700/adaptive-study.js' in before
    stats=install(site)
    after=snapshot(site)
    assert set(before)<=set(after),'No published files may be deleted'
    added=set(after)-set(before);assert not added,added
    assert all(before[f]==after[f] for f in SINGLE_EXTRA),'Open dictionary data changed'
    allowed={'v700/vocab-search.js','v700/vocab-search.css','v260/assist.js','v240/dictionary.js','v700/index.html','v201/v700.html','v120/v700.html','v700/vocab-study.html','v700/grammar-practice.html'}
    changed={p for p,h in before.items() if after[p]!=h};assert changed<=allowed,(changed,allowed)
    assert stats['headwords']==14586 and stats['senses']==17242 and stats['releasedExams']==50 and stats['courseDays']==120
    m=json.loads((site/'v700/single-words/manifest.json').read_bytes());assert m['count']>100000 and m['senses']>170000
    size=sum(p.stat().st_size for p in site.rglob('*') if p.is_file());assert size<970_000_000
    print(f'Preserved {len(before)-len(changed):,} files exactly; {len(changed)} UI files changed; {len(added)} added dictionary files. {m["count"]:,} single words and {m["senses"]:,} open meanings; total site {size:,} bytes.')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
