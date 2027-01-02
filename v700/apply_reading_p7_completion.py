"""Exact Stage59 artifact overlay: complete remaining Part 7 by 1703 independent originals and 15 same-key revisions."""
from pathlib import Path
import argparse,json
from apply_reading_bounded import snapshot,details,subset
from install_reading_p7_completion import install as rev,REPORT
from install_vocab_search import install as vocab
from install_adaptive import install as adaptive
from install_quality import install as quality
from install_vocab_topics import install as topics
SRC=Path(__file__).resolve().parent
def rows(site):return json.loads((site/'v700/quality-reviewed.js').read_text().strip().split('=',1)[1].rstrip(';'))
def read(p):return json.loads(p.read_bytes())
def apply(site):
 site=Path(site);before=snapshot(site);size=sum(x[1] for x in before.values());assert size<980_000_000
 proof=read(SRC/'reading-p7-completion/published-proof.json')
 assert proof['schema']==1 and proof['delta']==1951473 and proof['added']==[REPORT]
 assert all(before[k][0]==v for k,v in proof['before'].items())
 old=rows(site);assert len(old)==6569;oldv=details(site);oldt=read(site/'v700/vocab-topics-data.json')
 m=rev(site,SRC);vocab(site);adaptive(site);q=quality(site,SRC);new=rows(site);t=topics(site)
 assert len(new)==8272 and all(new[k]==v for k,v in old.items())
 expected={}
 for p in (SRC/'quality').glob('LR??-p7.json'):
  d=read(p)
  for k,r in d['rows'].items():
   if k not in old:assert k not in expected;expected[k]=r
 assert len(expected)==1703 and set(new)-set(old)==set(expected)
 assert all(new[k]['evidence']==r['evidence'] and new[k]['evidenceVi']==r['evidenceVi'] and new[k]['reasons']==r['reasons'] for k,r in expected.items())
 assert q['questionCount']==q['optionReasonsCount']==10000 and q['newlyReviewedCount']==8169 and q['historicalReviewedCount']==103 and q['activeReadingP7CompletionRevisions']==15 and q['parts']['7']['newlyReviewed']==2533 and q['parts']['7']['evidenceEn']==q['parts']['7']['evidenceVi']==2700
 assert q['part2ReasonsSharedAcrossReviewRoutes']==645 and q['parts']['2']['newlyReviewed']==552
 subset(oldv,details(site));a={r['key']:r for r in oldt['rows']};b={r['key']:r for r in t['rows']};assert a.keys()==b.keys() and len(a)==3420
 for k,x in a.items():assert {kk:vv for kk,vv in x.items() if kk!='refs'}=={kk:vv for kk,vv in b[k].items() if kk!='refs'},k
 assert oldt['stats']==t['stats'] and t['stats']['audio']==356
 after=snapshot(site);assert set(before)<=set(after) and set(after)-set(before)==set(proof['added'])
 changed={k for k in before if before[k]!=after[k]};assert changed==set(proof['changed'])
 assert all(after[k][0]==v for k,v in proof['after'].items())
 assert all(after[k]==before[k] for k in before if k.endswith(('.mp3','.jpg','.jpeg','.png','.webp')))
 after_size=sum(x[1] for x in after.values());assert after_size-size==proof['delta'] and after_size<980_000_000
 print(f'PASS all remaining 1703 P7 originals, 15 preserved-key revised questions, 2700 total P7 exact bilingual anchors, 6569 prior sidecars unchanged, all 50 exams and media preserved; Pages {size:,} → {after_size:,}')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);apply(p.parse_args().site)
