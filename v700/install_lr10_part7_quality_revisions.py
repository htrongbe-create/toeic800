"""Append three independently reviewed reading groups (14 questions), keeping previous editions."""
from pathlib import Path
import hashlib,json,sys,re
from collections import Counter
SRC=Path(__file__).resolve().parent
PRIOR_SHA='27c64963822727c506eea30c4e09548b7c15b269e168112bbae0206933a4b1d6'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
REG='v700/revision-data.js';REPORT='v700/quality-lr10-part7-report.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def canonical(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def read(p):return json.loads(p.read_bytes())
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def install(site,src=SRC):
 site=Path(site).resolve();src=Path(src).resolve();root=src/'lr10-part7-quality-revisions'
 m=read(root/'manifest.json');qa=read(root/'qa.json');draft=read(root/'candidates.json')
 assert m['schema']==1 and m['priorRegistrySha256']==PRIOR_SHA==draft['priorRegistrySha256']
 assert sha((root/'candidates.json').read_bytes())==m['candidateSha256']==qa['candidateSha256']
 assert sha((root/'qa.json').read_bytes())==m['qaSha256']
 assert qa['review']=='independent-reviewed-14-of-14' and len(qa['answers'])==3 and sum(len(x) for x in qa['answers'].values())==14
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
 if 'lr10Part7QualityRevisions' in cur:
  prior=cur.copy();prior.pop('lr10Part7QualityRevisions');assert prior['revisions'][-1:]==m['revisions'];prior['revisions']=prior['revisions'][:-1];assert sha(js(prior))==PRIOR_SHA
 else:
  assert sha((site/REG).read_bytes())==PRIOR_SHA;prior=cur
 bank=read(site/'v86/v86-toeic.json')['lessons']
 sys.path.insert(0,str(src/'revisions'));from install_revisions import registry
 old,audio=registry(bank,prior)
 combined={**prior,'revisions':prior['revisions']+m['revisions']}
 new,new_audio=registry(bank,combined)
 assert audio==new_audio and len(audio)==216
 changes=[(a,b) for a,b in zip(old,new) if a!=b]
 assert len(changes)==3 and all(a['part']==b['part']==7 and a['exam']==b['exam']=='LR10' for a,b in changes)
 assert sum(len(g['questions']) for g in new if g.get('exam_type')=='LR')==10000 and sum(len(b['questions']) for a,b in changes)==14
 # Three specified groups only: one procedural/insertion repair and two independent reading tasks replacing chained arithmetic.
 assert {x['id'] for x,y in changes}=={'v90-lr10-p7-09','v90-lr10-p7-13','v90-lr10-p7-14'}
 for oldg,newg in changes:
  num=int(oldg['id'].rsplit('-',1)[1])
  assert len(oldg['source'])==len(newg['source'])
  for x,y in zip(oldg['source'],newg['source']):
   en,vi=x['en'],x['vi']
   if num==13:vi=vi.replace('Đăng ký sáu khóa phù hợp tháng tới nếu chỗ.','Đăng ký cả sáu nhân viên vào khóa phù hợp tháng tới nếu còn chỗ.')
   if num==14:vi=vi.replace('Phụ thêm 18/giờ.','Thêm một nhân viên hỗ trợ: 18 đô/giờ.')
   if num==9:
    en=en.replace('must now complete an online booking at least one day in advance.','should normally complete an online booking at least one day in advance.').replace('At collection, staff will check the equipment with the borrower and note its condition.','At collection, staff will check the equipment with the borrower and create a record of its condition.')
    vi=vi.replace('Mượn máy ảnh/ghi âm đặt online trước tối thiểu ngày.','Sinh viên mượn máy ảnh hoặc máy ghi âm thông thường cần đặt trực tuyến trước ít nhất một ngày.').replace('Khi nhận kiểm với người mượn và ghi tình trạng.','Khi nhận thiết bị, nhân viên sẽ cùng người mượn kiểm tra và lập hồ sơ ghi lại tình trạng thiết bị.')
   assert (en,vi)==(y['en'],y['vi'])
  for i,(x,y) in enumerate(zip(oldg['questions'],newg['questions'])):
   assert x['correct']==y['correct']
   en=x['en'];vi=x['vi'];a=[(o['en'],o['vi']) for o in x['options']];b=[(o['en'],o['vi']) for o in y['options']]
   if num==9 and i==0:
    a[0]=('Advance online booking at least one day ahead is now the usual procedure.','Đặt trước trực tuyến ít nhất một ngày nay là quy trình thông thường.')
   if num==13 and i==2:
    en='Why was the group eligible for a discount?';vi='Tại sao nhóm được hưởng ưu đãi giảm giá?'
    a=[('The company purchased lunch vouchers.','Công ty mua phiếu ăn trưa.'),('All employees work in sales.','Mọi nhân viên đều làm kinh doanh.'),('The training will take place next month.','Khóa đào tạo diễn ra tháng sau.'),('At least five employees are attending the same course.','Ít nhất năm nhân viên dự cùng một khóa.')]
   if num==14 and i==3:
    en='What are customers asked to do with the cartons before the move?';vi='Khách hàng được yêu cầu làm gì với các thùng trước khi chuyển?'
    a=[('Pack them in materials supplied by Arrow Removals.','Đóng gói bằng vật tư do Arrow Removals cung cấp.'),('Leave each carton unsealed for inspection.','Để từng thùng mở để kiểm tra.'),('Mark each carton with its destination room number.','Ghi số phòng đích lên từng thùng.'),('Separate the cartons according to their weight.','Phân loại các thùng theo trọng lượng.')]
   assert (en,vi)==(y['en'],y['vi']) and a==b
 # Validate complete exact support and option ordering independent of the old wording.
 for a,b in changes:
  assert [q['correct'] for q in a['questions']]==[q['correct'] for q in b['questions']]
  assert all(any(piece.strip() in s['en'] for s in b['source']) for q in b['questions'] for piece in q['evidence'].split('…'))
 normalize=lambda t:re.sub(r'\s+',' ',t.strip().casefold())
 # Generic literal stems can occur across independent passages; prevent recognizable duplicate source content or identical question+context.
 context_counts=Counter(tuple(normalize(s['en']) for s in g['source']) for g in new if g.get('exam_type')=='LR' and g['part']==7)
 assert all(context_counts[tuple(normalize(s['en']) for s in b['source'])]==1 for a,b in changes)
 combined['lr10Part7QualityRevisions']={'manifestSha256':sha((root/'manifest.json').read_bytes()),'priorRegistrySha256':PRIOR_SHA,'groups':3,'questions':14,'exam':'LR10'}
 (site/REG).write_bytes(js(combined))
 (site/REPORT).write_text(compact({'schema':1,'groups':3,'questions':14,'exam':'LR10','preservedOldKeys':14,'audioChanges':0,'independentReviewMatches':14,'source':'Original workplace reading simulations independently revised; not ETS questions'})+'\n')
 print('PASS 14 revised Part 7 questions and 3 complete document groups; all old editions and Listening audio preserved')
 return combined
