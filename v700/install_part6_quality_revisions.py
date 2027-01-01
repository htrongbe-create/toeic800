"""Repair 19 ambiguous Part 6 distractors within 17 immutable document-group revisions."""
from pathlib import Path
import hashlib,json,sys
SRC=Path(__file__).resolve().parent
PRIOR_SHA='0820fb37f8d299d50ea26479cba3628604ebbd172d76fa76b58c9b6cd9ccfec1'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
REG='v700/revision-data.js';REPORT='v700/quality-part6-report.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def canonical(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def read(p):return json.loads(p.read_bytes())
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def install(site,src=SRC):
 site=Path(site).resolve();src=Path(src).resolve();root=src/'part6-quality-revisions'
 m=read(root/'manifest.json');qa=read(root/'qa.json');draft=read(root/'candidates.json')
 assert m['schema']==1 and m['priorRegistrySha256']==PRIOR_SHA==draft['priorRegistrySha256']
 assert sha((root/'candidates.json').read_bytes())==m['candidateSha256']==qa['candidateSha256']
 assert sha((root/'qa.json').read_bytes())==m['qaSha256']
 assert qa['review']=='independent-blind-19-of-19' and len(qa['answers'])==19
 assert len(draft['revisions'])==len(m['revisions'])==9
 preserved=m['preservedArchivedQualityRows'];assert preserved==draft['preservedArchivedQualityRows'] and len(set(preserved))==49
 for a,b in zip(draft['revisions'],m['revisions']):
  assert {k:v for k,v in a.items() if k!='replacements'}=={k:v for k,v in b.items() if k!='replacements'}
  assert len(a['replacements'])==len(b['replacements'])
  for p,n in zip(a['replacements'],b['replacements']):
   assert {k:v for k,v in p.items() if k not in ('group','newGroupSha256')}=={k:v for k,v in n.items() if k not in ('group','newGroupSha256')}
   gp,gn=p['group'],n['group'];assert sha(canonical(gp))==p['newGroupSha256'] and sha(canonical(gn))==n['newGroupSha256']
   assert {k:v for k,v in gp.items() if k not in ('contentReview','releaseApproved')}=={k:v for k,v in gn.items() if k not in ('contentReview','releaseApproved')}
   assert gp['contentReview']=='pending' and gp['releaseApproved'] is False and gn['contentReview']=='passed' and gn['releaseApproved'] is True
 assert sha((site/'v86/v86-toeic.json').read_bytes())==BANK_SHA
 raw=(site/REG).read_bytes();cur=parse_js(raw)
 count=len(m['revisions'])
 if 'part6QualityRevisions' in cur:
  prior=cur.copy();prior.pop('part6QualityRevisions');assert prior['revisions'][-count:]==m['revisions'];prior['revisions']=prior['revisions'][:-count]
  assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha(raw)==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons']
 sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior);combined={**prior,'revisions':prior['revisions']+m['revisions']};new,newaudio=registry(bank,combined)
 assert audio==newaudio and len(audio)==116
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==17 and all(a['part']==b['part']==6 for a,b in changes)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000
 inherited={qid:r for f in (src/'quality').glob('LR??-p6.json') for qid,r in read(f)['rows'].items()}
 seen=set();untouched=set();changed_sources=0
 for a,b in changes:
  for sa,sb in zip(a['source'],b['source']):
   if (sa['en'],sa['vi'])!=(sb['en'],sb['vi']):
    assert a['id']=='v180-lr13-p6-02' and sa['en'].replace('appears [1]','is reproduced [1]')==sb['en'] and sa['vi'].replace('tên tổ chức xuất hiện [1]','tên tổ chức được thể hiện [1]')==sb['vi']
    changed_sources+=1
  for qaold,qnew in zip(a['questions'],b['questions']):
   qid=qaold['id'];assert qaold['correct']==qnew['correct']
   assert all(any(piece.strip() in s['en'] for s in b['source']) for piece in qnew['evidence'].split('…'))
   if qid in qa['answers']:
    seen.add(qid);assert qnew['correct']==qa['answers'][qid]
    assert qaold['options'][qaold['correct']]['en']==qnew['options'][qnew['correct']]['en']
    assert [o['en'] for o in qaold['options']]!=[o['en'] for o in qnew['options']] or a['id']=='v180-lr13-p6-02'
   else:
    untouched.add(qid);assert qid in inherited
    assert [(o['en'],o['vi']) for o in qaold['options']]==[(o['en'],o['vi']) for o in qnew['options']]
    assert qnew['why']==inherited[qid]['why'] and [o['why'] for o in qnew['options']]==inherited[qid]['reasons']
 assert seen==set(qa['answers']) and untouched==set(preserved) and changed_sources==1
 combined['part6QualityRevisions']={'manifestSha256':sha((root/'manifest.json').read_bytes()),'priorRegistrySha256':PRIOR_SHA,'groups':17,'questions':68,'repairedAmbiguities':19,'preservedArchivedQualityRows':preserved}
 (site/REG).write_bytes(js(combined))
 (site/REPORT).write_text(compact({'schema':1,'groups':17,'questions':68,'newRepairs':19,'archivedReviewedRows':49,'audioChanges':0,'source':'Original English Compass independently clarified choice sets, previous attempts preserved'})+'\n')
 print('PASS 19 ambiguity repairs, 49 inherited explanations, 17 preserved groups and all 50 exams')
 return combined
