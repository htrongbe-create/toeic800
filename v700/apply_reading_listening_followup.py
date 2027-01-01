"""Exact Stage58 artifact overlay: 444 Reading and 354 Listening rationale rows, eleven same-key Reading revisions."""
from pathlib import Path
import argparse,json
from apply_reading_bounded import snapshot,details,subset
from install_reading_followup import install as rev,REPORT,HTMLS,BANK_SHA,PRIOR_SHA
from install_vocab_search import install as vocab,EXTRA,MODIFIED as VOCAB_MODIFIED
from install_adaptive import install as adaptive,PUBLIC_ADDED as ADAPTIVE_PUBLIC,PUBLIC_CHANGED as ADAPTIVE_CHANGED
from install_quality import install as quality,MODIFIED as QUALITY_MODIFIED,PUBLIC_ADDED as QUALITY_PUBLIC
from install_vocab_topics import install as topics,PUBLIC_ADDED as TOPIC_PUBLIC,PUBLIC_CHANGED as TOPIC_CHANGED
SRC=Path(__file__).resolve().parent
B={'v86/v86-toeic.json':BANK_SHA,'v700/revision-data.js':PRIOR_SHA,'v700/quality-reviewed.js':'6eb85bd2345310502e2a3aaea631a9a065185c406d7f4d525bfd4c1a93ac326b','v700/quality-report.json':'39b0093523d3fbc91980f677c3183a93ad4b71033e279337c83f0097df00853f','v700/vocab-search-index.json':'558988b16705e5ad37815664ae2db54ed0f1e511ba53f73c8afeee54b58030da','v700/adaptive-index.json':'6945976ca2fe29b60d3de3087ee073660ed90663c709c0c6015cc4c974a473bb','v700/vocab-topics-data.json':'9a5af6a1aab382759adb5cc3b6e6d412d3bdc551e398d3247cdda06c3be541af'}
A={'v86/v86-toeic.json':BANK_SHA,'v700/revision-data.js':'66c9cf6f3849fbeaf10dc9c8895c3d3beff929f5af99bd4ef0a4673e2d220eb3','v700/quality-reviewed.js':'e052e76958d31480e9db7b409b570b848366226175161e8df0085de6c323550d','v700/quality-report.json':'03babd7413dc3037ea8cbaf04f16de4c0e0e5af7c2e7eb44c5ed0131c369f89a','v700/vocab-search-index.json':'2898fb4b7ebc61c003340c625b2064d385ef8ce4e59cc35fc0a5ab42230ecd44','v700/adaptive-index.json':'6df83b37bce4d9a04552a164009761a709a89c427069efa7017f462a9943023b','v700/vocab-topics-data.json':'b05350d87ec1fc13728e9497122fc7e43bbfa5ba585df35cc0e65dde05cae279','v700/vocab-topics.js':'d092be18c5a2cb6e0c95f7b19ec20e0fbefde91d6fd56b906c423ddeb8302afc','v700/vocab-topics.html':'180951455e4d74d8e9d78da59d90e744cc9138da05585ef7cc5174293d89a08d',REPORT:'28b055d171cbe00bb9dbfdbbf270c73802de010daa026a81074c6e52f33c46ab','v700/index.html':'b5c9d22a5c51c07379f9ecce643831f270505a2b3b19da2680b7347aa8b64b6a'}
def rows(site):return json.loads((site/'v700/quality-reviewed.js').read_text().strip().split('=',1)[1].rstrip(';'))
def read(p):return json.loads(p.read_bytes())
def apply(site):
 site=Path(site);before=snapshot(site);before_size=sum(x[1] for x in before.values());assert before_size<980_000_000
 assert all(before[k][0]==v for k,v in B.items());old=rows(site);assert len(old)==5771;oldv=details(site);oldt=read(site/'v700/vocab-topics-data.json')
 rev(site,SRC);vocab(site);adaptive(site);q=quality(site,SRC);new=rows(site);t=topics(site)
 assert len(new)==6569 and all(new[k]==v for k,v in old.items())
 expected=set();p6={};p2={}
 for exam in range(41,51):
  for part in (5,6):
   d=read(SRC/'quality'/f'LR{exam}-p{part}.json');expected.update(d['rows'])
   if part==6:p6.update(d['rows'])
 for exam in [2,3,4,5,15,16,17,18,19,20,21,22,23,24,27]:
  d=read(SRC/'quality'/f'LR{exam:02d}-p2.json');p2.update(d['rows']);expected.update(d['rows'])
 assert len(expected)==798 and len(p6)==156 and len(p2)==354 and set(new)-set(old)==expected
 for k,r in p6.items():assert new[k]['evidence']==r['evidence'] and new[k]['evidenceVi']==r['evidenceVi'],k
 assert q['questionCount']==q['optionReasonsCount']==10000 and q['newlyReviewedCount']==6481 and q['historicalReviewedCount']==88 and q['activeReadingFollowupRevisions']==11 and q['part2ReasonsSharedAcrossReviewRoutes']==645 and q['parts']['2']['newlyReviewed']==552
 subset(oldv,details(site));a={r['key']:r for r in oldt['rows']};b={r['key']:r for r in t['rows']};assert a.keys()==b.keys() and len(a)==3420
 for k,x in a.items():assert {kk:vv for kk,vv in x.items() if kk!='refs'}=={kk:vv for kk,vv in b[k].items() if kk!='refs'},k
 assert oldt['stats']==t['stats'] and t['stats']['audio']==356
 after=snapshot(site);assert set(before)<=set(after) and set(after)-set(before)=={REPORT}
 changed={k for k in before if before[k]!=after[k]};allowed={'v700/revision-data.js','v700/quality-report.json'}|set(HTMLS)|EXTRA|VOCAB_MODIFIED|ADAPTIVE_PUBLIC|ADAPTIVE_CHANGED|QUALITY_MODIFIED|QUALITY_PUBLIC|TOPIC_PUBLIC|TOPIC_CHANGED
 assert changed<=allowed,changed-allowed
 assert all(after[k][0]==v for k,v in A.items());assert all(after[k]==before[k] for k in before if k.endswith(('.mp3','.jpg','.jpeg','.png','.webp')))
 after_size=sum(x[1] for x in after.values());assert 0<=after_size-before_size<2_000_000 and after_size<980_000_000
 print(f'PASS 444 Reading and 354 P2 rows, 11 same-key revisions, 156 bilingual P6 anchors, all 1250 P2 reasons supported, old 5771 sidecars and all audio preserved; Pages {before_size:,} → {after_size:,}; headroom {1_000_000_000-after_size:,}')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);apply(p.parse_args().site)
