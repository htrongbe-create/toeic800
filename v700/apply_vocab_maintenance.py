"""Apply bounded dictionary-only maintenance to the verified 50-exam Pages site."""
import argparse, hashlib, json, re, subprocess, sys
from pathlib import Path
from install_vocab_search import EXTRA, MODIFIED, install
SOURCE=Path(__file__).resolve().parent
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):sha(p) for p in site.rglob('*') if p.is_file()}
def patch_text(path,before,after):
    text=path.read_text()
    assert text.count(before)==1,(path,before)
    path.write_text(text.replace(before,after))
def apply(site,previous=None):
    assert (site/'v600/index.html').is_file() and (site/'v86/v86-toeic.json').is_file()
    before=snapshot(site)
    assert before['v700/vocab-search-index.json']=='e7c0a3a078bc44b3c171bab156371538c40c7f693b6805e7fbb5cec85868456b','Expected exact verified 50-exam dictionary baseline'
    old=(site/'v700/vocab-search-index.json').read_bytes()
    old_stats=json.loads(old)['stats'];assert old_stats['headwords']==14435 and old_stats['releasedExams']==50 and old_stats['courseDays']==120
    if previous:previous.write_bytes(old)
    # Do not copy the unassembled app.js: preserve existing revision overlays from the artifact.
    patch_text(site/'v700/app.js','Mở phòng học từ →</a><a class="secondary" href="vocab-study.html?scope=due">','Mở phòng học từ →</a><button type="button" class="secondary" data-full-vocab>Tra toàn bộ từ vựng →</button><a class="secondary" href="vocab-study.html?scope=due">')
    assert before['v700/vocab-study.js']=='2a0fdba9dd1e219dfa6a324520b04dfb022b5278cd1869d331599b5d46764bd8','Unexpected practice source'
    (site/'v700/vocab-study.js').write_bytes((SOURCE/'vocab-study.js').read_bytes())
    stats=install(site)
    after=snapshot(site)
    allowed=EXTRA|MODIFIED|{'v700/app.js','v700/vocab-study.js'}
    changed={n for n,h in before.items() if after.get(n)!=h}
    added=set(after)-set(before)
    assert set(before)<=set(after),'Deleted published file'
    assert changed<=allowed,(changed-allowed)
    assert added=={'v700/vocab-word-families.json'},added
    assert stats['releasedExams']==50 and stats['courseDays']==120 and stats['headwords']>old_stats['headwords'] and stats['senses']>old_stats['senses']
    assert len([p for p in changed if p.startswith('v86/')])==0
    size=sum(p.stat().st_size for p in site.rglob('*') if p.is_file());assert size<970_000_000
    print(f'Preserved {len(before)-len(changed):,} files exactly; {len(changed)} approved dictionary UI/data files changed; {len(added)} new source. Site {size:,} bytes.')
    return stats
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('previous',type=Path);a=p.parse_args();apply(a.site,a.previous)
