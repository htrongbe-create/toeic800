"""Build active-revision-aware UI from pinned pristine source copies."""
from pathlib import Path
import hashlib,re
def once(s,a,b):
 assert s.count(a)==1,('Unexpected anchor',a[:100],s.count(a))
 return s.replace(a,b,1)
def replace_block(s,start,end,new):
 a=s.index(start);b=s.index(end,a);return s[:a]+new+s[b:]
def strict(s):
 s=once(s,"let bank=[],ex=null","const RK='ec-v600-strict-revisions-1';let revisionView=null,bank=[],ex=null")
 s=once(s,"function persist(){if(!record)return;try{const s=read();s[record.id]=record;localStorage.setItem(K,JSON.stringify(s))}","""function readRevs(){try{return JSON.parse(localStorage.getItem(RK)||'{}')||{}}catch{return {}}}
function attempt(id,rev){return ECRevisionBank.slot(read(),readRevs(),id,rev)}
function persist(){if(!record)return;try{const rev=record.bankRevision||'base',pair=ECRevisionBank.write(read(),readRevs(),record.id,rev,record);if(rev==='base')localStorage.setItem(K,JSON.stringify(pair.legacy));else localStorage.setItem(RK,JSON.stringify(pair.revisions))}""")
 s=replace_block(s,'function renderPast()','function change()',"""function renderPast(){const id=$('exam').value,active=revisionView.current(id),versions=revisionView.versions(id).slice().reverse();$('past').innerHTML=versions.map(rev=>{const x=attempt(id,rev);if(!x)return '';return '<p><strong>'+(rev===active?'Lượt gần nhất':'Bài đã lưu · bản '+E(rev==='base'?'gốc trước cập nhật':rev))+'</strong>: '+E(x.result?x.result.correct+'/200 · '+(x.interrupted?'bị gián đoạn/kết thúc sớm':'đã nộp'):'bản nháp bị gián đoạn')+' · '+E(new Date(x.start).toLocaleString('vi-VN'))+'</p><button '+(rev===active?'id="past-btn" ':'')+'data-revision="'+E(rev)+'">Xem bài đã lưu'+(rev!==active?' (bản lưu trữ)':'')+'</button>'}).join('');
 $('past').querySelectorAll('[data-revision]').forEach(b=>b.onclick=()=>{try{const rev=b.dataset.revision,x=attempt(id,rev);ex=ECExam86.parseExam(revisionView.resolve(id,rev),id);record={...x,bankRevision:rev,answers:core.validAnswers(ex,x.answers)};if(!record.submitted){record.interrupted=true;record.submitted=Date.now();record.reason='Trang đã được đóng trước khi kết thúc.';record.result=ECExam86.grade(ex,record.answers);if(rev===active)persist()}showReview()}catch(e){status('Không mở được bài cũ: '+e.message)}})}
""")
 s=once(s,"parsed=ECExam86.parseExam(bank,selected),p=core.audioPlan(parsed)","revision=revisionView.current(selected),parsed=ECExam86.parseExam(revisionView.resolve(selected,revision),selected),p=core.audioPlan(parsed)")
 s=once(s,"checked={id:selected,ex:parsed,plan:p}","checked={id:selected,revision,ex:parsed,plan:p}")
 s=once(s,"if(read()[checked.id]&&!confirm(","if(attempt(checked.id,checked.revision)&&!confirm(")
 s=once(s,"record={id:ex.id,start:Date.now(),answers:{},audioCompleted:false}","record={id:ex.id,bankRevision:checked.revision,start:Date.now(),answers:{},audioCompleted:false}")
 s=once(s,"+'<p><strong>'", "+'<p><strong>'") if False else s
 s=once(s,"+'<div class=\"s-table\"><table>","+(record.bankRevision!==revisionView.current(ex.id)?'<p class=\"s-result\">Bản lưu trữ: câu hỏi và kết quả gốc được giữ nguyên. Lượt thi mới dùng bản hiện hành.</p>':'')+'<div class=\"s-table\"><table>")
 s=once(s,"bank=(await r.json()).lessons;", "bank=(await r.json()).lessons;revisionView=ECRevisionBank.build(bank,window.EC700Revisions);")
 s=once(s,"$('exam').disabled=false;change()}catch(e)","$('exam').disabled=false;change();const rev=new URLSearchParams(location.search).get('reviewRevision');if(rev&&revisionView.versions($('exam').value).includes(rev))$('past').querySelectorAll('[data-revision]').forEach(b=>{if(b.dataset.revision===rev)b.click()})}catch(e)")
 return s
