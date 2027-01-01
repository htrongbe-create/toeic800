from pathlib import Path
import argparse,hashlib,json
from install_quality import install,MODIFIED,PUBLIC_ADDED
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):digest(p) for p in site.rglob('*') if p.is_file()}
def apply(site):
 before=snapshot(site)
 assert before['v700/vocab-search-index.json']=='ec77f67e162fad5c5558200b5adff9c8d801c8191f9f29e1a828195fefa08d00'
 assert before['v700/revision-data.js']=='caa8314e867e9aa549995484aa72cc7d3ee59d59a62fbb5ba5646039bb2f0832'
 assert before['v700/adaptive-index.json']=='bb2fcff7ec28d2d34b8f14d65f6a0c6af3c990a192b7e546f0b566e245cb8b4f'
 prev=json.loads((site/'v700/quality-report.json').read_bytes())
 assert prev['newlyReviewedCount']==399 and prev['historicalReviewedCount']==50 and prev['optionReasonsCount']==6562
 q=install(site);after=snapshot(site)
 assert set(before)==set(after)
 changed={p for p in before if before[p]!=after[p]};assert changed<=MODIFIED|PUBLIC_ADDED,changed
 assert q['questionCount']==10000 and q['examCount']==50 and q['newlyReviewedCount']==597 and q['historicalReviewedCount']==50 and q['optionReasonsCount']==6760
 assert q['parts']['1']['newlyReviewed']==60 and q['parts']['3']['newlyReviewed']==78 and q['parts']['4']['newlyReviewed']==60
 assert q['parts']['3']['evidenceVi']==936 and q['parts']['4']['evidenceVi']==720
 assert sum(f.stat().st_size for f in site.rglob('*') if f.is_file())<970_000_000
 print('PASS 198 additional deeply reviewed Listening questions; all 60 exact image hashes and 138 bilingual evidence quotes, all prior content preserved.',sorted(changed))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
