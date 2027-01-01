"""Install independently reviewed precision revisions; keep all original score IDs and sources archived."""
from pathlib import Path
import hashlib,json,sys,re
SRC=Path(__file__).resolve().parent
PRIOR_SHA='21141d7e8763659e629752ee237ca6c217d4c1d9aafade1e6b8b8902c61c86bf'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
CANDIDATE_SHA='ad6996285bd4381dc4d8be1ffb7600764c7ab59087e3c58f828b6ffd5e663015'
MANIFEST_SHA='565a5d01291d6f8b61c17d58d43b74cc1613be570aa90865f9678b5c6a04b833'
QA_SHA='114408de5dba7082daffab8c4dff15919cc092d05dfcf8c366a9db77eb0680d0'
REG='v700/revision-data.js';REPORT='v700/quality-reading-final-followup-report.json';TAG='readingFollowupRevisions'
HTMLS=['v700/index.html','v700/grammar-practice.html','v201/v700.html','v120/v700.html','v600/strict.html']
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def read(p):return json.loads(p.read_bytes())
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def install(site,src=SRC):
 site=Path(site).resolve();src=Path(src).resolve();root=src/'reading-final-followup'
 paths=[root/x for x in ['candidates.json','manifest.json','qa.json']]
 assert [sha(p.read_bytes()) for p in paths]==[CANDIDATE_SHA,MANIFEST_SHA,QA_SHA]
 draft,m,qa=map(read,paths);assert draft['schema']==m['schema']==qa['schema']==1
 assert draft['priorRegistrySha256']==m['priorRegistrySha256']==PRIOR_SHA and draft['canonicalBankSha256']==m['canonicalBankSha256']==BANK_SHA
 assert m['candidateSha256']==qa['candidateSha256']==CANDIDATE_SHA and m['qaSha256']==QA_SHA
 assert qa['review']=='independent-reviewed-11-of-11' and len(qa['answers'])==5 and sum(map(len,qa['answers'].values()))==11
 archives=draft['archivedQualityRows'];assert archives==m['archivedQualityRows']==qa['archivedQualityRows'] and len(set(archives))==11
 assert len(draft['revisions'])==len(m['revisions'])==3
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
  prior=cur.copy();prior.pop(TAG);assert prior['revisions'][-3:]==m['revisions'];prior['revisions']=prior['revisions'][:-3];assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha((site/REG).read_bytes())==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons'];sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior);combined={**prior,'revisions':prior['revisions']+m['revisions']};new,new_audio=registry(bank,combined)
 assert audio==new_audio and len(audio)==216
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==5 and sum(len(b['questions']) for a,b in changes)==11 and {a['id'] for a,b in changes}==set(qa['answers'])
 assert {q['id'] for a,b in changes for q in a['questions']}==set(archives)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000
 for a,b in changes:
  assert a['part']==b['part'] in (5,6) and a['exam']==b['exam'] and [q['correct'] for q in a['questions']]==[q['correct'] for q in b['questions']]
  if a['part']==5:
   assert a['source']==b['source']==[] and a['questions'][0]['en']==b['questions'][0]['en']
   assert sum(o['en']!=p['en'] for o,p in zip(a['questions'][0]['options'],b['questions'][0]['options']))==1
  else:
   assert len(a['source'])==len(b['source'])==1 and a['source'][0]['en']!=b['source'][0]['en']
   assert all([(o['en'],o['vi']) for o in q['options']]==[(o['en'],o['vi']) for o in p['options']] for q,p in zip(a['questions'],b['questions']))
   assert all(all(any(f.strip() in s['en'] for s in b['source']) for f in q['evidence'].split('…') if f.strip()) for q in b['questions'])
  assert all(len(q['options'])==4 and q['evidence'] and q['evidenceVi'] and all(len(o.get('why','').split())>=6 for o in q['options']) for q in b['questions'])
 counts={p:sum(len(b['questions']) for a,b in changes if a['part']==p) for p in (5,6,7)};assert counts=={5:3,6:8,7:0}
 combined[TAG]={'manifestSha256':MANIFEST_SHA,'priorRegistrySha256':PRIOR_SHA,'groups':5,'questions':11,'part5':3,'part6':8,'part7':0,'preservedArchivedQualityRows':archives}
 buf=js(combined);(site/REG).write_bytes(buf);stamp=sha(buf)[:12]
 for name in HTMLS:
  p=site/name;s=p.read_text();s,n=re.subn(r'revision-data\.js\?v=[A-Za-z0-9-]+','revision-data.js?v='+stamp,s);assert n==1,name;p.write_text(s)
 (site/REPORT).write_text(compact({'schema':1,'groups':5,'questions':11,'part5':3,'part6':8,'part7':0,'originalMetadataRows':798,'newActiveSidecars':787,'newArchivedSidecars':11,'preservedOldKeys':11,'audioChanges':0,'independentReviewMatches':11,'source':'Original workplace reading simulations independently reviewed; not ETS questions'})+'\n')
 print('PASS 11 precision revisions in 5 groups, same scoring keys and parallel historical groups, 216 audio refs unchanged')
 return combined
