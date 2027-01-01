"""Append four independently reviewed reading groups (17 questions), keeping previous editions."""
from pathlib import Path
import hashlib,json,sys,re
from collections import Counter
SRC=Path(__file__).resolve().parent
PRIOR_SHA='411ec47abde5585cf711e457972bd081542e59a49230a784e539c9343d1b3753'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
REG='v700/revision-data.js';REPORT='v700/quality-lr13-part7-report.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def canonical(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def read(p):return json.loads(p.read_bytes())
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def install(site,src=SRC):
 site=Path(site).resolve();src=Path(src).resolve();root=src/'lr13-part7-quality-revisions'
 m=read(root/'manifest.json');qa=read(root/'qa.json');draft=read(root/'candidates.json')
 assert m['schema']==1 and m['priorRegistrySha256']==PRIOR_SHA==draft['priorRegistrySha256']
 assert sha((root/'candidates.json').read_bytes())==m['candidateSha256']==qa['candidateSha256']
 assert sha((root/'qa.json').read_bytes())==m['qaSha256']
 assert qa['review']=='independent-reviewed-17-of-17' and len(qa['answers'])==4 and sum(len(x) for x in qa['answers'].values())==17
 assert len(draft['revisions'])==len(m['revisions'])==1
 a,b=draft['revisions'][0],m['revisions'][0]
 assert {k:v for k,v in a.items() if k!='replacements'}=={k:v for k,v in b.items() if k!='replacements'}
 assert len(a['replacements'])==len(b['replacements'])==4
 for p,n in zip(a['replacements'],b['replacements']):
  assert {k:v for k,v in p.items() if k not in ('group','newGroupSha256')}=={k:v for k,v in n.items() if k not in ('group','newGroupSha256')}
  gp,gn=p['group'],n['group'];assert sha(canonical(gp))==p['newGroupSha256'] and sha(canonical(gn))==n['newGroupSha256']
  assert {k:v for k,v in gp.items() if k not in ('contentReview','releaseApproved')}=={k:v for k,v in gn.items() if k not in ('contentReview','releaseApproved')}
  assert gp['contentReview']=='pending' and gp['releaseApproved'] is False and gn['contentReview']=='passed' and gn['releaseApproved'] is True
  assert [q['correct'] for q in gn['questions']]==qa['answers'][n['baseGroupId']]
 assert sha((site/'v86/v86-toeic.json').read_bytes())==BANK_SHA
 cur=parse_js((site/REG).read_bytes())
 if 'lr13Part7QualityRevisions' in cur:
  prior=cur.copy();prior.pop('lr13Part7QualityRevisions');assert prior['revisions'][-1:]==m['revisions'];prior['revisions']=prior['revisions'][:-1];assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha((site/REG).read_bytes())==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons']
 sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior)
 combined={**prior,'revisions':prior['revisions']+m['revisions']}
 new,new_audio=registry(bank,combined)
 assert audio==new_audio and len(audio)==216
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==4 and all(a['part']==b['part']==7 and a['exam']==b['exam']=='LR13' for a,b in changes)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000 and sum(len(b['questions']) for a,b in changes)==17
 # Four specified groups: precise check-in window and independent replacements for chained computations.
 assert {x['id'] for x,y in changes}=={'v180-lr13-p7-10','v180-lr13-p7-11','v180-lr13-p7-13','v180-lr13-p7-15'}
 for oldg,newg in changes:
  num=int(oldg['id'].rsplit('-',1)[1])
  assert len(oldg['source'])==len(newg['source'])
  for x,y in zip(oldg['source'],newg['source']):assert (x['en'],x['vi'])==(y['en'],y['vi'])
  for i,(x,y) in enumerate(zip(oldg['questions'],newg['questions'])):
   assert x['correct']==y['correct']
   en=x['en'];vi=x['vi'];a=[(o['en'],o['vi']) for o in x['options']];b=[(o['en'],o['vi']) for o in y['options']]
   if num==10 and i==0:a[1]=('When the user has not checked in within fifteen minutes of the booked start time.','Khi người dùng chưa xác nhận có mặt trong vòng mười lăm phút từ giờ bắt đầu đã đặt.')
   if num==11 and i==2:
    en="Why would no after-hours charge apply to Sandra's scheduled presentation?";vi='Vì sao buổi thuyết trình theo lịch của Sandra không bị thu phụ phí ngoài giờ?'
    a=[('She has fewer than twenty participants.','Cô có ít hơn 20 người tham gia.'),('She has not requested video conferencing.','Cô không yêu cầu họp video.'),('The presentation takes place within standard operating hours.','Buổi thuyết trình diễn ra trong giờ hoạt động tiêu chuẩn.'),('The room has a projector.','Phòng có máy chiếu.')]
   if num==13 and i==2:a[0]=('Three vegetarian meals','Ba suất ăn chay')
   if num==13 and i==3:
    en='What does the caterer say about changes made after the final head-count deadline?';vi='Đơn vị phục vụ nói gì về các thay đổi sau hạn chốt số người?'
    a=[('All changes will be accepted without restriction.','Mọi thay đổi được chấp nhận không giới hạn.'),('A new lunch option must be selected.','Phải chọn suất ăn mới.'),('A second delivery charge automatically applies.','Tự động tính phí giao lần hai.'),('Changes may be declined if ingredients have already been purchased.','Có thể từ chối thay đổi nếu nguyên liệu đã được mua.')]
   if num==15 and i==2:
    en='Why did the Media Lab apply a rental discount?';vi='Vì sao Media Lab áp dụng giảm giá thuê?'
    a=[('Elise booked two cameras.','Elise đặt hai máy quay.'),('The equipment was rented for three consecutive days.','Thiết bị được thuê ba ngày liên tiếp.'),('Elise agreed to collect it before 9 a.m.','Elise đồng ý nhận trước 9 giờ sáng.'),('The accessories were rented separately.','Các phụ kiện được thuê riêng.')]
   assert (en,vi)==(y['en'],y['vi']) and a==b
 # Validate complete exact support and option ordering independent of the old wording.
 for a,b in changes:
  assert [q['correct'] for q in a['questions']]==[q['correct'] for q in b['questions']]
  assert all(any(piece.strip() in s['en'] for s in b['source']) for q in b['questions'] for piece in q['evidence'].split('…'))
 normalize=lambda t:re.sub(r'\s+',' ',t.strip().casefold())
 # Generic literal stems can occur across independent passages; prevent recognizable duplicate source content or identical question+context.
 context_counts=Counter(tuple(normalize(s['en']) for s in g['source']) for g in new if g.get('exam_type')=='LR' and g['part']==7)
 assert all(context_counts[tuple(normalize(s['en']) for s in b['source'])]==1 for a,b in changes)
 combined['lr13Part7QualityRevisions']={'manifestSha256':sha((root/'manifest.json').read_bytes()),'priorRegistrySha256':PRIOR_SHA,'groups':4,'questions':17,'exam':'LR13'}
 (site/REG).write_bytes(js(combined))
 (site/REPORT).write_text(compact({'schema':1,'groups':4,'questions':17,'exam':'LR13','preservedOldKeys':17,'audioChanges':0,'independentReviewMatches':17,'source':'Original workplace reading simulations independently revised; not ETS questions'})+'\n')
 print('PASS 17 revised Part 7 questions and 4 complete document groups; all old editions and Listening audio preserved')
 return combined
