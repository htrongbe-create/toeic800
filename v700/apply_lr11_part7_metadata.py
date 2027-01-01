from pathlib import Path
import argparse,hashlib,json
from install_lr11_part7_quality_revisions import install as revision11_install, BANK_SHA, PRIOR_SHA, REPORT as REPORT11
from install_lr12_part7_quality_revisions import install as revision12_install, REPORT as REPORT12
from install_lr13_part7_quality_revisions import install as revision13_install, REPORT as REPORT13
from install_lr14_part7_quality_revisions import install as revision14_install, REPORT as REPORT14
from install_vocab_search import install as vocab_install, EXTRA as VOCAB_EXTRA, MODIFIED as VOCAB_MODIFIED
from install_adaptive import install as adaptive_install, PUBLIC_ADDED as ADAPTIVE_PUBLIC, PUBLIC_CHANGED as ADAPTIVE_CHANGED
from install_quality import install as quality_install,MODIFIED,PUBLIC_ADDED
SRC=Path(__file__).resolve().parent
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):digest(p) for p in site.rglob('*') if p.is_file()}
def parse_js(p):return json.loads(p.read_text().split('=',1)[1].strip().rstrip(';'))
def apply(site):
 before=snapshot(site)
 assert before['v86/v86-toeic.json']==BANK_SHA and before['v700/revision-data.js']==PRIOR_SHA
 assert before['v700/vocab-search-index.json']=='8cb968d79d1d9135593b9668490ff2786694d59b5070bff99eea062cdce6c301'
 assert before['v700/adaptive-index.json']=='b3450aa928fec99bcbe1657e69ce5e51c14fc5fd288ede2f4c2b1e429d2dc5d6'
 prev=json.loads((site/'v700/quality-report.json').read_bytes())
 assert prev['newlyReviewedCount']==1376 and prev['historicalReviewedCount']==50 and prev['optionReasonsCount']==7541
 old=parse_js(site/'v700/revision-data.js');oldv=json.loads((site/'v700/vocab-search-index.json').read_bytes())
 revision11_install(site,SRC);revision12_install(site,SRC);revision13_install(site,SRC);revision14_install(site,SRC);vocab_install(site);adaptive_install(site);q=quality_install(site,SRC)
 new=parse_js(site/'v700/revision-data.js');newv=json.loads((site/'v700/vocab-search-index.json').read_bytes())
 assert new['revisions'][:len(old['revisions'])]==old['revisions']
 assert all(new[k]==v for k,v in old.items() if k!='revisions')
 a={x['key']:x for x in oldv['entries']};b={x['key']:x for x in newv['entries']};assert a.keys()<=b.keys()
 for k,v in a.items():
  assert set(v['terms'])<=set(b[k]['terms']) and {(x['vi'],x['pos']) for x in v['senses']}<={(x['vi'],x['pos']) for x in b[k]['senses']},k
 assert (oldv['stats']['headwords'],oldv['stats']['senses'])==(newv['stats']['headwords'],newv['stats']['senses'])==(14642,17320)
 after=snapshot(site);assert before['v86/v86-toeic.json']==after['v86/v86-toeic.json']
 assert set(before)<=set(after) and set(after)-set(before)=={REPORT11,REPORT12,REPORT13,REPORT14}
 changed={p for p in before if before[p]!=after[p]};assert changed<={'v700/revision-data.js'}|MODIFIED|PUBLIC_ADDED|VOCAB_EXTRA|VOCAB_MODIFIED|ADAPTIVE_PUBLIC|ADAPTIVE_CHANGED,changed
 assert q['questionCount']==10000 and q['examCount']==50 and q['newlyReviewedCount']==1813 and q['historicalReviewedCount']==50 and q['optionReasonsCount']==8033
 assert q['parts']['1']['newlyReviewed']==300 and q['parts']['3']['newlyReviewed']==390 and q['parts']['4']['newlyReviewed']==300
 assert q['parts']['3']['evidenceVi']==936 and q['parts']['4']['evidenceVi']==720
 assert q['parts']['7']['newlyReviewed']==424 and q['activeLR06Part7Revisions']==7 and q['activeLR07Part7Revisions']==12 and q['activeLR08Part7Revisions']==12 and q['activeLR09Part7Revisions']==8 and q['activeLR10Part7Revisions']==14 and q['activeLR11Part7Revisions']==8 and q['activeLR12Part7Revisions']==15 and q['activeLR13Part7Revisions']==17 and q['activeLR14Part7Revisions']==15 and q['activeLR01Part7Revisions']==8 and q['parts']['7']['withOptionReasons']==2700 and q['parts']['7']['evidenceVi']==2700
 assert after['v700/revision-data.js']=='53f7e4bfe3552a488cd25c339d14c597f437232f0ae4e6c86e2e0f36a616badc'
 assert after['v700/vocab-search-index.json']=='99ed56dc00f5532d485705cd4492fd24ff6d8fd939bdbe67ba8f7711a4174254'
 assert after['v700/adaptive-index.json']=='cfe37fee1115887e03b0030c538f51019aa73b4ecc4ee795e08e2d77aea4d3a9'
 assert sum(f.stat().st_size for f in site.rglob('*') if f.is_file())<970_000_000
 print('PASS LR11–LR14 Reading and Listening 437 additional deeply reviewed + 55 versioned questions with exact bilingual evidence; all prior content preserved.',sorted(changed))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
