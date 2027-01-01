"""Exact prior Stage57 overlay: new Reading explanations and four versioned precision edits."""
from pathlib import Path
import argparse,json
from apply_reading_bounded import snapshot,details,subset
from install_reading_p5p6_next import install as rev,REPORT,HTMLS,BANK_SHA,PRIOR_SHA
from install_vocab_search import install as vocab,EXTRA,MODIFIED as VOCAB_MODIFIED
from install_adaptive import install as adaptive,PUBLIC_ADDED as ADAPTIVE_PUBLIC,PUBLIC_CHANGED as ADAPTIVE_CHANGED
from install_quality import install as quality,MODIFIED as QUALITY_MODIFIED,PUBLIC_ADDED as QUALITY_PUBLIC
from install_vocab_topics import install as topics,PUBLIC_ADDED as TOPIC_PUBLIC,PUBLIC_CHANGED as TOPIC_CHANGED
SRC=Path(__file__).resolve().parent
B={'v86/v86-toeic.json':BANK_SHA,'v700/revision-data.js':PRIOR_SHA,'v700/quality-reviewed.js':'e44eb9ffe213839c0077cd8d89a6a4b9ee6109cff1d31cf1d76b36e752db51f4','v700/quality-report.json':'9c1599ccd808fac2948baecc42d54551cea628bb8f26c14923fb24feb5c4dbd8','v700/vocab-search-index.json':'0c8312a9c59e3d53b4453f0ec6cd020fa2b6654190cfaa0205ae0720f0f22774','v700/adaptive-index.json':'128c770727fca7abc2f49b3b9e4561765fd3ea53bc9b4e7a2418ee8bd6bfa315','v700/vocab-topics-data.json':'e1f4d10341af6217f7de5e39aabbd314799b97759c41ce9702bca448dbaf329d'}
A={'v86/v86-toeic.json':BANK_SHA,'v700/revision-data.js':'21141d7e8763659e629752ee237ca6c217d4c1d9aafade1e6b8b8902c61c86bf','v700/quality-reviewed.js':'6eb85bd2345310502e2a3aaea631a9a065185c406d7f4d525bfd4c1a93ac326b','v700/quality-report.json':'39b0093523d3fbc91980f677c3183a93ad4b71033e279337c83f0097df00853f','v700/vocab-search-index.json':'558988b16705e5ad37815664ae2db54ed0f1e511ba53f73c8afeee54b58030da','v700/adaptive-index.json':'6945976ca2fe29b60d3de3087ee073660ed90663c709c0c6015cc4c974a473bb','v700/vocab-topics-data.json':'9a5af6a1aab382759adb5cc3b6e6d412d3bdc551e398d3247cdda06c3be541af','v700/vocab-topics.js':'75dcd162dbecd617a7a023cf992162d4f8575509236aafed5017cfba220701f5','v700/vocab-topics.html':'92f0ed25fb552462fe225e776cb0c944c72e20b24984ffd5bd24255cc3ac05a8',REPORT:'6fa67802a98a36eee4db8d81e10b70a4dd67d1b51e477fe85278fdccb44523d2','v700/index.html':'755575f31f064ad68e114af6d5f5e88f308075d29404c5ec64ce1a7d5d88c377'}
def rows(site):return json.loads((site/'v700/quality-reviewed.js').read_text().strip().split('=',1)[1].rstrip(';'))
def read(p):return json.loads(p.read_bytes())
def apply(site):
 site=Path(site);before=snapshot(site);before_size=sum(x[1] for x in before.values());assert before_size<980_000_000
 assert all(before[k][0]==v for k,v in B.items());old=rows(site);assert len(old)==5412;oldv=details(site);oldt=read(site/'v700/vocab-topics-data.json')
 rev(site,SRC);vocab(site);adaptive(site);q=quality(site,SRC);new=rows(site);t=topics(site)
 assert len(new)==5771 and all(new[k]==v for k,v in old.items())
 expected=set();p6={}
 for exam in range(33,41):
  for part in (5,6):
   d=read(SRC/'quality'/f'LR{exam}-p{part}.json');expected.update(d['rows'])
   if part==6:p6.update(d['rows'])
 assert len(expected)==359 and len(p6)==124 and set(new)-set(old)==expected
 for k,r in p6.items():assert new[k]['evidence']==r['evidence'] and new[k]['evidenceVi']==r['evidenceVi'],k
 assert q['questionCount']==q['optionReasonsCount']==10000 and q['newlyReviewedCount']==5694 and q['historicalReviewedCount']==77 and q['activeReadingDeepBatchRevisions']==4
 subset(oldv,details(site));a={r['key']:r for r in oldt['rows']};b={r['key']:r for r in t['rows']};assert a.keys()==b.keys() and len(a)==3420
 for k,x in a.items():assert {kk:vv for kk,vv in x.items() if kk!='refs'}=={kk:vv for kk,vv in b[k].items() if kk!='refs'},k
 assert oldt['stats']==t['stats'] and t['stats']['audio']==356
 after=snapshot(site);assert set(before)<=set(after) and set(after)-set(before)=={REPORT}
 changed={k for k in before if before[k]!=after[k]};allowed={'v700/revision-data.js','v700/quality-report.json'}|set(HTMLS)|EXTRA|VOCAB_MODIFIED|ADAPTIVE_PUBLIC|ADAPTIVE_CHANGED|QUALITY_MODIFIED|QUALITY_PUBLIC|TOPIC_PUBLIC|TOPIC_CHANGED
 assert changed<=allowed,changed-allowed
 assert all(after[k][0]==v for k,v in A.items());assert all(after[k]==before[k] for k in before if k.endswith(('.mp3','.jpg','.jpeg','.png','.webp')))
 after_size=sum(x[1] for x in after.values());assert 0<=after_size-before_size<2_000_000 and after_size<980_000_000
 print(f'PASS 359 new Reading rows, 4 same-key revisions, 124 independently verified bilingual P6 anchors, same 3420 topic words and 356 audio refs, old 5412 sidecars preserved; Pages {before_size:,} → {after_size:,}, headroom {1_000_000_000-after_size:,}')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);apply(p.parse_args().site)
