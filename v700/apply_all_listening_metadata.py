from pathlib import Path
import argparse,hashlib,json
from install_quality import install as quality_install,MODIFIED,PUBLIC_ADDED
SRC=Path(__file__).resolve().parent
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):digest(p) for p in site.rglob('*') if p.is_file()}
def apply(site):
 before=snapshot(site)
 before_bytes=sum(f.stat().st_size for f in site.rglob('*') if f.is_file())
 assert before_bytes<980_000_000, ('Prior verified release unexpectedly large',before_bytes)
 assert before['v86/v86-toeic.json']=='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
 assert before['v700/revision-data.js']=='53f7e4bfe3552a488cd25c339d14c597f437232f0ae4e6c86e2e0f36a616badc'
 assert before['v700/vocab-search-index.json']=='99ed56dc00f5532d485705cd4492fd24ff6d8fd939bdbe67ba8f7711a4174254'
 assert before['v700/adaptive-index.json']=='cfe37fee1115887e03b0030c538f51019aa73b4ecc4ee795e08e2d77aea4d3a9'
 assert before['v700/quality-reviewed.js']=='e672c19e2593dec916ae4de15c82ceaf7e0ebfba7671da57445ba72e65bf1a78'
 p=json.loads((site/'v700/quality-report.json').read_bytes())
 assert p['newlyReviewedCount']==1813 and p['historicalReviewedCount']==50 and p['optionReasonsCount']==8033
 htmls={k:(site/k).read_bytes() for k in ['v700/grammar-practice.html','v120/v700.html','v600/strict.html','v201/v700.html']}
 q=quality_install(site,SRC);after=snapshot(site)
 assert set(after)==set(before)
 changed={k for k in before if before[k]!=after[k]}
 assert changed=={'v700/quality-reviewed.js','v700/quality-report.json','v700/grammar-practice.html','v120/v700.html','v600/strict.html','v201/v700.html'},changed
 assert after['v700/quality-reviewed.js']=='a6e469a6e125fb6d2f7b82edf394a1f1f1bd957d99b5f5cc4694cfc3ae3a5fd1'
 assert after['v700/quality-report.json']=='c81a2e4428516c1d30a2468cc19c1c5cc981427be2ed14f89a4429cea792cdd6'
 for k,old in htmls.items():assert (site/k).read_bytes()==old.replace(b'quality-reviewed.js?v=e672c19e2593',b'quality-reviewed.js?v=a6e469a6e125')
 assert q['questionCount']==10000 and q['examCount']==50 and q['newlyReviewedCount']==4746 and q['historicalReviewedCount']==50 and q['optionReasonsCount']==10000
 assert q['parts']['3']['newlyReviewed']==1950 and q['parts']['3']['evidenceVi']==1950 and q['parts']['3']['withOptionReasons']==1950
 assert q['parts']['4']['newlyReviewed']==1500 and q['parts']['4']['evidenceVi']==1500 and q['parts']['4']['withOptionReasons']==1500
 # GitHub Pages published site limit: 1 GB. Keep a 20 MB margin; only text grows.
 after_bytes=sum(f.stat().st_size for f in site.rglob('*') if f.is_file())
 print(f'Pages byte budget: before={before_bytes:,}, after={after_bytes:,}, growth={after_bytes-before_bytes:,}, headroom={1_000_000_000-after_bytes:,}')
 assert 0<after_bytes-before_bytes<4_000_000,(before_bytes,after_bytes)
 assert after_bytes<980_000_000,('Pages published-site safety budget exceeded',after_bytes)
 assert q['parts']['2']['newlyReviewed']==198 and q['parts']['2']['withOptionReasons']==1250 and q['part2ReasonsSharedAcrossReviewRoutes']==650
 print('PASS All remaining 2933 new exact bilingual listening explanations, no changes to questions, answers, audio, photos, dictionaries or historical records.')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
