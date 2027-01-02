"""Exact Stage61 release overlay: 132 additional Part 6 bilingual source anchors only."""
from pathlib import Path
import argparse,json
from apply_reading_bounded import snapshot
from install_quality import install as quality
SRC=Path(__file__).resolve().parent
def read(p):return json.loads(p.read_bytes())
def rows(site):return json.loads((site/'v700/quality-reviewed.js').read_text().split('=',1)[1].strip().rstrip(';'))
def apply(site):
 site=Path(site);before=snapshot(site);size=sum(x[1] for x in before.values());assert size<980_000_000
 folder=SRC/'quality-p6-anchors';proof=read(folder/'published-proof.json');assert proof['schema']==1 and all(before[k][0]==v for k,v in proof['before'].items())
 old=rows(site);assert len(old)==9086;report=quality(site,SRC);new=rows(site);assert old.keys()==new.keys()
 expected={}
 for f in read(folder/'manifest.json')['files']:
  expected.update(read(folder/f['file'])['rows'])
 assert len(expected)==132 and {k for k in old if old[k]!=new[k]}==set(expected)
 for k,x in expected.items():
  assert {f:v for f,v in old[k].items() if f not in ('evidence','evidenceVi')}=={f:v for f,v in new[k].items() if f not in ('evidence','evidenceVi')}
  assert new[k]['evidence']==x['evidence'] and new[k]['evidenceVi']==x['evidenceVi'] and new[k]['match'][2]==x['correct']
 assert report['questionCount']==report['optionReasonsCount']==10000 and report['newlyReviewedCount']==8939 and report['historicalReviewedCount']==147 and report['parts']['6']['evidenceEn']==report['parts']['6']['evidenceVi']==800
 after=snapshot(site);assert set(before)==set(after) and {k for k in before if before[k]!=after[k]}==set(proof['changed'])
 assert all(after[k][0]==v for k,v in proof['after'].items())
 final=sum(x[1] for x in after.values());assert final-size==proof['delta'] and final<980_000_000
 print(f'PASS evidence-only exact overlay, 132 new bilingual anchors; all 10,000 reasons, scores, vocabulary, files and media unchanged; Pages {size:,} → {final:,}')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);apply(p.parse_args().site)
