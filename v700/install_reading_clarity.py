"""Append 22 independently reviewed original Reading groups; preserve old exam attempts and all audio."""
from pathlib import Path
import hashlib,json,sys,re
SRC=Path(__file__).resolve().parent
PRIOR_SHA='53f7e4bfe3552a488cd25c339d14c597f437232f0ae4e6c86e2e0f36a616badc'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
CANDIDATE_SHA='d37cdef1e7b45de6e583a14cfe81f4832bcd264e9b588ee4332135293d52a651'
MANIFEST_SHA='9dc55c6c10857eb5f05cf6cc1724221f4bebd0b1a23b92cf35e30332dd852654'
QA_SHA='35a986fb8af116dcef3f0ec420e4b283111594d2c5ee740f3b15ae89bc9440ac'
REG='v700/revision-data.js';REPORT='v700/quality-reading-clarity-report.json';TAG='readingClarityRevisions'
HTMLS=['v700/index.html','v700/grammar-practice.html','v201/v700.html','v120/v700.html','v600/strict.html']
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def read(p):return json.loads(p.read_bytes())
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def install(site,src=SRC):
 site=Path(site).resolve();src=Path(src).resolve();root=src/'reading-final-ambiguities'
 paths=[root/x for x in ['candidates.json','manifest.json','qa.json']]
 assert [sha(p.read_bytes()) for p in paths]==[CANDIDATE_SHA,MANIFEST_SHA,QA_SHA]
 draft,m,qa=map(read,paths)
 assert draft['schema']==m['schema']==qa['schema']==1 and draft['priorRegistrySha256']==m['priorRegistrySha256']==PRIOR_SHA
 assert draft['canonicalBankSha256']==m['canonicalBankSha256']==BANK_SHA
 assert m['candidateSha256']==qa['candidateSha256']==CANDIDATE_SHA and m['qaSha256']==QA_SHA
 assert qa['review']=='independent-reviewed-34-of-34' and len(qa['answers'])==22 and sum(map(len,qa['answers'].values()))==34
 assert draft['archivedQualityRows']==m['archivedQualityRows']==qa['archivedQualityRows']==[]
 assert len(draft['revisions'])==len(m['revisions'])==13
 for a,b in zip(draft['revisions'],m['revisions']):
  assert {k:v for k,v in a.items() if k!='replacements'}=={k:v for k,v in b.items() if k!='replacements'}
  assert len(a['replacements'])==len(b['replacements'])
  for p,n in zip(a['replacements'],b['replacements']):
   assert {k:v for k,v in p.items() if k not in ('group','newGroupSha256')}=={k:v for k,v in n.items() if k not in ('group','newGroupSha256')}
   gp,gn=p['group'],n['group'];assert sha(canon(gp))==p['newGroupSha256'] and sha(canon(gn))==n['newGroupSha256']
   assert {k:v for k,v in gp.items() if k not in ('contentReview','releaseApproved')}=={k:v for k,v in gn.items() if k not in ('contentReview','releaseApproved')}
   assert gp['contentReview']=='pending' and gp['releaseApproved'] is False and gn['contentReview']=='passed' and gn['releaseApproved'] is True
   assert [q['correct'] for q in gn['questions']]==qa['answers'][n['baseGroupId']]
 assert sha((site/'v86/v86-toeic.json').read_bytes())==BANK_SHA
 cur=parse_js((site/REG).read_bytes())
 if TAG in cur:
  prior=cur.copy();prior.pop(TAG);assert prior['revisions'][-13:]==m['revisions'];prior['revisions']=prior['revisions'][:-13];assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha((site/REG).read_bytes())==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons']
 sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior);combined={**prior,'revisions':prior['revisions']+m['revisions']};new,new_audio=registry(bank,combined)
 assert audio==new_audio and len(audio)==216
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==22 and sum(len(b['questions']) for a,b in changes)==34
 assert {a['id'] for a,b in changes}==set(qa['answers'])
 assert all(a['part']==b['part'] in [5,6] and a['exam']==b['exam'] for a,b in changes)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000
 for a,b in changes:
  assert [q['correct'] for q in a['questions']]==[q['correct'] for q in b['questions']]
  if b['part']==5:
   assert a['questions'][0]['en']!=b['questions'][0]['en'] and [(o['en'],o['vi']) for o in a['questions'][0]['options']]==[(o['en'],o['vi']) for o in b['questions'][0]['options']]
  else:
   assert len(a['source'])==len(b['source'])==1 and a['source'][0]['en']!=b['source'][0]['en']
   assert all(q['evidence'] in b['source'][0]['en'] for q in b['questions'])
 combined[TAG]={'manifestSha256':MANIFEST_SHA,'priorRegistrySha256':PRIOR_SHA,'groups':22,'questions':34,'part5':18,'part6':16}
 buf=js(combined);(site/REG).write_bytes(buf);stamp=sha(buf)[:12]
 for name in HTMLS:
  p=site/name;s=p.read_text();s,n=re.subn(r'revision-data\.js\?v=[A-Za-z0-9-]+','revision-data.js?v='+stamp,s);assert n==1,name;p.write_text(s)
 (site/REPORT).write_text(compact({'schema':1,'groups':22,'questions':34,'part5':18,'part6':16,'preservedOldKeys':34,'audioChanges':0,'independentReviewMatches':34,'source':'Original workplace reading simulations independently revised; not ETS questions'})+'\n')
 print('PASS 34 revised Part 5/6 questions, exact old keys preserved, 216 audio references unchanged, revision cache refreshed')
 return combined