def guided(s):
 s=once(s,"examBank=null,timer=null","examBank=null,revisionView=null,timer=null")
 s=once(s,"examBank||=(await fetchJSON('../v86/v86-toeic.json')).lessons;","examBank||=(await fetchJSON('../v86/v86-toeic.json')).lessons;revisionView||=ECRevisionBank.build(examBank,window.EC700Revisions);")
 s=once(s,'<a href="../v600/listen-exam.html">Nghe đề theo trình tự</a>','<a href="../v700/listening-library.html">Kho nghe phiên bản hiện hành</a>')
 s=once(s,"+link('../v86/index.html','Kho lời giải và nghe chép theo đề',true)","+link('../v700/index.html#listening','Kho nghe chép bản hiện hành',true)")
 s=once(s,"if(id&&ids.includes(id)){test(ECExam86.parseExam(examBank,id));return}","""if(id&&ids.includes(id)){const rev=new URL(location.href).searchParams.get('revision')||revisionView.current(id);try{test(ECExam86.parseExam(revisionView.resolve(id,rev),id),rev)}catch(e){M.innerHTML=head('Không mở được bản đề',e.message)+link(url('exams'),'Về kho đề')};return}""")
 s=once(s,"let x=state.exams[id];return tile('Đề '+id,x?.submitted?","let current=revisionView.current(id),x=guidedAttempt(id,current);return tile('Đề '+id,x?.submitted?")
 s=once(s,"x?.submitted?'Xem kết quả':x?'Làm tiếp':'Bắt đầu')}).join(''))", """x?.submitted?'Xem kết quả':x?'Làm tiếp':'Bắt đầu')+revisionView.versions(id).filter(r=>r!==current&&guidedAttempt(id,r)).map(r=>link(url('exams','&exam='+id+'&revision='+r),'Bài lưu trữ · '+r,true)).join('')}).join(''))""")
 a=s.index('function test(ex)');b=s.index('async function playGroup',a);t=s[a:b]
 t=once(t,"function test(ex){let id=ex.id,x=state.exams[id];if(!x){","""function guidedAttempt(id,rev){return ECRevisionBank.slot(state.exams,state.examRevisions,id,rev)}
function test(ex,rev){let id=ex.id,current=revisionView.current(id),archive=rev!==current,stored=guidedAttempt(id,rev),x=archive&&stored?JSON.parse(JSON.stringify(stored)):stored;const saveAttempt=()=>archive?true:save();
 if(archive&&!x){M.innerHTML=head('Không có bài lưu trữ','Bản này chỉ dùng để xem kết quả đã lưu.')+link(url('exams','&exam='+id),'Mở đề hiện hành');return}
 if(archive&&x&&!x.submitted){x.submitted=Date.now();x.result=ECExam86.grade(ex,x.answers||{})}
 if(!x){""")
 t=once(t,"state.exams[id]={start:Date.now(),answers:{},idx:0};save();test(ex)","const rec={id,bankRevision:rev,start:Date.now(),answers:{},idx:0};const p=ECRevisionBank.write(state.exams,state.examRevisions||{},id,rev,rec);state.exams=p.legacy;if(rev!=='base')state.examRevisions=p.revisions;save();test(ex,rev)")
 t=once(t,"hist.push({id,submitted:","hist.push({id,bankRevision:rev,submitted:")
 t=once(t,"M.innerHTML=head('Đề '+id+' · Part '+g.part,'Câu '+q.number+'/200')+info+","M.innerHTML=head('Đề '+id+' · Part '+g.part,'Câu '+q.number+'/200')+(archive?panel('<strong>Bản lưu trữ · '+E(rev)+'</strong> · Kết quả và đáp án gốc, không ghi đè. '+link(url('exams','&exam='+id),'Đề hiện hành',true)):'')+(revisionView.versions(id).filter(r=>r!==rev&&guidedAttempt(id,r)).map(r=>link(url('exams','&exam='+id+'&revision='+r),'Xem bài lưu · '+r,true)).join(''))+info+")
 t=once(t,"delete state.exams[id];save();test(ex)","if(archive){location.href=url('exams','&exam='+id);return}if(rev==='base')delete state.exams[id];else delete state.examRevisions[rev][id];save();test(ex,rev)")
 # Only navigation/answer/flag operations inside historical view should not overwrite original.
 t=t.replace("save();draw()","saveAttempt();draw()").replace("save();if(flagOnly","saveAttempt();if(flagOnly").replace("save();b.closest","saveAttempt();b.closest")
 t=once(t,"if(review)$('retry').onclick=()=>{if(confirm(","if(review&&archive){$('retry').textContent='Mở đề hiện hành';$('retry').onclick=()=>location.href=url('exams','&exam='+id)}else if(review)$('retry').onclick=()=>{if(confirm(")
 s=s[:a]+t+s[b:]
 s=once(s,"let exam=Object.values(state.exams).filter(x=>x.submitted&&x.result)","let exam=Object.values(state.exams).concat(Object.values(state.examRevisions||{}).flatMap(Object.values)).filter(x=>x.submitted&&x.result)")
 s=once(s,"if(!persist(P,local)||!persist(K,clean))","const rv=ECRevisionBank.build(ex,window.EC700Revisions);clean.examRevisions=JSON.parse(JSON.stringify(state.examRevisions||{}));for(const [rev,rows] of Object.entries(b.state.examRevisions||{})){if(!obj(rows))continue;for(const [id,r] of Object.entries(rows)){if(!obj(r)||!obj(r.answers)||!Number.isFinite(r.start)||r.start<=0||r.bankRevision!==rev)continue;let parsed;try{if(rev==='base')continue;parsed=ECExam86.parseExam(rv.resolve(id,rev),id)}catch{continue}let ans={},flags={};for(const g of parsed.groups)for(const q of g.questions){if(Number.isInteger(r.answers[q.id])&&r.answers[q.id]>=0&&r.answers[q.id]<q.options.length)ans[q.id]=r.answers[q.id];if(r.flagged?.[q.id]===true)flags[q.id]=true}let v={id,bankRevision:rev,start:r.start,idx:Math.max(0,Math.min(199,Number(r.idx)||0)),answers:ans,flagged:flags};if(Number.isFinite(r.submitted)&&r.submitted>0){v.submitted=r.submitted;v.result=ECExam86.grade(parsed,ans)}clean.examRevisions[rev]||={};const prior=clean.examRevisions[rev][id];if(!prior||Number(v.submitted||v.start)>=Number(prior.submitted||prior.start))clean.examRevisions[rev][id]=v}}if(!persist(P,local)||!persist(K,clean))")

 return s
