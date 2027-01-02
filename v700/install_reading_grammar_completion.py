"""Complete independent Part 5/6 coverage with 26 precise same-key revisions."""
from pathlib import Path
import json,hashlib,re,sys
from install_reading_followup import BANK_SHA,HTMLS,REG,sha,canon,compact,js,read,parse_js
SRC=Path(__file__).resolve().parent
PRIOR_SHA='0231b5055dc9952c2ccc0156355614b505e71dcf247042edbe53ccbf5496ac7a'
CANDIDATE_SHA='aa76e4714fd163494ac23d9b3a54286729a184e150f415b3d1918731c92fd276'
MANIFEST_SHA='de5095a46d6a5a7c6d92294ebab63ff719a4713652ce318484aae8b4058b24d3'
QA_SHA='f3bd2389a9f20910a7a19e4a859bb2438f1293c15f7b5a6f30c94b8b4c97f3bd'
TAG='readingGrammarCompletionRevisions';REPORT='v700/quality-reading-grammar-completion-report.json'
def install(site,src=SRC):
 site=Path(site);src=Path(src);folder=src/'reading-grammar-completion'
 files=[folder/x for x in ('candidates.json','manifest.json','qa.json')]
 assert [sha(p.read_bytes()) for p in files]==[CANDIDATE_SHA,MANIFEST_SHA,QA_SHA]
 draft,m,qa=map(read,files)
 assert draft['schema']==m['schema']==qa['schema']==1
 assert draft['canonicalBankSha256']==m['canonicalBankSha256']==BANK_SHA
 assert draft['priorRegistrySha256']==m['priorRegistrySha256']==PRIOR_SHA
 assert m['candidateSha256']==qa['candidateSha256']==CANDIDATE_SHA and m['qaSha256']==QA_SHA
 assert qa['review']=='root-reviewed-44-of-44' and len(qa['auditedGroups'])==26 and sum(len(x['keys']) for x in qa['auditedGroups'].values())==44
 archives=draft['archivedQualityRows'];assert archives==m['archivedQualityRows']==qa['archivedQualityRows'] and len(set(archives))==44
 assert len(draft['revisions'])==len(m['revisions'])==10
 for a,b in zip(draft['revisions'],m['revisions']):
  assert {k:v for k,v in a.items() if k!='replacements'}=={k:v for k,v in b.items() if k!='replacements'} and len(a['replacements'])==len(b['replacements'])
  for p,n in zip(a['replacements'],b['replacements']):
   assert {k:v for k,v in p.items() if k not in ('group','newGroupSha256')}=={k:v for k,v in n.items() if k not in ('group','newGroupSha256')}
   gp,gn=p['group'],n['group'];assert sha(canon(gp))==p['newGroupSha256'] and sha(canon(gn))==n['newGroupSha256']
   assert {k:v for k,v in gp.items() if k not in ('contentReview','releaseApproved')}=={k:v for k,v in gn.items() if k not in ('contentReview','releaseApproved')}
   assert gp['contentReview']=='pending' and not gp.get('releaseApproved') and gn['contentReview']=='passed' and gn['releaseApproved'] is True
   assert [q['correct'] for q in gn['questions']]==qa['auditedGroups'][n['baseGroupId']]['keys']
 assert sha((site/'v86/v86-toeic.json').read_bytes())==BANK_SHA
 cur=parse_js((site/REG).read_bytes())
 if TAG in cur:
  prior=cur.copy();prior.pop(TAG);assert prior['revisions'][-10:]==m['revisions'];prior['revisions']=prior['revisions'][:-10];assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha((site/REG).read_bytes())==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons'];sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior);combined={**prior,'revisions':prior['revisions']+m['revisions']};new,new_audio=registry(bank,combined)
 assert audio==new_audio and len(audio)==216
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==26 and sum(len(b['questions']) for a,b in changes)==44 and {a['id'] for a,b in changes}==set(qa['auditedGroups'])
 assert {q['id'] for a,b in changes for q in a['questions']}==set(archives)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000
 for a,b in changes:
  assert a['part']==b['part'] in (5,6) and a['exam']==b['exam'] and [q['correct'] for q in a['questions']]==[q['correct'] for q in b['questions']]
  assert [{k:v for k,v in s.items() if k!='id'} for s in a['source']]==[{k:v for k,v in s.items() if k!='id'} for s in b['source']]
  altered=[]
  for i,(q,z) in enumerate(zip(a['questions'],b['questions']),1):
   op=[(j,o['en'],n['en']) for j,(o,n) in enumerate(zip(q['options'],z['options']),1) if o['en']!=n['en']]
   if q['en']!=z['en'] or op:altered.append({'question':i,'oldStem':q['en'],'newStem':z['en'],'optionChanges':op})
   assert len(z['options'])==4 and len(z['why'].split())>=8 and all(len(o['why'].split())>=6 for o in z['options'])
   assert z['evidenceVi']
   if b['part']==5:
    completed=re.sub(r'[-_]{3,}',z['options'][z['correct']]['en'],z['en'],count=1);assert completed==z['evidence']==z['completed'],z['id']
   else:
    assert all(any(t.strip() in src['en'] for src in b['source']) for t in z['evidence'].split('…') if t.strip()),z['id']
  assert json.loads(compact(altered))==qa['auditedGroups'][a['id']]['changes'] and len(altered)==1
 counts={part:sum(len(b['questions']) for a,b in changes if b['part']==part) for part in (5,6)}
 assert counts=={5:20,6:24}
 combined[TAG]={'manifestSha256':MANIFEST_SHA,'priorRegistrySha256':PRIOR_SHA,'groups':26,'questions':44,'part5':20,'part6':24,'part7':0,'preservedArchivedQualityRows':archives}
 buf=js(combined);(site/REG).write_bytes(buf);stamp=sha(buf)[:12]
 for name in HTMLS:
  p=site/name;s=p.read_text();s,n=re.subn(r'revision-data\.js\?v=[A-Za-z0-9-]+','revision-data.js?v='+stamp,s);assert n==1,name;p.write_text(s)
 (site/REPORT).write_text(compact({'schema':1,'groups':26,'questions':44,'originalMetadataRows':814,'newActiveSidecars':770,'newArchivedSidecars':44,'preservedOldKeys':44,'audioChanges':0,'independentReviewMatches':44,'source':'Original workplace reading simulations independently reviewed; not ETS questions'})+'\n')
 print('PASS 44 precision revisions in 26 groups; unchanged score keys, source content, historical groups and 216 audio refs')
 return combined
