"""Append five independently reviewed reading groups (25 questions), keeping previous editions."""
from pathlib import Path
import hashlib,json,sys,re
from collections import Counter
SRC=Path(__file__).resolve().parent
PRIOR_SHA='cd9dc871b6eccec922c505828274633c666bc307ee4c057d6f62569e66b60d46'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
REG='v700/revision-data.js';REPORT='v700/quality-lr01-part7-report.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def canonical(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def read(p):return json.loads(p.read_bytes())
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def install(site,src=SRC):
 site=Path(site).resolve();src=Path(src).resolve();root=src/'lr01-part7-quality-revisions'
 m=read(root/'manifest.json');qa=read(root/'qa.json');draft=read(root/'candidates.json')
 assert m['schema']==1 and m['priorRegistrySha256']==PRIOR_SHA==draft['priorRegistrySha256']
 assert sha((root/'candidates.json').read_bytes())==m['candidateSha256']==qa['candidateSha256']
 assert sha((root/'qa.json').read_bytes())==m['qaSha256']
 assert qa['review']=='independent-reviewed-8-of-8' and len(qa['answers'])==2 and sum(len(x) for x in qa['answers'].values())==8
 assert len(draft['revisions'])==len(m['revisions'])==1
 a,b=draft['revisions'][0],m['revisions'][0]
 assert {k:v for k,v in a.items() if k!='replacements'}=={k:v for k,v in b.items() if k!='replacements'}
 assert len(a['replacements'])==len(b['replacements'])==2
 for p,n in zip(a['replacements'],b['replacements']):
  assert {k:v for k,v in p.items() if k not in ('group','newGroupSha256')}=={k:v for k,v in n.items() if k not in ('group','newGroupSha256')}
  gp,gn=p['group'],n['group'];assert sha(canonical(gp))==p['newGroupSha256'] and sha(canonical(gn))==n['newGroupSha256']
  assert {k:v for k,v in gp.items() if k not in ('contentReview','releaseApproved')}=={k:v for k,v in gn.items() if k not in ('contentReview','releaseApproved')}
  assert gp['contentReview']=='pending' and gp['releaseApproved'] is False and gn['contentReview']=='passed' and gn['releaseApproved'] is True
  assert [q['correct'] for q in gn['questions']]==qa['answers'][n['baseGroupId']]
 assert sha((site/'v86/v86-toeic.json').read_bytes())==BANK_SHA
 cur=parse_js((site/REG).read_bytes())
 if 'lr01Part7QualityRevisions' in cur:
  prior=cur.copy();prior.pop('lr01Part7QualityRevisions');assert prior['revisions'][-1:]==m['revisions'];prior['revisions']=prior['revisions'][:-1];assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha((site/REG).read_bytes())==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons']
 sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior)
 combined={**prior,'revisions':prior['revisions']+m['revisions']}
 new,new_audio=registry(bank,combined)
 assert audio==new_audio and len(audio)==216
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==2 and all(a['part']==b['part']==7 and a['exam']==b['exam']=='LR01' for a,b in changes)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000 and sum(len(b['questions']) for a,b in changes)==8
 # Verify only the two source clauses changed; all question stems and choices remain exact.
 edits={
  'v86-to-r01-p7-06':('We will contact everyone whose work is selected by October 30.','By October 30, we will contact everyone whose work has been selected.','Chúng tôi liên hệ người được chọn chậm nhất 30/10.','Chậm nhất ngày 30/10, chúng tôi sẽ liên hệ mọi người có tác phẩm đã được chọn.'),
  'v86-to-r01-p7-15':('If multiple items from a set purchased at a promotional price are returned separately, the retained item will be charged at its regular individual price.','If only part of a set purchased at a promotional price is returned, any retained items will be charged at their regular individual prices.','Nếu trả riêng một số món của bộ mua giá khuyến mãi, món giữ lại tính giá lẻ thường.','Nếu chỉ trả lại một phần của bộ mua với giá khuyến mãi, mỗi món giữ lại sẽ được tính theo giá lẻ thông thường.')
 }
 for oldg,newg in changes:
  a0,b0,av,bv=edits[oldg['id']]
  assert len(oldg['source'])==len(newg['source']) and sum(a0 in x['en'] for x in oldg['source'])==1
  for x,y in zip(oldg['source'],newg['source']):
   assert x['en'].replace(a0,b0)==y['en'] and x['vi'].replace(av,bv)==y['vi']
  for x,y in zip(oldg['questions'],newg['questions']):
   assert x['en']==y['en'] and x['vi']==y['vi'] and x['correct']==y['correct']
   assert [(o['en'],o['vi']) for o in x['options']]==[(o['en'],o['vi']) for o in y['options']]
 # Validate complete exact support and option ordering independent of the old wording.
 for a,b in changes:
  assert [q['correct'] for q in a['questions']]==[q['correct'] for q in b['questions']]
  assert all(any(piece.strip() in s['en'] for s in b['source']) for q in b['questions'] for piece in q['evidence'].split('…'))
 normalize=lambda t:re.sub(r'\s+',' ',t.strip().casefold())
 # Generic literal stems can occur across independent passages; prevent recognizable duplicate source content or identical question+context.
 context_counts=Counter(tuple(normalize(s['en']) for s in g['source']) for g in new if g.get('exam_type')=='LR' and g['part']==7)
 assert all(context_counts[tuple(normalize(s['en']) for s in b['source'])]==1 for a,b in changes)
 combined['lr01Part7QualityRevisions']={'manifestSha256':sha((root/'manifest.json').read_bytes()),'priorRegistrySha256':PRIOR_SHA,'groups':2,'questions':8,'exam':'LR01'}
 (site/REG).write_bytes(js(combined))
 (site/REPORT).write_text(compact({'schema':1,'groups':2,'questions':8,'exam':'LR01','preservedOldKeys':8,'audioChanges':0,'independentReviewMatches':8,'source':'Original workplace reading simulations independently revised; not ETS questions'})+'\n')
 print('PASS 8 revised Part 7 questions and 2 complete document groups; all old editions and Listening audio preserved')
 return combined