def drill(s):
 s=once(s,"let bank=[],exams=[],studio=[]","let revisionView=null,archiveMode=false,bank=[],exams=[],studio=[]")
 s=once(s,"bank=data.lessons.filter(g=>g.exam_type==='LR'&&g.track==='toeic');","revisionView=ECRevisionBank.build(data.lessons,window.EC700Revisions);const rev=params.get('revision');if(rev){if(!exam||!part||!['reading','listening'].includes(skill))throw Error('Bản lưu trữ cần đề và Part');archiveMode=rev!==revisionView.current(exam);bank=revisionView.resolve(exam,rev)}else bank=revisionView.allCurrent().filter(g=>g.exam_type==='LR'&&g.track==='toeic');")
 # Archived view uses local copies and cannot mutate persisted original group/line records.
 s=once(s,"save=(k,d)=>{try{localStorage.setItem(k,JSON.stringify(d));return true}","save=(k,d)=>{try{if(archiveMode&&['ec-v201-exam-drill-v1','ec-v700-review-v1','ec-v700-sentence-progress-v1'].includes(k))return true;localStorage.setItem(k,JSON.stringify(d));return true}")
 s=once(s,"function reviewPanel(){","function reviewPanel(){if(!revisionView)return '';")
 s=once(s,"function reviewButton(kind,id){const marked=","function reviewButton(kind,id){if(archiveMode)return '<span class=\"muted\">Bản lưu trữ · dấu ôn cũ được giữ nguyên</span>';const marked=")
 s=once(s,"return '<details class=\"panel v700-review-panel\" '", """const archived=items.flatMap(x=>{if(valid.includes(x))return [];const h=revisionView.archivedIdentity(x.id);if(!h)return [];const groups=revisionView.resolve(h.exam,h.revision).filter(t=>t.part===h.part),i=groups.findIndex(t=>t.id===h.groupId),line=x.kind==='line'?groups[i].source.findIndex(y=>y.id===x.id)+1:1;return [{x,h,i,line}]}),archivedHtml=archived.length?'<h3>Câu đã lưu · bản trước cập nhật</h3><ul>'+archived.map(({x,h,i,line})=>'<li>'+a(url(skill,{exam:h.exam,part:h.part,mode:x.kind==='line'?'dictation':'questions',group:i+1,line,revision:h.revision}),h.exam+' · Part '+h.part+' · Nhóm '+(i+1)+' · Bản lưu trữ')+'</li>').join('')+'</ul>':'';return '<details class="panel v700-review-panel" '""")
 s=once(s,"+valid.length+' câu/đoạn</summary>","+ (valid.length+archived.length)+' câu/đoạn</summary>")
 s=once(s,"nút đánh dấu trong bài luyện.</p>')+'</details>'}","nút đánh dấu trong bài luyện.</p>')+archivedHtml+'</details>'}")
 # Render persistent visible archive banner without altering exact prior output.
 s=once(s,"function startDrill(){","function archiveBanner(){if(!archiveMode)return;M.insertAdjacentHTML('afterbegin','<section class=\"panel\" role=\"note\"><strong>Bản lưu trữ · '+E(params.get('revision'))+'</strong> · Xem câu và nội dung gốc, không ghi đè tiến độ. '+a(url(skill,{exam,part,mode,group:gi+1,line:li+1}),'Mở bản hiện hành')+'</section>')}\nfunction startDrill(){")
 # Both focus rendering and question rendering call renderDrill; wrapper around implementation catches each completed render.
 s=once(s,"function renderDrill(){","function renderDrill(){renderDrillInner();archiveBanner()}\nfunction renderDrillInner(){")
 return s
