from pathlib import Path
import argparse,hashlib,json
from install_part6_quality_revisions import install as install_part6,BANK_SHA,PRIOR_SHA,REPORT
from install_vocab_search import install as vocab_install,EXTRA as VOCAB_EXTRA,MODIFIED as VOCAB_MODIFIED
from install_adaptive import install as adaptive_install,PUBLIC_ADDED as ADAPTIVE_PUBLIC,PUBLIC_CHANGED as ADAPTIVE_CHANGED
from install_quality import install as quality_install,MODIFIED as QUALITY_CHANGED,PUBLIC_ADDED as QUALITY_PUBLIC
SRC=Path(__file__).resolve().parent
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):digest(p) for p in site.rglob('*') if p.is_file()}
def apply(site):
 before=snapshot(site);assert before['v86/v86-toeic.json']==BANK_SHA and before['v700/revision-data.js']==PRIOR_SHA
 old=json.loads((site/'v700/vocab-search-index.json').read_bytes());oldrev=json.loads((site/'v700/revision-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
 prev=json.loads((site/'v700/quality-report.json').read_bytes());assert prev['newlyReviewedCount']==448 and prev['parts']['6']['withOptionReasons']==781
 install_part6(site,SRC);vocab_install(site);adaptive_install(site);q=quality_install(site,SRC)
 new=json.loads((site/'v700/vocab-search-index.json').read_bytes());newrev=json.loads((site/'v700/revision-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
 assert (old['stats']['headwords'],old['stats']['senses'])==(14625, 17292)
 assert (new['stats']['headwords'],new['stats']['senses'])==(14625, 17292)
 a={x['key']:x for x in old['entries']};b={x['key']:x for x in new['entries']};assert a.keys()<=b.keys()
 for k,v in a.items():
  assert set(v['terms'])<=set(b[k]['terms']) and {(x['vi'],x['pos']) for x in v['senses']}<={(x['vi'],x['pos']) for x in b[k]['senses']},k
 assert newrev['revisions'][:len(oldrev['revisions'])]==oldrev['revisions']
 after=snapshot(site);assert before['v86/v86-toeic.json']==after['v86/v86-toeic.json'] and set(before)<=set(after) and set(after)-set(before)=={REPORT}
 changed={p for p in before if before[p]!=after[p]}
 allow={'v700/revision-data.js'}|VOCAB_EXTRA|VOCAB_MODIFIED|ADAPTIVE_PUBLIC|ADAPTIVE_CHANGED|QUALITY_CHANGED|QUALITY_PUBLIC
 assert changed<=allow,(changed-allow,allow)
 assert q['questionCount']==10000 and q['examCount']==50
 assert q['newlyReviewedCount']==399 and q['historicalReviewedCount']==50 and q['activeReadingRevisions']==17 and q['activePart7Revisions']==25 and q['activePart6Revisions']==68 and q['part6RepairedAmbiguities']==19
 assert q['parts']['5']['withOptionReasons']==1500 and q['parts']['6']['withOptionReasons']==800 and q['optionReasonsCount']==6562
 assert sum(p.stat().st_size for p in site.rglob('*') if p.is_file())<970_000_000
 print('PASS Part 5 and Part 6 all 2,300 questions have per-option explanations; 19 actual new repairs, 49 earlier active answers moved to historical versions without losing them')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
