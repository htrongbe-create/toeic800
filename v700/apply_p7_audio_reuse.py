"""Exact Stage56 artifact overlay: 324 original Reading explanations + eleven existing audio links."""
import argparse,hashlib,json
from pathlib import Path
from install_quality import install as install_quality,MODIFIED as QUALITY_MODIFIED,PUBLIC_ADDED as QUALITY_PUBLIC
from apply_topic_audio_reuse import apply as audio_apply
SRC=Path(__file__).resolve().parent
B={'v86/v86-toeic.json':'0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3','v700/revision-data.js':'17b2a4b899837d6509acdbac74734063eb282234390d73f6c8a17e175f369e98','v700/quality-reviewed.js':'35ef692828b56ccf15c0ca4bc0eaf8014ada819cd808ba8881d8a306731d89db','v700/quality-report.json':'3b0a1dab97721a2c0f3b96a0ec6f85440d12aeed5227231c4dad4682b4fb9551','v700/vocab-search-index.json':'0c8312a9c59e3d53b4453f0ec6cd020fa2b6654190cfaa0205ae0720f0f22774','v700/adaptive-index.json':'128c770727fca7abc2f49b3b9e4561765fd3ea53bc9b4e7a2418ee8bd6bfa315','v700/vocab-topics-data.json':'7d1e3b9352469fb670e04b8044636f5e4595bd65fd14d999e3e793cfab0dad81'}
A={**B,'v700/quality-reviewed.js':'e44eb9ffe213839c0077cd8d89a6a4b9ee6109cff1d31cf1d76b36e752db51f4','v700/quality-report.json':'9c1599ccd808fac2948baecc42d54551cea628bb8f26c14923fb24feb5c4dbd8','v700/vocab-topics-data.json':'e1f4d10341af6217f7de5e39aabbd314799b97759c41ce9702bca448dbaf329d','v700/vocab-topics.js':'cb1640da5b0c77e73e621063820f2745fdcf66a12f167127d995a36c1128cda8','v700/vocab-topics.html':'c7126d837572fd503e564b78fbc31a27e7293a2e8b6ded3d8c0917aee0d755e7','v201/v700-app.js':'3fdb13157d7a4d100882bc01ecd97d6c747b419d0c88bec2cd4a99e076385a24','v201/v700.html':'d7d2ca7d627709d22b70a327150c9f80489063453831ceda6f0af8d40d7c750a'}
CHANGED={'v201/v700-app.js','v120/v700.html','v201/v700.html','v600/strict.html','v700/grammar-practice.html','v700/quality-report.json','v700/quality-reviewed.js','v700/vocab-topics-data.json','v700/vocab-topics.html','v700/vocab-topics.js'}
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(p):return {str(x.relative_to(p)):(digest(x),x.stat().st_size) for x in p.rglob('*') if x.is_file()}
def rows(site):return json.loads((site/'v700/quality-reviewed.js').read_text().strip().split('=',1)[1].rstrip(';'))
def apply(site):
 site=Path(site);before=snapshot(site);before_size=sum(x[1] for x in before.values());assert before_size<980_000_000
 assert all(before[k][0]==v for k,v in B.items())
 old=rows(site);assert len(old)==5088
 q=install_quality(site,SRC);new=rows(site);assert len(new)==5412 and all(new[k]==v for k,v in old.items())
 expected=set()
 for exam in range(15,21):
  d=json.loads((SRC/'quality'/f'LR{exam}-p7.json').read_bytes());assert d['reviewed']==54;expected.update(d['rows'])
 assert len(expected)==324 and set(new)-set(old)==expected
 assert q['questionCount']==q['optionReasonsCount']==10000 and q['newlyReviewedCount']==5339 and q['historicalReviewedCount']==73 and q['parts']['7']['newlyReviewed']==845
 audio_apply(site);after=snapshot(site);assert before.keys()==after.keys()
 assert {p for p in before if before[p]!=after[p]}==CHANGED
 assert all(after[k][0]==v for k,v in A.items())
 assert all(after[k]==before[k] for k in before if k.endswith(('.mp3','.jpg','.jpeg','.png','.webp')))
 after_size=sum(x[1] for x in after.values());assert after_size-before_size==366551 and after_size<980_000_000
 print(f'PASS 324 new original P7 explanations, prior 5088 exact sidecars retained, 11 existing vocabulary MP3 references; no new media, all files kept; Pages bytes {before_size:,} → {after_size:,}, headroom {1_000_000_000-after_size:,}')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);apply(p.parse_args().site)
