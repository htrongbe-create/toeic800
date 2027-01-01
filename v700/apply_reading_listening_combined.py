from pathlib import Path
import argparse,hashlib,json
from install_lr01_part7_quality_revisions import install as install01, BANK_SHA, PRIOR_SHA, REPORT as REPORT01
from install_lr06_part7_quality_revisions import install as install06, REPORT as REPORT06
from install_lr07_part7_quality_revisions import install as install07, REPORT as REPORT07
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
 assert before['v700/vocab-search-index.json']=='b51d961b40ce00ad9a705b6af8c0b6cf23d174273b91519686f2e216c7e9c9d5'
 assert before['v700/adaptive-index.json']=='d7e10a42c2f1813c74fd8a7456f7c5ef0a878d28f797f8a7a99693a32e309e1c'
 prev=json.loads((site/'v700/quality-report.json').read_bytes())
 assert prev['newlyReviewedCount']==672 and prev['historicalReviewedCount']==50 and prev['optionReasonsCount']==6860
 old=parse_js(site/'v700/revision-data.js');oldv=json.loads((site/'v700/vocab-search-index.json').read_bytes())
 install01(site,SRC);install06(site,SRC);install07(site,SRC);vocab_install(site);adaptive_install(site);q=quality_install(site,SRC)
 new=parse_js(site/'v700/revision-data.js');newv=json.loads((site/'v700/vocab-search-index.json').read_bytes())
 assert new['revisions'][:len(old['revisions'])]==old['revisions']
 assert all(new[k]==v for k,v in old.items() if k!='revisions')
 a={x['key']:x for x in oldv['entries']};b={x['key']:x for x in newv['entries']};assert a.keys()<=b.keys()
 for k,v in a.items():
  assert set(v['terms'])<=set(b[k]['terms']) and {(x['vi'],x['pos']) for x in v['senses']}<={(x['vi'],x['pos']) for x in b[k]['senses']},k
 assert (oldv['stats']['headwords'],oldv['stats']['senses'])==(newv['stats']['headwords'],newv['stats']['senses'])==(14642,17320)
 after=snapshot(site);assert before['v86/v86-toeic.json']==after['v86/v86-toeic.json']
 assert set(before)<=set(after) and set(after)-set(before)=={REPORT01,REPORT06,REPORT07}
 changed={p for p in before if before[p]!=after[p]};assert changed<={'v700/revision-data.js'}|MODIFIED|PUBLIC_ADDED|VOCAB_EXTRA|VOCAB_MODIFIED|ADAPTIVE_PUBLIC|ADAPTIVE_CHANGED,changed
 assert q['questionCount']==10000 and q['examCount']==50 and q['newlyReviewedCount']==873 and q['historicalReviewedCount']==50 and q['optionReasonsCount']==7088
 assert q['parts']['1']['newlyReviewed']==132 and q['parts']['3']['newlyReviewed']==117 and q['parts']['4']['newlyReviewed']==90
 assert q['parts']['3']['evidenceVi']==936 and q['parts']['4']['evidenceVi']==720
 assert q['parts']['7']['newlyReviewed']==135 and q['activeLR06Part7Revisions']==7 and q['activeLR07Part7Revisions']==12 and q['activeLR01Part7Revisions']==8 and q['parts']['7']['withOptionReasons']==2322 and q['parts']['7']['evidenceVi']==2700
 assert sum(f.stat().st_size for f in site.rglob('*') if f.is_file())<970_000_000
 print('PASS 228 additional Reading/Listening reviews, 201 sidecar plus 27 versioned items; all prior content preserved.',sorted(changed))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
