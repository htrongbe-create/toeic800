from pathlib import Path
import argparse,hashlib,json,copy,sys
from install_quality_revisions import install as install_pilot,public_paths,BANK_SHA,PRIOR_SHA
from install_vocab_search import install as vocab_install,EXTRA as VOCAB_EXTRA,MODIFIED as VOCAB_MODIFIED
from install_adaptive import install as adaptive_install,PUBLIC_ADDED as ADAPTIVE_PUBLIC,PUBLIC_CHANGED as ADAPTIVE_CHANGED
from install_quality import install as quality_install,MODIFIED as QUALITY_CHANGED,PUBLIC_ADDED as QUALITY_PUBLIC
from build_listening_manifest import build as listening_catalog
SRC=Path(__file__).resolve().parent
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):digest(p) for p in site.rglob('*') if p.is_file()}
def apply(site,sparse=False):
 before=snapshot(site);assert before['v86/v86-toeic.json']==BANK_SHA and before['v700/revision-data.js']==PRIOR_SHA
 old=json.loads((site/'v700/vocab-search-index.json').read_bytes());oldrev=json.loads((site/'v700/revision-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
 stats=install_pilot(site,SRC,strict=not sparse);vocab_install(site);adaptive_install(site);r=quality_install(site,SRC)
 if not sparse:
  oldcat=json.loads((site/'v700/listening-availability.json').read_bytes())
  catalog=listening_catalog(site)
  assert len(oldcat['exams'])==len(catalog['exams'])==50
  changed_groups=0
  for oldex,newex in zip(oldcat['exams'],catalog['exams']):
   assert oldex['id']==newex['id'] and set(oldex['parts'])==set(newex['parts'])
   for part,groups in oldex['parts'].items():
    now=newex['parts'][part];assert len(groups)==len(now)
    for a,b in zip(groups,now):
     if a==b:continue
     assert part=='2' and oldex['id'] in {'LR10','LR12','LR14'} and a['questions']==b['questions']==1
     assert len(a['lines'])==len(b['lines'])==4 and all(l['mp3'] and l['cues']==0 for l in a['lines']+b['lines'])
     changed_groups+=1
  assert changed_groups==27,changed_groups
 new=json.loads((site/'v700/vocab-search-index.json').read_bytes());newrev=json.loads((site/'v700/revision-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
 oldmap={x['key']:x for x in old['entries']};newmap={x['key']:x for x in new['entries']}
 assert oldmap.keys()<=newmap.keys()
 for k,v in oldmap.items():
  assert set(v['terms'])<=set(newmap[k]['terms']);old_senses={(x['vi'],x['pos']) for x in v['senses']};assert old_senses<={(x['vi'],x['pos']) for x in newmap[k]['senses']},k
 assert newrev['revisions'][:len(oldrev['revisions'])]==oldrev['revisions']
 after=snapshot(site);assert before['v86/v86-toeic.json']==after['v86/v86-toeic.json']
 assert set(before)<=set(after)
 added=set(after)-set(before);want=public_paths(SRC/'quality-revisions');assert added==want,(added-want,want-added)
 changed={p for p in before if before[p]!=after[p]}
 allow={'v700/revision-data.js','v700/listening-availability.json'}|VOCAB_EXTRA|VOCAB_MODIFIED|ADAPTIVE_PUBLIC|ADAPTIVE_CHANGED|QUALITY_CHANGED|QUALITY_PUBLIC
 assert changed<=allow,(changed-allow,allow)
 assert old['stats']['headwords']==new['stats']['headwords'] and old['stats']['senses']==new['stats']['senses']
 assert r['questionCount']==10000 and r['examCount']==50 and r['newlyReviewedCount']>=172
 assert sum(p.stat().st_size for p in site.rglob('*') if p.is_file())<970_000_000
 print('PASS every original score, question, old MP3 and word meaning preserved; changed',sorted(changed),'new',len(added),'timing',stats,'report',r['optionReasonsCount'])
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('--sparse-fixture-only',action='store_true');a=p.parse_args();apply(a.site,a.sparse_fixture_only)
