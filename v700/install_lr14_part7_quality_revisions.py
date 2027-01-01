"""Append three independently reviewed reading groups (15 questions), keeping previous editions."""
from pathlib import Path
import hashlib,json,sys,re
from collections import Counter
SRC=Path(__file__).resolve().parent
PRIOR_SHA='6b9e773bba843e67c7f290a88af6d53a05f85a628465e1aa47c55c2af972cc9f'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
REG='v700/revision-data.js';REPORT='v700/quality-lr14-part7-report.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def canonical(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def read(p):return json.loads(p.read_bytes())
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def install(site,src=SRC):
 site=Path(site).resolve();src=Path(src).resolve();root=src/'lr14-part7-quality-revisions'
 m=read(root/'manifest.json');qa=read(root/'qa.json');draft=read(root/'candidates.json')
 assert m['schema']==1 and m['priorRegistrySha256']==PRIOR_SHA==draft['priorRegistrySha256']
 assert sha((root/'candidates.json').read_bytes())==m['candidateSha256']==qa['candidateSha256']
 assert sha((root/'qa.json').read_bytes())==m['qaSha256']
 assert qa['review']=='independent-reviewed-15-of-15' and len(qa['answers'])==3 and sum(len(x) for x in qa['answers'].values())==15
 assert len(draft['revisions'])==len(m['revisions'])==1
 a,b=draft['revisions'][0],m['revisions'][0]
 assert {k:v for k,v in a.items() if k!='replacements'}=={k:v for k,v in b.items() if k!='replacements'}
 assert len(a['replacements'])==len(b['replacements'])==3
 for p,n in zip(a['replacements'],b['replacements']):
  assert {k:v for k,v in p.items() if k not in ('group','newGroupSha256')}=={k:v for k,v in n.items() if k not in ('group','newGroupSha256')}
  gp,gn=p['group'],n['group'];assert sha(canonical(gp))==p['newGroupSha256'] and sha(canonical(gn))==n['newGroupSha256']
  assert {k:v for k,v in gp.items() if k not in ('contentReview','releaseApproved')}=={k:v for k,v in gn.items() if k not in ('contentReview','releaseApproved')}
  assert gp['contentReview']=='pending' and gp['releaseApproved'] is False and gn['contentReview']=='passed' and gn['releaseApproved'] is True
  assert [q['correct'] for q in gn['questions']]==qa['answers'][n['baseGroupId']]
 assert sha((site/'v86/v86-toeic.json').read_bytes())==BANK_SHA
 cur=parse_js((site/REG).read_bytes())
 if 'lr14Part7QualityRevisions' in cur:
  prior=cur.copy();prior.pop('lr14Part7QualityRevisions');assert prior['revisions'][-1:]==m['revisions'];prior['revisions']=prior['revisions'][:-1];assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha((site/REG).read_bytes())==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons']
 sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior)
 combined={**prior,'revisions':prior['revisions']+m['revisions']}
 new,new_audio=registry(bank,combined)
 assert audio==new_audio and len(audio)==216
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==3 and all(a['part']==b['part']==7 and a['exam']==b['exam']=='LR14' for a,b in changes)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000 and sum(len(b['questions']) for a,b in changes)==15
 # Only these three groups may change; preserve all source documents and keyed option positions.
 assert {x['id'] for x,y in changes}=={'v200-lr14-p7-11','v200-lr14-p7-12','v200-lr14-p7-14'}
 for oldg,newg in changes:
  num=int(oldg['id'].rsplit('-',1)[1])
  assert [(s['en'],s['vi']) for s in oldg['source']]==[(s['en'],s['vi']) for s in newg['source']]
  for i,(x,y) in enumerate(zip(oldg['questions'],newg['questions'])):
   assert x['correct']==y['correct']
   oldopts=[(o['en'],o['vi']) for o in x['options']];newopts=[(o['en'],o['vi']) for o in y['options']]
   if (num,i) in ((11,1),(12,1),(14,0)):
    assert x['en']!=y['en'] and x['vi']!=y['vi']
    if num==14:assert oldopts==newopts and y['en']=='How many individual units were ordered in total?'
    else:assert oldopts!=newopts
   else:assert (x['en'],x['vi'],oldopts)==(y['en'],y['vi'],newopts)
 # Validate complete exact support and option ordering independent of the old wording.
 for a,b in changes:
  assert [q['correct'] for q in a['questions']]==[q['correct'] for q in b['questions']]
  assert all(any(piece.strip() in s['en'] for s in b['source']) for q in b['questions'] for piece in q['evidence'].split('…'))
 normalize=lambda t:re.sub(r'\s+',' ',t.strip().casefold())
 # Generic literal stems can occur across independent passages; prevent recognizable duplicate source content or identical question+context.
 context_counts=Counter(tuple(normalize(s['en']) for s in g['source']) for g in new if g.get('exam_type')=='LR' and g['part']==7)
 assert all(context_counts[tuple(normalize(s['en']) for s in b['source'])]==1 for a,b in changes)
 combined['lr14Part7QualityRevisions']={'manifestSha256':sha((root/'manifest.json').read_bytes()),'priorRegistrySha256':PRIOR_SHA,'groups':3,'questions':15,'exam':'LR14'}
 (site/REG).write_bytes(js(combined))
 (site/REPORT).write_text(compact({'schema':1,'groups':3,'questions':15,'exam':'LR14','preservedOldKeys':15,'audioChanges':0,'independentReviewMatches':15,'source':'Original workplace reading simulations independently revised; not ETS questions'})+'\n')
 print('PASS 15 revised Part 7 questions and 3 complete document groups; all old editions and Listening audio preserved')
 return combined
