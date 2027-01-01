from pathlib import Path
import argparse,hashlib,json
from install_lr06_part2_quality import install as pilot_install,public_paths,BANK_SHA,PRIOR_SHA
from install_vocab_search import install as vocab_install, EXTRA as VOCAB_EXTRA, MODIFIED as VOCAB_MODIFIED
from install_adaptive import install as adaptive_install,PUBLIC_ADDED as ADAPTIVE_PUBLIC,PUBLIC_CHANGED as ADAPTIVE_CHANGED
from install_quality import install as quality_install,MODIFIED as QUALITY_CHANGED,PUBLIC_ADDED as QUALITY_PUBLIC
from build_listening_manifest import build as listening_catalog
SRC=Path(__file__).resolve().parent
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snap(site):return {str(p.relative_to(site)):digest(p) for p in site.rglob('*') if p.is_file()}
def apply(site,sparse=False):
 before=snap(site);assert before['v86/v86-toeic.json']==BANK_SHA and before['v700/revision-data.js']==PRIOR_SHA
 assert before['v700/vocab-search-index.json']=='ec77f67e162fad5c5558200b5adff9c8d801c8191f9f29e1a828195fefa08d00'
 assert before['v700/adaptive-index.json']=='bb2fcff7ec28d2d34b8f14d65f6a0c6af3c990a192b7e546f0b566e245cb8b4f'
 old=json.loads((site/'v700/vocab-search-index.json').read_bytes());old_detail=next(x for x in json.loads((site/'v700/vocab-search-details-1f.json').read_bytes())['entries'] if x['key']=='toner cartridge');oldrev=json.loads((site/'v700/revision-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
 prev=json.loads((site/'v700/quality-report.json').read_bytes());assert prev['newlyReviewedCount']==597 and prev['historicalReviewedCount']==50 and prev['optionReasonsCount']==6760
 stats=pilot_install(site,SRC,strict=True);vocab_install(site);adaptive_install(site);q=quality_install(site,SRC)
 if not sparse:
  oldcat=json.loads((site/'v700/listening-availability.json').read_bytes());cat=listening_catalog(site);changed=0
  assert len(oldcat['exams'])==len(cat['exams'])==50
  for a,b in zip(oldcat['exams'],cat['exams']):
   assert a['id']==b['id'] and set(a['parts'])==set(b['parts'])
   for p,gs in a['parts'].items():
    gg=b['parts'][p];assert len(gs)==len(gg)
    for x,y in zip(gs,gg):
     if x==y:continue
     assert a['id']=='LR06' and p=='2' and x['questions']==y['questions']==1
     assert len(x['lines'])==len(y['lines'])==4 and all(l['mp3'] and l['cues']==0 for l in x['lines']+y['lines']);changed+=1
  assert changed==25
  assert sum(len(g['lines']) for e in cat['exams'] for gs in e['parts'].values() for g in gs)==9314
  assert sum(l['cues'] for e in cat['exams'] for gs in e['parts'].values() for g in gs for l in g['lines'])==6712
 new=json.loads((site/'v700/vocab-search-index.json').read_bytes());newrev=json.loads((site/'v700/revision-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
 a={x['key']:x for x in old['entries']};b={x['key']:x for x in new['entries']};assert a.keys()<=b.keys()
 for k,v in a.items():
  assert set(v['terms'])<=set(b[k]['terms']),k
  before_senses={(x['vi'],x['pos']) for x in v['senses']};after_senses={(x['vi'],x['pos']) for x in b[k]['senses']}
  if k=='toner cartridge':
   assert before_senses=={('hộp mực máy in','')} and after_senses=={('hộp mực máy in','n.')}
   new_detail=next(x for x in json.loads((site/'v700/vocab-search-details-1f.json').read_bytes())['entries'] if x['key']==k)
   a0,b0=old_detail['senses'][0],new_detail['senses'][0]
   assert a0['vi']==b0['vi'] and a0['pos']=='' and b0['pos']=='n.' and set(a0['refs'])<=set(b0['refs']) and set(a0['scopes'])<=set(b0['scopes']) and b0['examples']
  else:assert before_senses<=after_senses,k
 assert newrev['revisions'][:len(oldrev['revisions'])]==oldrev['revisions']
 assert all(newrev[k]==v for k,v in oldrev.items() if k!='revisions')
 assert (old['stats']['headwords'],old['stats']['senses'])==(14625,17292)
 assert (new['stats']['headwords'],new['stats']['senses'])==(14642,17320)
 print('Vocabulary old/new',old['stats']['headwords'],old['stats']['senses'],new['stats']['headwords'],new['stats']['senses'])
 after=snap(site);assert set(before)<=set(after) and after['v86/v86-toeic.json']==BANK_SHA
 assert set(after)-set(before)==public_paths(SRC/'lr06-part2-quality')
 changed={p for p in before if before[p]!=after[p]};allow={'v700/revision-data.js','v700/listening-availability.json'}|VOCAB_EXTRA|VOCAB_MODIFIED|ADAPTIVE_PUBLIC|ADAPTIVE_CHANGED|QUALITY_CHANGED|QUALITY_PUBLIC
 assert changed<=allow,(changed-allow)
 assert q['questionCount']==10000 and q['examCount']==50 and q['newlyReviewedCount']==672 and q['historicalReviewedCount']==50 and q['optionReasonsCount']==6860 and q['activeLR06Part2Revisions']==25 and q['part2ReasonsSharedAcrossReviewRoutes']==650
 assert q['parts']['1']['newlyReviewed']==96 and q['parts']['3']['newlyReviewed']==117 and q['parts']['4']['newlyReviewed']==60
 assert q['parts']['2']['withOptionReasons']==1077 and q['parts']['2']['evidenceEn']==302 and q['parts']['2']['evidenceVi']==302
 assert sum(p.stat().st_size for p in site.rglob('*') if p.is_file())<970_000_000
 print('PASS all existing answers, attempts, 50 exams and previous audio preserved; 25 LR06 revised Part2 groups, 100 verified new MP3:',stats)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('--sparse-fixture-only',action='store_true');a=p.parse_args();apply(a.site,a.sparse_fixture_only)
