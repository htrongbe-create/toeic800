/* V700 adaptive diagnostics. Read exact stored answer evidence, not score estimates. */
(function(root){
'use strict';
const PARTS={1:'Mô tả tranh',2:'Hỏi & đáp',3:'Hội thoại',4:'Bài nói',5:'Hoàn thành câu',6:'Hoàn thành đoạn',7:'Đọc hiểu'};
const KEYS={practice:'ec-v201-exam-drill-v1',strict:'ec-v600-strict-1',revisions:'ec-v600-strict-revisions-1',guided:'english-compass-v120-state-v1',review:'ec-v700-review-v1',cue:'ec-v700-sentence-progress-v1',prefs:'ec-v700-dashboard-1'};
const TARGETS=[450,550,650,750,800,850,900,950,990],MINUTES=[30,45,60,90,120];
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const numeric=x=>typeof x==='number'&&Number.isFinite(x);
const date=x=>numeric(x)&&x>0?x:0;
const validAnswer=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(k)=>{try{return obj(JSON.parse(root.localStorage.getItem(k)))}catch{return {}}};
function registry(index){
 if(index?.schema!==1||index.questions!==10000||Object.keys(obj(index.exams)).length!==50)throw Error('Kho phân tích không đúng phiên bản 50 đề.');
 const exams=new Map(),currentGroups=new Map(),currentQ=new Map(),currentSource=new Map(),allGroups=new Set();
 function resolve(exam,raw,i){
  if(!Array.isArray(raw)||raw.length!==6)throw Error('Dữ liệu nhóm không hợp lệ.');
  const [id,part,group,topic,qs,source]=raw;if(typeof id!=='string'||!Number.isInteger(part)||part<1||part>7||!Number.isInteger(group)||group<1||!Array.isArray(qs)||!qs.length||!Array.isArray(source))throw Error('Dữ liệu nhóm không hợp lệ.');
  const g={id,exam,part,group,topic:typeof topic==='string'?topic:'',source,qs:[],i};
  g.qs=qs.map(q=>{
   const [qid,correct,n,number]=q;
   if(typeof qid!=='string'||n!==(part===2?3:4)||!validAnswer(correct,n)||!Number.isInteger(number)||number<1||number>200)throw Error('Dữ liệu câu hỏi không hợp lệ.');
   return {id:qid,correct,n,number,g};
  });
  allGroups.add(id);return g;
 }
 for(const [exam,data] of Object.entries(index.exams)){
  if(!/^LR\d{2}$/.test(exam)||!Array.isArray(data.base))throw Error('Mã đề không hợp lệ.');
  const versions=new Map(),base=data.base.map((x,i)=>resolve(exam,x,i));versions.set('base',base);
  let active='base';
  for(const [revision,r] of Object.entries(obj(data.revisions))){
   if(!/^r[1-9]\d*$/.test(revision)||r.parent!==active||!Array.isArray(r.replace))throw Error('Bản đề cập nhật không hợp lệ.');
   const arr=[...versions.get(active)];
   for(const [i,x] of r.replace){if(!Number.isInteger(i)||!arr[i])throw Error('Nhóm bản cập nhật không hợp lệ.');arr[i]=resolve(exam,x,i)}
   versions.set(revision,arr);active=revision;
  }
  if(active!==data.active||[...versions.values()].some(gs=>gs.flatMap(g=>g.qs).length!==200))throw Error('Số câu trong đề không hợp lệ.');
  for(const g of versions.get(active)){if(currentGroups.has(g.id))throw Error('Nhóm đề bị trùng.');currentGroups.set(g.id,g);for(const q of g.qs){if(currentQ.has(q.id))throw Error('Câu hỏi bị trùng.');currentQ.set(q.id,q)}g.source.forEach((id,i)=>currentSource.set(id,{g,line:i+1}))}
  exams.set(exam,{active,versions});
 }
 if(currentQ.size!==10000)throw Error('Kho hiện hành không đủ 10.000 câu.');
 return {exams,currentGroups,currentQ,currentSource,allGroups};
}
function practiceEvidence(reg,data){
 const rows=[];let oldGroups=0,unscoredGroups=0;
 for(const [id,v] of Object.entries(obj(obj(data).groups))){
  const r=obj(v);if(r.done!==true)continue;
  const g=reg.currentGroups.get(id);
  if(!g){if(reg.allGroups.has(id))oldGroups++;continue}
  const answers=obj(r.answers),before=rows.length;
  for(const q of g.qs){
   if(!own(answers,q.id)||!validAnswer(answers[q.id],q.n))continue;
   rows.push({q,ok:answers[q.id]===q.correct,answered:true,when:date(r.last),source:'practice'});
  }
  if(rows.length===before)unscoredGroups++;
 }
 rows.sort((a,b)=>b.when-a.when||a.q.id.localeCompare(b.q.id));
 return {rows:rows.slice(0,200),total:rows.length,oldGroups,unscoredGroups};
}
function strictEvidence(reg,base,revisions,mode='strict'){
 const candidates=[],skipped=[];
 function add(rows,revision){
  for(const [exam,v] of Object.entries(obj(rows))){
   if(!reg.exams.has(exam))continue;
   const r=obj(v),gs=reg.exams.get(exam).versions.get(revision);
   if(!gs||r.id!==exam||(revision==='base'?r.bankRevision&&r.bankRevision!=='base':r.bankRevision!==revision))continue;
   if(!date(r.submitted)||(mode==='strict'&&(r.audioCompleted!==true||r.interrupted))||!r.answers||Array.isArray(r.answers)||typeof r.answers!=='object'){
    skipped.push({exam,revision});continue;
   }
   candidates.push({exam,revision,r,gs,when:date(r.submitted)});
  }
 }
 add(base,'base');
 for(const [rev,rows] of Object.entries(obj(revisions)))if(/^r[1-9]\d*$/.test(rev))add(rows,rev);
 candidates.sort((a,b)=>b.when-a.when||a.exam.localeCompare(b.exam));
 const found=new Set(),chosen=[];
 for(const x of candidates)if(!found.has(x.exam)){found.add(x.exam);if(chosen.length<3)chosen.push(x)}
 const rows=chosen.flatMap(({exam,revision,r,gs,when})=>gs.flatMap(g=>g.qs.map(q=>{
  const answered=own(r.answers,q.id)&&validAnswer(r.answers[q.id],q.n);
  return {q,ok:answered&&r.answers[q.id]===q.correct,answered,when,source:mode,revision};
 })));
 return {rows,totalAttempts:found.size,skipped:skipped.length,chosen};
}
function reviewEvidence(reg,review,cues){
 const rows=[];
 for(const v of Object.values(obj(review))){
  const r=obj(v);if(!r.wrong&&!r.marked)continue;
  if(r.kind==='question'){
   const q=reg.currentQ.get(r.id);if(q)rows.push({g:q.g,q,when:date(r.updated),marked:r.marked===true,wrong:r.wrong===true,kind:'question'});
  }else if(r.kind==='line'){
   const x=reg.currentSource.get(r.id);if(x)rows.push({...x,when:date(r.updated),marked:r.marked===true,wrong:r.wrong===true,kind:'line'});
  }
 }
 let cueRows=0;
 for(const v of Object.values(obj(cues))){
  const r=obj(v),x=reg.currentSource.get(r.sourceId);
  if(!x||![3,4].includes(x.g.part)||!Number.isInteger(r.cue)||r.cue<1||(!r.wrong&&!r.marked))continue;
  cueRows++;rows.push({...x,when:date(r.updated),marked:r.marked===true,wrong:r.wrong===true,kind:'cue'});
 }
 rows.sort((a,b)=>Number(b.wrong)-Number(a.wrong)||b.when-a.when);
 return {rows,wrong:rows.filter(x=>x.wrong).length,marked:rows.filter(x=>x.marked).length,cueRows};
}
function summary(rows){
 const count=(r)=>({n:r.length,correct:r.filter(x=>x.ok).length,wrong:r.filter(x=>x.answered&&!x.ok).length,omitted:r.filter(x=>!x.answered).length});
 const parts=Object.keys(PARTS).map(Number).map(part=>{
  const x=rows.filter(r=>r.q.g.part===part),s=count(x);return {...s,part,rate:s.n?s.correct/s.n:null};
 });
 const topics=new Map();
 for(const r of rows){const g=r.q.g;const t=g.topic||(g.part===5?'Hỗn hợp':'');if(!t)continue;const key=g.part+'|'+t;if(!topics.has(key))topics.set(key,{part:g.part,topic:t,rows:[]});topics.get(key).rows.push(r)}
 const topicRows=[...topics.values()].map(t=>{const s=count(t.rows);return {part:t.part,topic:t.topic,...s,rate:s.correct/s.n}}).sort((a,b)=>(b.n-b.correct)-(a.n-a.correct)||b.n-a.n||a.topic.localeCompare(b.topic,'vi'));
 const priority=parts.filter(p=>p.n>=5&&p.correct<p.n).sort((a,b)=>a.rate-b.rate||(b.n-b.correct)-(a.n-a.correct)||b.n-a.n||a.part-b.part);
 const grammar=topicRows.filter(t=>t.part===5&&t.topic!=='Hỗn hợp'&&t.n>=3&&t.correct<t.n).sort((a,b)=>a.rate-b.rate||(b.n-b.correct)-(a.n-a.correct)||b.n-a.n);
 return {...count(rows),parts,topics:topicRows,priority,grammar};
}
const query=(path,p)=>path+'?'+new URLSearchParams(p).toString();
const partLink=p=>query('../v201/v700.html',{skill:p<=4?'listening':'reading',part:p,kind:'questions'});
const grammarLink=(topic,filter='all')=>query('grammar-practice.html',{topic:topic||'all',filter});
const groupLink=(g,kind='question',line=1)=>query('../v201/v700.html',{skill:g.part<=4?'listening':'reading',exam:g.exam,part:g.part,mode:kind==='line'?'dictation':'questions',group:g.group,line});
const strictLink=(g,rev)=>query('../v600/strict.html',{exam:g.exam,reviewRevision:rev});
const guidedLink=(g,rev)=>query('../v120/v700.html',{tab:'exams',exam:g.exam,revision:rev});
const reviewLink=p=>query('../v201/v700.html',{skill:p<=4?'listening':'reading',part:p,review:1});
// Retest never uses the capped diagnostic sample to decide what is unseen.
// Match all stored answer evidence (including archived group identities)
// to stable exam/part/group slots; submitted whole exams are conservatively seen.
const slot=g=>g.exam+'|'+g.part+'|'+g.group;
function seenGroups(reg,stores={}){
 const groupIds=new Map(),questionIds=new Map(),sourceIds=new Map(),seen=new Set();
 for(const ex of reg.exams.values())for(const gs of ex.versions.values())for(const g of gs){
  const k=slot(g);groupIds.set(g.id,k);for(const q of g.qs)questionIds.set(q.id,k);for(const id of g.source)sourceIds.set(id,k);
 }
 const mark=(k)=>{if(k)seen.add(k)};
 const answers=(r)=>{for(const id of Object.keys(obj(r)))mark(questionIds.get(id))};
 for(const [id,v] of Object.entries(obj(obj(stores.practice).groups))){
  const r=obj(v);if(r.done||Object.keys(obj(r.answers)).length)mark(groupIds.get(id));
  answers(r.answers);
 }
 const whole=(data)=>{
  for(const [exam,v] of Object.entries(obj(data))){
   const r=obj(v);if(!reg.exams.has(exam))continue;
   if(r.submitted||r.done===true){for(const g of reg.exams.get(exam).versions.get('base'))mark(slot(g))}
   answers(r.answers);
  }
 };
 whole(stores.strict);for(const v of Object.values(obj(stores.revisions)))whole(v);
 const guided=obj(stores.guided);whole(guided.exams);for(const v of Object.values(obj(guided.examRevisions)))whole(v);
 for(const v of Object.values(obj(stores.review))){const r=obj(v);mark(questionIds.get(r.id)||sourceIds.get(r.id))}
 for(const v of Object.values(obj(stores.cue))){const r=obj(v);mark(sourceIds.get(r.sourceId))}
 return seen;
}
function freshGroup(reg,stores,part,grammar){
 if(!reg)return null;const done=seenGroups(reg,stores);
 return [...reg.currentGroups.values()].filter(g=>g.part===part&&(!grammar||g.topic===grammar)&&!done.has(slot(g))).sort((a,b)=>a.exam.localeCompare(b.exam)||a.group-b.group)[0]||null;
}
function makePlan(stats,prefs,reg=null,stores={}){
 const actualPriority=stats.priority[0],part=actualPriority?.part,secondary=stats.priority[1]?.part,grammar=part===5?stats.grammar[0]?.topic:undefined;
 const focusLabel=part?'Part '+part+' · '+PARTS[part]+(grammar?' / '+grammar:''):'Luyện cân bằng nghe – đọc';
 const focusUrl=part===5?grammarLink(grammar):part?partLink(part):partLink(2);
 const next=secondary||(part&&part<=4?5:3),nextUrl=next===5?grammarLink(undefined):partLink(next);
 const retest=freshGroup(reg,stores,part||2,grammar);
 const mins=MINUTES.includes(prefs.minutes)?prefs.minutes:60,target=TARGETS.includes(prefs.target)?prefs.target:750;
 // Higher targets use more timed work, never a suggested official TOEIC score.
 const main=Math.floor(mins*(target>=900?.6:.5)/5)*5,review=Math.max(5,Math.floor(mins*.25/5)*5),course=mins-main-review;
 const note=actualPriority?'Ưu tiên từ dữ liệu đã lưu: '+actualPriority.correct+'/'+actualPriority.n+' đúng ở Part '+part+'.':'Chưa có phần sai với ít nhất 5 câu. Bắt đầu cân bằng, làm thêm câu để tìm điểm yếu.';
 const task=(title,url,detail)=>({title,url,detail,main,review,course,reviewUrl:part?reviewLink(part):'index.html#vocab'});
 return {focusLabel,note,days:[
  task(actualPriority?'Luyện đúng điểm yếu':'Lấy mẫu Listening',focusUrl,actualPriority?'Làm câu mới trước, xem lời giải sau khi nộp.':'Làm 10–15 câu hỏi đáp/hội thoại, không xem đáp án trước.'),
  task('Part '+next+' · '+PARTS[next],nextUrl,'Tập trung nhận diện dấu hiệu và giải thích lựa chọn sai.'),
  task(grammar?'Ngữ pháp · '+grammar:'Ngữ pháp & từ loại Part 5',grammarLink(grammar),'Luyện 10 câu theo chủ điểm, ghi lại cấu trúc và cụm từ sai.'),
  task('Listening · nghe lại có mục tiêu',partLink(part&&part<=4?part:3),'Làm trước, nghe lại câu sai, so transcript và phát âm.'),
  task('Reading · đọc tìm căn cứ',partLink(part&&part>=6?part:7),'Tìm câu căn cứ rồi chữa, không học thuộc đáp án.'),
  task(target>=900?'Tăng tốc · bài luyện có giới hạn thời gian':'Bài luyện tổng hợp có bấm giờ',partLink(part||5),'Dùng đồng hồ ngoài bài luyện, giữ độ chính xác; nếu đủ 120 phút, thử một đề đầy đủ ở phòng thi.'),
  retest?task('Kiểm tra lại · nhóm chưa có đáp án lưu',groupLink(retest),'Mở '+retest.exam+' · Part '+retest.part+' · nhóm '+retest.group+(grammar?' · '+grammar:'')+'. Trên thiết bị này chưa ghi nhận lượt làm nhóm; không xem đáp án trước. So lại với nhóm cùng dạng, rồi quay lại trang phân tích.'):task('Ôn lại cùng dạng',focusUrl,'Chưa tìm được nhóm chưa có dữ liệu làm bài cùng dạng trên thiết bị này. Luyện lại, chữa lỗi và ghi nhận kết quả; không coi là mẫu hoàn toàn mới.'),
 ],target,mins};
}
const API={registry,practiceEvidence,strictEvidence,reviewEvidence,summary,makePlan,seenGroups,freshGroup,KEYS};
if(typeof module!=='undefined'&&module.exports){module.exports=API;return}
const $=id=>root.document.getElementById(id);
let reg=null,source='practice',sourceChosen=false,limit=12,pickedPart='all';
function prefs(){
 const p=read(KEYS.prefs);
 return {target:TARGETS.includes(p.target)?p.target:750,minutes:MINUTES.includes(p.minutes)?p.minutes:60};
}
function savePref(key,value){try{const p=read(KEYS.prefs);p[key]=value;root.localStorage.setItem(KEYS.prefs,JSON.stringify(p));return true}catch{return false}}
const selectOptions=(values,value)=>values.map(n=>'<option'+(n===value?' selected':'')+'>'+n+'</option>').join('');
const link=(url,text,cls='btn')=>'<a class="'+cls+'" href="'+E(url)+'">'+E(text)+'</a>';
function render(){
 const guided=read(KEYS.guided),pd=practiceEvidence(reg,read(KEYS.practice)),sd=strictEvidence(reg,read(KEYS.strict),read(KEYS.revisions)),gd=strictEvidence(reg,guided.exams,guided.examRevisions,'guided'),review=reviewEvidence(reg,read(KEYS.review),read(KEYS.cue));
 if(!sourceChosen&&source==='practice'&&!pd.rows.length)source=sd.rows.length?'strict':gd.rows.length?'guided':'practice';
 $('source').value=source;const s=source==='strict'?sd:source==='guided'?gd:pd,stats=summary(s.rows),pf=prefs();
 $('target').value=pf.target;$('minutes').value=pf.minutes;
 $('sourceNote').textContent=source==='strict'?'Tối đa 3 đề hoàn tất gần nhất, mỗi mã đề một lượt. Dựa trên đáp án của đúng bản đề đã lưu; lượt gián đoạn không tính.':source==='guided'?'Tối đa 3 đề luyện có hướng dẫn đã nộp gần nhất. Lượt này do anh chủ động phát audio và có thể nộp sớm; không coi là thi đủ quy trình. Tính từ đúng bản đề đã lưu.':'Tối đa 200 câu đã nộp gần nhất trong luyện từng nhóm/Part 5; mỗi câu chỉ giữ kết quả lưu gần nhất. Câu chưa làm và chỉ đánh dấu không tính.';
 $('availability').textContent='Bài luyện: '+pd.total+' câu có đáp án lưu (chọn tối đa 200) · Phòng thi: '+sd.totalAttempts+' đề đủ điều kiện (chọn tối đa 3) · Luyện đề hướng dẫn: '+gd.totalAttempts+' đề đã nộp (chọn tối đa 3).'+(sd.skipped?' '+sd.skipped+' lượt nháp, kết thúc sớm hoặc thiếu dữ liệu không tính.':'')+(pd.oldGroups?' '+pd.oldGroups+' nhóm đã làm ở bản đề cũ không tính cho bài luyện hiện hành.':'')+(pd.unscoredGroups?' '+pd.unscoredGroups+' nhóm cũ thiếu đáp án từng câu không tính.':'');
 $('evidence').innerHTML=[['Số câu có dữ liệu',stats.n],['Số câu đúng',stats.correct+(stats.n?'/'+stats.n:'')],['Câu trả lời sai',stats.wrong],['Bỏ trống',stats.omitted]].map(([x,n])=>'<div class="metric"><small>'+E(x)+'</small><strong>'+n+'</strong></div>').join('');
 $('priority').textContent=stats.priority.length?'Ưu tiên '+('Part '+stats.priority[0].part)+' · '+PARTS[stats.priority[0].part]+': '+stats.priority[0].correct+'/'+stats.priority[0].n+' đúng ('+Math.round(stats.priority[0].rate*100)+'%).':stats.n?'Chưa có Part sai đủ 5 câu để đưa ra ưu tiên đáng tin. Hãy thử thêm phần còn thiếu mẫu.':'Chưa có kết quả lưu trên thiết bị này. Làm bài trước, lộ trình sẽ điều chỉnh khi có dữ liệu.';
 $('parts').innerHTML=stats.parts.map(p=>'<div class="part"><div><b>Part '+p.part+' · '+E(PARTS[p.part])+'</b><span>'+p.correct+'/'+p.n+' đúng'+(p.n?' · '+Math.round(p.rate*100)+'%':' · chưa luyện')+'</span></div><progress value="'+p.correct+'" max="'+Math.max(1,p.n)+'" aria-label="Part '+p.part+'"></progress><div class="detailLine"><small>'+p.wrong+' sai'+(p.omitted?' · '+p.omitted+' bỏ trống':'')+(p.n>0&&p.n<5?' · ít mẫu':'')+'</small>'+link(p.part===5?grammarLink(undefined):partLink(p.part),'Luyện Part '+p.part,'textlink')+'</div></div>').join('');
 const byPart=stats.topics.filter(t=>pickedPart==='all'||t.part===+pickedPart);
 $('topics').innerHTML=byPart.length?byPart.slice(0,15).map(t=>'<article class="topic"><div><b>Part '+t.part+' · '+E(t.topic)+'</b><small>'+t.correct+'/'+t.n+' đúng · '+t.wrong+' sai'+(t.omitted?' · '+t.omitted+' bỏ trống':'')+(t.n<3?' · ít mẫu':'')+(t.topic==='Hỗn hợp'?' · chưa có nhãn ngữ pháp cụ thể':'')+'</small></div>'+link(t.part===5?grammarLink(t.topic):partLink(t.part),'Luyện dạng này','textlink')+'</article>').join(''):'<p class="muted">Chưa có mẫu theo chuyên đề đã chọn. Không tự suy đoán nguyên nhân ngữ pháp từ câu chưa được gắn nhãn.</p>';
 const errors=s.rows.filter(r=>!r.ok).sort((a,b)=>b.when-a.when||a.q.number-b.q.number),visible=errors.slice(0,limit);
 $('errors').innerHTML=visible.length?visible.map(r=>{
  const q=r.q,g=q.g,current=reg.currentQ.has(q.id),parts=['Câu '+q.number,g.exam,'Part '+g.part,'Nhóm '+g.group];
  return '<article class="topic"><div><b>'+parts.join(' · ')+'</b><small>'+E((g.topic?g.topic+' · ':'')+(r.answered?'Sai':'Bỏ trống')+(r.source!=='practice'?' · '+r.revision:''))+'</small></div><div class="links">'+(current?link(groupLink(g),'Luyện lại nhóm','textlink'):'')+(r.source==='strict'?link(strictLink(g,r.revision),'Xem bài đã nộp','textlink'):r.source==='guided'?link(guidedLink(g,r.revision),'Xem bài đã nộp','textlink'):'')+'</div></article>';
 }).join(''):'<p class="muted">Không có câu sai hoặc bỏ trống trong mẫu đang hiển thị.</p>';
 $('errorCount').textContent=errors.length+' câu sai/bỏ trống trong mẫu';$('more').hidden=errors.length<=visible.length;
 $('reviewCount').textContent=review.wrong+' mục đang sai · '+review.marked+' mục đánh dấu (có thể trùng) · '+review.cueRows+' câu tách nghe. Không dùng dấu sao hay câu chép để tính độ chính xác câu trắc nghiệm.';
 $('reviewList').innerHTML=review.rows.length?review.rows.slice(0,10).map(x=>'<article class="topic"><div><b>'+E(x.g.exam+' · Part '+x.g.part+' · Nhóm '+x.g.group+(x.q?' · Câu '+x.q.number:x.kind==='cue'?' · Nghe câu tách':' · Đoạn '+x.line))+'</b><small>'+E([x.wrong?'Cần ôn':'',x.marked?'Đã đánh dấu':''].filter(Boolean).join(' · '))+'</small></div>'+link(x.kind==='cue'?reviewLink(x.g.part):groupLink(x.g,x.kind,x.line),'Ôn lại','textlink')+'</article>').join(''):'<p class="muted">Chưa có mục cần ôn hoặc đánh dấu trong kho hiện hành.</p>';
 const plan=makePlan(stats,pf,reg,{practice:read(KEYS.practice),strict:read(KEYS.strict),revisions:read(KEYS.revisions),guided,review:read(KEYS.review),cue:read(KEYS.cue)});
 $('planTitle').textContent='Mục tiêu '+plan.target+' · '+plan.mins+' phút/ngày';
 $('planPriority').textContent=plan.note+' Đây là mục tiêu tự chọn, không phải dự đoán điểm ETS. '+(plan.target>=900?'Tăng thời gian luyện bấm giờ khi chất lượng đã ổn.':'');
 $('planDays').innerHTML=plan.days.map((d,i)=>'<article class="day"><small>NGÀY '+(i+1)+'</small><h3>'+E(d.title)+'</h3><p>'+E(d.detail)+'</p><div class="links">'+link(d.url,'Bài chính · '+d.main+' phút','primary')+link(d.reviewUrl,'Ôn lỗi · '+d.review+' phút')+link('course.html','Giáo trình · '+d.course+' phút')+'</div></article>').join('');
}
async function boot(){
 try{
  const r=await fetch('adaptive-index.json',{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);
  reg=registry(await r.json());const route=new URLSearchParams(root.location.search);
  if(['practice','guided','strict'].includes(route.get('source'))){source=route.get('source');sourceChosen=true}
  $('target').innerHTML=selectOptions(TARGETS,prefs().target);$('minutes').innerHTML=selectOptions(MINUTES,prefs().minutes);
  $('source').onchange=e=>{source=e.target.value;sourceChosen=true;limit=12;render()};
  $('topicPart').onchange=e=>{pickedPart=e.target.value;render()};
  for(const [id,key] of [['target','target'],['minutes','minutes']])$(id).onchange=e=>{const value=+e.target.value;if(!(key==='target'?TARGETS:MINUTES).includes(value))return;$('saveStatus').textContent=savePref(key,value)?'Đã lưu lựa chọn trên thiết bị.':'Không lưu được lựa chọn.';render()};
  $('more').onclick=()=>{limit+=12;render()};
  $('refresh').onclick=()=>{render();$('status').textContent='Đã đọc lại dữ liệu học đã lưu.'};
  root.addEventListener('storage',e=>{if(Object.values(KEYS).includes(e.key))render()});
  $('loading').hidden=true;$('content').hidden=false;render();
  if(root.location.hash==='#plan')$('plan').scrollIntoView();
 }catch(e){$('loading').textContent='Chưa tải được phân tích: '+e.message+'. Dữ liệu học của anh không bị thay đổi.'}
}
boot();
})(typeof globalThis!=='undefined'?globalThis:this);

