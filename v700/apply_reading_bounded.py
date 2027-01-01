"""Exact Stage55 artifact overlay; preserve all prior learning routes, media, scoring and dictionary senses."""
from pathlib import Path
import argparse,hashlib,json
from install_reading_bounded import install as revision_install,REPORT,HTMLS,BANK_SHA,PRIOR_SHA
from install_vocab_search import install as vocab_install,EXTRA,MODIFIED as VOCAB_MODIFIED
from install_adaptive import install as adaptive_install,PUBLIC_ADDED as ADAPTIVE_PUBLIC,PUBLIC_CHANGED as ADAPTIVE_CHANGED
from install_quality import install as quality_install,MODIFIED as QUALITY_MODIFIED,PUBLIC_ADDED as QUALITY_PUBLIC
from install_vocab_topics import install as topics_install,PUBLIC_ADDED as TOPIC_PUBLIC,PUBLIC_CHANGED as TOPIC_CHANGED
SRC=Path(__file__).resolve().parent
EXPECT_BEFORE={'v86/v86-toeic.json':BANK_SHA,'v700/revision-data.js':PRIOR_SHA,'v700/quality-reviewed.js':'a6e469a6e125fb6d2f7b82edf394a1f1f1bd957d99b5f5cc4694cfc3ae3a5fd1','v700/quality-report.json':'1a26959005f6c86c23161cdc84d5b4f58561b729e2bf286d32d2fef1182591de','v700/vocab-search-index.json':'6647a9b31a1a716a6fd0050d76b4d88a7b0b09c77060bd06190aef4e94256378','v700/adaptive-index.json':'c2256f7c3a08fd180b6778aaf411eac09ec570d927ec2cd34a5996ce94e49622','v700/vocab-topics-data.json':'c276b79e2648336182e322ee009f17fbafd26c2030b3183312f6f272fd96c0a8'}
EXPECT_AFTER={'v86/v86-toeic.json':BANK_SHA,'v700/revision-data.js':'17b2a4b899837d6509acdbac74734063eb282234390d73f6c8a17e175f369e98','v700/quality-reviewed.js':'35ef692828b56ccf15c0ca4bc0eaf8014ada819cd808ba8881d8a306731d89db','v700/quality-report.json':'3b0a1dab97721a2c0f3b96a0ec6f85440d12aeed5227231c4dad4682b4fb9551','v700/vocab-search-index.json':'0c8312a9c59e3d53b4453f0ec6cd020fa2b6654190cfaa0205ae0720f0f22774','v700/adaptive-index.json':'128c770727fca7abc2f49b3b9e4561765fd3ea53bc9b4e7a2418ee8bd6bfa315','v700/vocab-topics-data.json':'7d1e3b9352469fb670e04b8044636f5e4595bd65fd14d999e3e793cfab0dad81',REPORT:'2e2807413d7357473148ca9d6154a4dff6e4eb04e9cb34b4287b243a7ed37e85','v700/app.js':'052bc5712cdc0b78612bafb811d8caa2416fcf45275121d6debd3b16a7288c1b','v700/index.html':'e09322366518feb729d1c3772f544b134835b6592a1861479e3d8fd5d4058d88'}
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):(digest(p),p.stat().st_size) for p in site.rglob('*') if p.is_file()}
def read(p):return json.loads(p.read_bytes())
def details(site):return {e['key']:e for i in range(32) for e in read(site/f'v700/vocab-search-details-{i:02x}.json')['entries']}
def subset(old,new):
 assert old.keys()==new.keys() and len(old)==14642
 for k,o in old.items():
  n=new[k];assert set(o['terms'])<=set(n['terms']),k
  a={(s['vi'],s['pos']):s for s in o['senses']};b={(s['vi'],s['pos']):s for s in n['senses']};assert a.keys()==b.keys(),k
  for pair,s in a.items():
   t=b[pair]
   for field,v in s.items():
    if isinstance(v,list):assert all(x in t.get(field,[]) for x in v),(k,pair,field)
    else:assert v==t.get(field),(k,pair,field)
 assert sum(len(e['senses']) for e in old.values())==sum(len(e['senses']) for e in new.values())==17320

def apply(site):
 site=Path(site);before=snapshot(site);before_bytes=sum(x[1] for x in before.values());assert before_bytes<980_000_000,before_bytes
 assert all(before[k][0]==v for k,v in EXPECT_BEFORE.items())
 oldv=details(site);oldt=read(site/'v700/vocab-topics-data.json')
 revision_install(site,SRC);vocab_install(site);adaptive_install(site);q=quality_install(site,SRC);t=topics_install(site)
 subset(oldv,details(site));a={r['key']:r for r in oldt['rows']};b={r['key']:r for r in t['rows']};assert a.keys()==b.keys() and len(a)==3420
 for k,x in a.items():assert {kk:vv for kk,vv in x.items() if kk!='refs'}=={kk:vv for kk,vv in b[k].items() if kk!='refs'},k
 assert oldt['stats']==t['stats'] and t['count']==3420
 after=snapshot(site);assert set(before)<=set(after) and set(after)-set(before)=={REPORT}
 changed={k for k in before if before[k]!=after[k]};allowed={'v700/revision-data.js','v700/quality-report.json'}|set(HTMLS)|EXTRA|VOCAB_MODIFIED|ADAPTIVE_PUBLIC|ADAPTIVE_CHANGED|QUALITY_MODIFIED|QUALITY_PUBLIC|TOPIC_PUBLIC|TOPIC_CHANGED
 assert changed<=allowed,changed-allowed
 assert all(after[k][0]==v for k,v in EXPECT_AFTER.items()),[(k,after[k][0],v) for k,v in EXPECT_AFTER.items() if after[k][0]!=v]
 assert t['dictionarySha']==after['v700/vocab-search-index.json'][0]
 assert 'app.js?v=topics-'+after['v700/app.js'][0][:12] in (site/'v700/index.html').read_text()
 assert all((site/rel).read_text().count('data-topic-vocab-link')==1 for rel in ('v700/app.js','v700/vocab-study.html'))
 assert q['questionCount']==q['optionReasonsCount']==10000 and q['newlyReviewedCount']==5015 and q['historicalReviewedCount']==73 and q['activeReadingDeepRevisions']==23
 assert all(after[k]==before[k] for k in before if k.endswith(('.mp3','.jpg','.jpeg','.png','.webp')))
 after_bytes=sum(x[1] for x in after.values());print(f'Pages byte budget: before={before_bytes:,}, after={after_bytes:,}, growth={after_bytes-before_bytes:,}, headroom={1_000_000_000-after_bytes:,}')
 assert 0<=after_bytes-before_bytes<2_000_000 and after_bytes<980_000_000,(before_bytes,after_bytes)
 print('PASS bounded 292 Reading explanations, 23 revisions, 3420 unchanged topic words, all 10k reasons and 14642/17320 full old senses preserved; changed',len(changed))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
