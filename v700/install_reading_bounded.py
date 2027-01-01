"""Install independently reviewed precision revisions; keep all original score IDs and sources archived."""
from pathlib import Path
import hashlib,json,sys,re
SRC=Path(__file__).resolve().parent
PRIOR_SHA='9c50fbf86556138c57de04dfd716a7b22791d41b77ba4cc53f882f2dab4e186e'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
CANDIDATE_SHA='468b288523c679dd030ec4fb1273bcd41d64c64d5da7591300721229ed9fe9f5'
MANIFEST_SHA='8cdcdea45cab1bd84373f94afd561c3c6ba41d615672cd0f6e5b808aa72b77f7'
QA_SHA='ab7ced0f3453543c13b0ad8f82035bd5aae3084937046369ada8177b85fb9c13'
REG='v700/revision-data.js';REPORT='v700/quality-reading-bounded-report.json';TAG='readingDeepRevisions'
HTMLS=['v700/index.html','v700/grammar-practice.html','v201/v700.html','v120/v700.html','v600/strict.html']
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def read(p):return json.loads(p.read_bytes())
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def install(site,src=SRC):
 site=Path(site).resolve();src=Path(src).resolve();root=src/'reading-bounded-recovery'
 paths=[root/x for x in ['candidate-drafts.json','manifest.json','qa.json']]
 assert [sha(p.read_bytes()) for p in paths]==[CANDIDATE_SHA,MANIFEST_SHA,QA_SHA]
 draft,m,qa=map(read,paths);assert draft['schema']==m['schema']==qa['schema']==1
 assert draft['priorRegistrySha256']==m['priorRegistrySha256']==PRIOR_SHA and draft['canonicalBankSha256']==m['canonicalBankSha256']==BANK_SHA
 assert m['candidateSha256']==qa['candidateSha256']==CANDIDATE_SHA and m['qaSha256']==QA_SHA
 assert qa['review']=='independent-reviewed-23-of-23' and len(qa['answers'])==12 and sum(map(len,qa['answers'].values()))==23
 archives=draft['archivedQualityRows'];assert archives==m['archivedQualityRows']==qa['archivedQualityRows'] and len(set(archives))==23
 assert len(draft['revisions'])==len(m['revisions'])==5
 for a,b in zip(draft['revisions'],m['revisions']):
  assert {k:v for k,v in a.items() if k!='replacements'}=={k:v for k,v in b.items() if k!='replacements'} and len(a['replacements'])==len(b['replacements'])
  for p,n in zip(a['replacements'],b['replacements']):
   assert {k:v for k,v in p.items() if k not in ('group','newGroupSha256')}=={k:v for k,v in n.items() if k not in ('group','newGroupSha256')}
   gp,gn=p['group'],n['group'];assert sha(canon(gp))==p['newGroupSha256'] and sha(canon(gn))==n['newGroupSha256']
   assert {k:v for k,v in gp.items() if k not in ('contentReview','releaseApproved')}=={k:v for k,v in gn.items() if k not in ('contentReview','releaseApproved')}
   assert gp['contentReview']=='pending' and not gp.get('releaseApproved') and gn['contentReview']=='passed' and gn['releaseApproved'] is True
   assert [q['correct'] for q in gn['questions']]==qa['answers'][n['baseGroupId']]
 assert sha((site/'v86/v86-toeic.json').read_bytes())==BANK_SHA
 cur=parse_js((site/REG).read_bytes())
 if TAG in cur:
  prior=cur.copy();prior.pop(TAG);assert prior['revisions'][-5:]==m['revisions'];prior['revisions']=prior['revisions'][:-5];assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha((site/REG).read_bytes())==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons'];sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior);combined={**prior,'revisions':prior['revisions']+m['revisions']};new,new_audio=registry(bank,combined)
 assert audio==new_audio and len(audio)==216
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==12 and sum(len(b['questions']) for a,b in changes)==23 and {a['id'] for a,b in changes}==set(qa['answers'])
 assert {q['id'] for a,b in changes for q in a['questions']}==set(archives)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000
 for a,b in changes:
  assert a['part']==b['part'] in (5,6,7) and a['exam']==b['exam'] and [q['correct'] for q in a['questions']]==[q['correct'] for q in b['questions']]
  assert [{k:v for k,v in s.items() if k!='id'} for s in a['source']]==[{k:v for k,v in s.items() if k!='id'} for s in b['source']]
  assert all(len(q['options'])==4 and q['evidence'] and q['evidenceVi'] and all(len(o.get('why','').split())>=6 for o in q['options']) for q in b['questions'])
 counts={p:sum(len(b['questions']) for a,b in changes if a['part']==p) for p in (5,6,7)};assert counts=={5:8,6:4,7:11}
 combined[TAG]={'manifestSha256':MANIFEST_SHA,'priorRegistrySha256':PRIOR_SHA,'groups':12,'questions':23,'part5':8,'part6':4,'part7':11,'preservedArchivedQualityRows':archives}
 buf=js(combined);(site/REG).write_bytes(buf);stamp=sha(buf)[:12]
 for name in HTMLS:
  p=site/name;s=p.read_text();s,n=re.subn(r'revision-data\.js\?v=[A-Za-z0-9-]+','revision-data.js?v='+stamp,s);assert n==1,name;p.write_text(s)
 (site/REPORT).write_text(compact({'schema':1,'groups':12,'questions':23,'part5':8,'part6':4,'part7':11,'originalMetadataRows':292,'newActiveSidecars':269,'newArchivedSidecars':23,'preservedOldKeys':23,'audioChanges':0,'independentReviewMatches':23,'source':'Original workplace reading simulations independently reviewed; not ETS questions'})+'\n')
 print('PASS 23 precision revisions in 12 groups, same scoring keys and parallel historical groups, 216 audio refs unchanged')
 return combined