def grammar(s):
 return once(s,"const groups=d.lessons.filter(valid)","const groups=ECRevisionBank.build(d.lessons,window.EC700Revisions).allCurrent().filter(valid)")
def hub(s):
 s=once(s,"const completed=ids.filter(id=>obj(course.exams)[id]?.submitted||(strict[id]?.submitted&&strict[id]?.audioCompleted&&!strict[id]?.interrupted));","const revStrict=read('ec-v600-strict-revisions-1'),revs=Object.values(obj(course.examRevisions)),strictRevs=Object.values(revStrict),versions={};for(const v of (window.EC700Revisions?.revisions||[]))versions[v.exam]=v.id;const strictDone=r=>r?.submitted&&r?.audioCompleted&&!r?.interrupted;const completed=ids.filter(id=>obj(course.exams)[id]?.submitted||revs.some(r=>r[id]?.submitted)||[strict,...strictRevs].some(r=>strictDone(r[id])));const activeCompleted=ids.filter(id=>versions[id]?course.examRevisions?.[versions[id]]?.[id]?.submitted||strictDone(revStrict[versions[id]]?.[id]):obj(course.exams)[id]?.submitted||strictDone(strict[id]));")
 s=once(s,"completed,ids}};","completed,activeCompleted,ids}};")
 s=once(s,"s.completed.includes(id)?'Đã nộp':'Chưa nộp'","s.activeCompleted.includes(id)?'Đã nộp':s.completed.includes(id)?'Có bài lưu cũ':'Chưa nộp'")
 return s
