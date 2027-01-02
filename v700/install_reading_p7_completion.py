"""Complete independent Part 7 coverage with immutable explanations and three precise same-key revisions."""
from pathlib import Path
import json,hashlib,re,sys
from install_reading_followup import BANK_SHA,HTMLS,REG,sha,canon,compact,js,read,parse_js
SRC=Path(__file__).resolve().parent
PRIOR_SHA='66c9cf6f3849fbeaf10dc9c8895c3d3beff929f5af99bd4ef0a4673e2d220eb3'
CANDIDATE_SHA='cb43bb4af517d6d4035b6cee783adc82a580685867226d59208f43c4b0af5f8a'
MANIFEST_SHA='10018fcd38771ad0197890412627b477ddbccfb2106d53e879a67d4ecf38170a'
QA_SHA='db98336dcbe12f7519ff8c4c2d294fe1dc2fefa65ec385a67ab198ffd9394093'
TAG='readingP7CompletionRevisions';REPORT='v700/quality-reading-p7-completion-report.json'
def install(site,src=SRC):
 site=Path(site);src=Path(src);folder=src/'reading-p7-completion'
 files=[folder/x for x in ('candidates.json','manifest.json','qa.json')]
 assert [sha(p.read_bytes()) for p in files]==[CANDIDATE_SHA,MANIFEST_SHA,QA_SHA]
 draft,m,qa=map(read,files)
 assert draft['schema']==m['schema']==qa['schema']==1
 assert draft['canonicalBankSha256']==m['canonicalBankSha256']==BANK_SHA
 assert draft['priorRegistrySha256']==m['priorRegistrySha256']==PRIOR_SHA
 assert m['candidateSha256']==qa['candidateSha256']==CANDIDATE_SHA and m['qaSha256']==QA_SHA
 assert qa['review']=='root-reviewed-15-of-15' and len(qa['answers'])==3 and sum(map(len,qa['answers'].values()))==15
 archives=draft['archivedQualityRows'];assert archives==m['archivedQualityRows']==qa['archivedQualityRows'] and len(set(archives))==15
 assert len(draft['revisions'])==len(m['revisions'])==2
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
  prior=cur.copy();prior.pop(TAG);assert prior['revisions'][-2:]==m['revisions'];prior['revisions']=prior['revisions'][:-2];assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha((site/REG).read_bytes())==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons'];sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior);combined={**prior,'revisions':prior['revisions']+m['revisions']};new,new_audio=registry(bank,combined)
 assert audio==new_audio and len(audio)==216
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==3 and sum(len(b['questions']) for a,b in changes)==15 and {a['id'] for a,b in changes}==set(qa['answers'])
 assert {q['id'] for a,b in changes for q in a['questions']}==set(archives)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000
 for a,b in changes:
  assert a['part']==b['part']==7 and a['exam']==b['exam'] and [q['correct'] for q in a['questions']]==[q['correct'] for q in b['questions']]
  assert [{k:v for k,v in s.items() if k!='id'} for s in a['source']]==[{k:v for k,v in s.items() if k!='id'} for s in b['source']]
  altered=[(i+1,q['en']!=z['en'],[(j+1,o['en'],p['en']) for j,(o,p) in enumerate(zip(q['options'],z['options'])) if o['en']!=p['en']]) for i,(q,z) in enumerate(zip(a['questions'],b['questions'])) if q['en']!=z['en'] or any(o['en']!=p['en'] for o,p in zip(q['options'],z['options']))]
  assert json.loads(compact(altered))==qa['exactChanges'][a['id']] and len(altered)==1
  for q in b['questions']:
   assert len(q['options'])==4 and len(q['why'].split())>=8 and all(len(o['why'].split())>=6 for o in q['options'])
   assert q['evidenceVi'] and all(any(t.strip() in s['en'] for s in b['source']) for t in q['evidence'].split('…') if t.strip())
 combined[TAG]={'manifestSha256':MANIFEST_SHA,'priorRegistrySha256':PRIOR_SHA,'groups':3,'questions':15,'part5':0,'part6':0,'part7':15,'preservedArchivedQualityRows':archives}
 buf=js(combined);(site/REG).write_bytes(buf);stamp=sha(buf)[:12]
 for name in HTMLS:
  p=site/name;s=p.read_text();s,n=re.subn(r'revision-data\.js\?v=[A-Za-z0-9-]+','revision-data.js?v='+stamp,s);assert n==1,name;p.write_text(s)
 (site/REPORT).write_text(compact({'schema':1,'groups':3,'questions':15,'originalMetadataRows':1703,'newActiveSidecars':1688,'newArchivedSidecars':15,'preservedOldKeys':15,'audioChanges':0,'independentReviewMatches':15,'source':'Original workplace reading simulations independently reviewed; not ETS questions'})+'\n')
 print('PASS 15 precision revisions in 3 groups; unchanged score keys, source content, historical groups and 216 audio refs')
 return combined
