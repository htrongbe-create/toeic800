(async function(){'use strict';
const D=window.EC550Diagnosis,$=id=>document.getElementById(id),E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))||f}catch{return f}},K='ec-v550-diagnosis-1',versions=[240,260,280,300,320,340,360,400,450,500,550,600];
const course=read('english-compass-v120-state-v1',{}),study=read('ec-v240-study-1',{});let prefs=read(K,{});if(!prefs||typeof prefs!=='object'||Array.isArray(prefs))prefs={};prefs.weeks||={};if(!Array.isArray(prefs.feedback))prefs.feedback=[];
const strict=read('ec-v600-strict-1',{}),strictExams=new Set();course.exams||={};for(const [id,x] of Object.entries(strict)){if(x?.submitted&&x.audioCompleted&&!x.interrupted&&x.submitted>(course.exams[id]?.submitted||0)){course.exams[id]=x;strictExams.add(id)}}
const start=new Date();start.setHours(0,0,0,0);start.setDate(start.getDate()-(start.getDay()+6)%7);const key=[start.getFullYear(),String(start.getMonth()+1).padStart(2,'0'),String(start.getDate()).padStart(2,'0')].join('-');
const week=prefs.weeks[key]||={minutes:60,part:null,done:{}};week.done||={};$('minutes').value=[30,45,60,90,120].includes(+week.minutes)?week.minutes:60;
function save(){try{localStorage.setItem(K,JSON.stringify(prefs));return true}catch{return false}}
let rows=[],limit=25,a=null,failed=0;
const get=async url=>{let r=await fetch(url);if(!r.ok)throw Error(url);return r.json()};
function pct(n){return n.total?Math.round(n.rate*100)+'%':'—'}
function bar(n,showPart=false){return '<div class="bar"><b>'+E(showPart?'P'+n.part+' · '+n.label:n.label)+'</b><progress max="'+Math.max(1,n.total)+'" value="'+n.correct+'" aria-label="'+E(n.label)+'"></progress><small>'+n.correct+'/'+n.total+' · '+pct(n)+(n.total&&n.total<5?' · ít mẫu':'')+'</small></div>'}
function filtered(){return $('source').value==='all'?rows:rows.filter(r=>r.source===$('source').value)}
function errors(){let wrong=filtered().filter(r=>!r.ok);$('errors').innerHTML=wrong.length?wrong.slice(0,limit).map(r=>'<div class="error"><strong>'+E((r.part?'Part '+r.part:'Luyện riêng')+' · '+(r.title||r.type))+'</strong><p>'+E(r.stem)+'</p><small>'+E(r.answered?'Sai':'Bỏ trống')+' · '+E(r.id)+'</small><p><a href="'+E(r.source==='exam'?(strictExams.has(r.exam)?'strict.html?exam=':'../v120/index.html?tab=exams&exam=')+encodeURIComponent(r.exam):'../v240/index.html?tab='+r.kind+'&id='+encodeURIComponent(r.group))+'">Mở '+(r.source==='exam'?'đề đã làm':'bài luyện')+'</a> · <button data-report="'+E(r.id)+'">Góp ý câu này</button></p></div>').join(''):'<p>Không có câu sai hoặc bỏ trống trong nguồn đã chọn.</p>';$('more').hidden=wrong.length<=limit;$('errors').querySelectorAll('[data-report]').forEach(b=>b.onclick=()=>{$('qid').value=b.dataset.report;$('note').focus()})}
function plan(){
 let mins=+$('minutes').value;if(![30,45,60,90,120].includes(mins))mins=60;let part=week.part||a?.priority?.part||5;week.part=part;week.minutes=mins;
 let courseWeek=Math.ceil((Array.from({length:120},(_,i)=>i+1).find(i=>!course.course?.[i])||120)/6);
 const days=D.makePlan(part,mins,courseWeek),done=days.filter(d=>week.done[d.day]).length;
 $('plan-summary').textContent=key+' · '+done+'/7 ngày đã tự đánh dấu · Part '+part+(a?.priority?' (chọn theo dữ liệu khi bắt đầu tuần)':' (mặc định khi chưa đủ dữ liệu)')+'. Mỗi ngày gồm bài chính, ôn lỗi và giáo trình.';
 $('plan').innerHTML=days.map(d=>'<div class="day '+(week.done[d.day]?'done':'')+'"><label><input type="checkbox" data-day="'+d.day+'" '+(week.done[d.day]?'checked':'')+'> Ngày '+d.day+' — '+E(d.title)+'</label><p>'+E(d.detail)+'</p><a href="'+E(d.url)+'">Bài chính · '+d.minutes+' phút</a><a href="../v600/coach.html">Ôn lỗi · '+d.review+' phút</a><a href="'+E(d.courseUrl)+'">Giáo trình · '+d.course+' phút</a></div>').join('');
 $('plan').querySelectorAll('[data-day]').forEach(b=>b.onchange=()=>{week.done[b.dataset.day]=b.checked;$('save').textContent=save()?'Đã lưu tiến độ tuần này.':'Không lưu được. Hãy kiểm tra bộ nhớ trình duyệt.';plan()});
}
function render(){
 let chosen=filtered();a=D.aggregate(rows,$('source').value);let correct=chosen.filter(r=>r.ok).length,omitted=chosen.filter(r=>!r.answered).length;
 $('stats').innerHTML='<div class="metric"><div><b>'+chosen.length+'</b> câu có dữ liệu</div><div><b>'+correct+'</b> câu đúng</div><div><b>'+omitted+'</b> câu bỏ trống</div></div><p class="priority">'+(a.priority?'Ưu tiên '+E(a.priority.label)+' · '+pct(a.priority)+' đúng trên '+a.priority.total+' câu.':'Chưa có Part đủ 5 câu để ưu tiên. Làm thêm câu luyện hoặc nộp đề thử.')+(failed?' · '+failed+' kho không tải được.':'')+'</p>';
 $('parts').innerHTML=a.parts.filter(p=>p.part||p.total).map(p=>bar(p)).join('');$('types').innerHTML=a.types.length?a.types.map(t=>bar(t,true)).join(''):'<p>Chưa có dữ liệu để phân loại.</p>';errors();plan();
}
function feedback(){
 $('feedback').innerHTML=prefs.feedback.length?prefs.feedback.slice().reverse().map(f=>'<div class="feedback"><b>'+E(f.qid)+'</b> · '+E(f.reason)+'<p>'+E(f.note)+'</p><small>'+E(f.date)+'</small><br><button type="button" class="remove" data-delete="'+E(f.id)+'">Xóa góp ý</button></div>').join(''):'<p>Chưa ghi góp ý.</p>';
 $('feedback').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{prefs.feedback=prefs.feedback.filter(f=>f.id!==b.dataset.delete);$('feedback-status').textContent=save()?'Đã xóa.':'Không lưu được.';feedback()});
}
$('report').onsubmit=e=>{e.preventDefault();let qid=$('qid').value.trim(),note=$('note').value.trim();if(!qid||!note)return;prefs.feedback.push({id:Date.now()+'-'+Math.random().toString(36).slice(2,8),qid,reason:$('reason').value,note,date:new Date().toISOString()});$('feedback-status').textContent=save()?'Đã lưu góp ý trên thiết bị (chưa gửi).':'Không lưu được vào bộ nhớ; tải JSON để giữ góp ý.';$('note').value='';feedback()};
$('export').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({version:600,reports:prefs.feedback},null,2)],{type:'application/json'})),b=document.createElement('a');b.href=u;b.download='english-compass-v600-feedback.json';document.body.appendChild(b);b.click();b.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)};
feedback();$('source').onchange=()=>{limit=25;render()};$('minutes').onchange=()=>{plan();$('save').textContent=save()?'Đã lưu thời lượng.':'Không lưu được.'};$('more').onclick=()=>{limit+=25;errors()};
let results=await Promise.allSettled([get('../v86/v86-toeic.json'),...versions.map(v=>get('../v'+v+'/content.json'))]);failed=results.filter(r=>r.status==='rejected').length;rows=D.collect(results[0].value?.lessons||[],results.slice(1).flatMap((r,i)=>r.status==='fulfilled'?[{version:versions[i],data:r.value}]:[]),course,study);render();
})().catch(e=>{document.getElementById('stats').textContent='Không đọc được dữ liệu học tập: '+e.message});