def diagnostics(s):
 old="const strict=read('ec-v600-strict-1',{}),strictExams=new Set();course.exams||={};for(const [id,x] of Object.entries(strict)){if(x?.submitted&&x.audioCompleted&&!x.interrupted&&x.submitted>(course.exams[id]?.submitted||0)){course.exams[id]=x;strictExams.add(id)}}"
 new="const strict=read('ec-v600-strict-1',{}),strictExams=new Set(),revisionByExam={};course.exams||={};for(const id of Object.keys(course.exams))revisionByExam[id]='base';const candidates=[];for(const [id,x] of Object.entries(strict))candidates.push({id,x,revision:'base',strict:true});for(const [revision,rows] of Object.entries(course.examRevisions||{}))for(const [id,x] of Object.entries(rows||{}))candidates.push({id,x,revision,strict:false});for(const [revision,rows] of Object.entries(read('ec-v600-strict-revisions-1',{})))for(const [id,x] of Object.entries(rows||{}))candidates.push({id,x,revision,strict:true});for(const c of candidates){const {id,x,revision}=c;if(x?.submitted&&(!c.strict||x.audioCompleted&&!x.interrupted)&&x.submitted>(course.exams[id]?.submitted||0)&&(/^base$|^r[1-9][0-9]*$/).test(revision)){course.exams[id]=x;revisionByExam[id]=revision;if(c.strict)strictExams.add(id);else strictExams.delete(id)}}"
 s=once(s,old,new)
 s=once(s,"(strictExams.has(r.exam)?'strict.html?exam=':'../v120/index.html?tab=exams&exam=')+encodeURIComponent(r.exam)","(strictExams.has(r.exam)?'strict.html?exam='+encodeURIComponent(r.exam)+'&reviewRevision='+encodeURIComponent(revisionByExam[r.exam]||'base'):'../v120/v700.html?tab=exams&exam='+encodeURIComponent(r.exam)+'&revision='+encodeURIComponent(revisionByExam[r.exam]||'base'))")
 s=once(s,"rows=D.collect(results[0].value?.lessons||[],","const bb=results[0].value?.lessons||[],v=ECRevisionBank.build(bb,window.EC700Revisions),resolved=[];for(const id of Object.keys(course.exams)){if(!bb.some(g=>g.exam===id&&g.exam_type==='LR'))continue;try{resolved.push(...v.resolve(id,revisionByExam[id]||'base'))}catch(e){delete course.exams[id]}}rows=D.collect(resolved,")
 return s
ROUTES={'strict':('v600/strict.js','v600/strict.html',strict),'guided':('v120/v700-app.js','v120/v700.html',guided),'drill':('v201/v700-app.js','v201/v700.html',drill),'grammar':('v700/grammar-practice.js','v700/grammar-practice.html',grammar),'hub':('v700/app.js','v700/index.html',hub),'diagnostics':('v600/diagnostics.js','v600/diagnostics.html',diagnostics)}
def apply(site,pristine,source):
 data=(site/'v700/revision-data.js').read_bytes();core=(source/'revision-core.js').read_bytes()
 (site/'v700/revision-core.js').write_bytes(core)
 short=lambda data:hashlib.sha256(data).hexdigest()[:12]
 for name,(j,h,fn) in ROUTES.items():
  original=(pristine/(name+'.js')).read_text();raw=fn(original);(site/j).write_text(raw)
  html=(site/h).read_text();html=re.sub(r'<script(?: defer)? src="(?:\.\./v700/)?revision-(?:core|data)\.js\?v=[a-z0-9]+"></script>','',html)
  target=Path(j).name;pattern=r'<script( defer)? src="'+re.escape(target)+r'(?:\?v=[A-Za-z0-9-]+)?"></script>'
  def tag(m):
   attr=m[1] or '';prefix='' if h.startswith('v700/') else '../v700/'
   return f'<script{attr} src="{prefix}revision-core.js?v={short(core)}"></script><script{attr} src="{prefix}revision-data.js?v={short(data)}"></script><script{attr} src="{target}?v={short(raw.encode())}"></script>'
  html,n=re.subn(pattern,tag,html);assert n==1,(h,n);(site/h).write_text(html)
