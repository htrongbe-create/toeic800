(async()=>{
'use strict';
const $=id=>document.getElementById(id),E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),K='ec-v600-strict-1',core=ECStrict600,player=$('audio');
let bank=[],ex=null,plan=[],checked=null,checkGeneration=0,runGeneration=0,record=null,timer=null,current=0,unlocked=-1,phase='setup',cancelClip=null,reviewWrong=false;
function read(){try{let s=JSON.parse(localStorage.getItem(K)||'{}');return s&&typeof s==='object'?s:{}}catch{return {}}}
function persist(){if(!record)return;try{const s=read();s[record.id]=record;localStorage.setItem(K,JSON.stringify(s))}catch{$('play-status').textContent='Không thể lưu cục bộ. Không đóng trang trước khi nộp.'}}
function status(s){$('status').textContent=s}
function path(f){return new URL('../v86/'+f,location.href).href}
function rows(){return ex.groups.flatMap((g,i)=>g.questions.map(q=>({g,i,q})))}
function renderPast(){const s=read()[$('exam').value];$('past').innerHTML=s?'<p><strong>Lượt gần nhất: </strong>'+E(s.result?s.result.correct+'/200 · '+(s.interrupted?'bị gián đoạn/kết thúc sớm':'đã nộp'):'bản nháp bị gián đoạn')+' · '+E(new Date(s.start).toLocaleString('vi-VN'))+'</p><button id="past-btn">Xem bài đã lưu</button>':'';if(s)$('past-btn').onclick=()=>{try{ex=ECExam86.parseExam(bank,s.id);record={...s,answers:core.validAnswers(ex,s.answers)};if(!record.submitted){record.interrupted=true;record.submitted=Date.now();record.reason='Trang đã được đóng trước khi kết thúc.';record.result=ECExam86.grade(ex,record.answers);persist()}showReview()}catch(e){status('Không mở được bài cũ: '+e.message)}}}
function change(){checkGeneration++;checked=null;$('start').disabled=true;$('check').disabled=false;status('Kiểm tra đầy đủ file MP3 trước khi bắt đầu.');renderPast()}
async function check(){
 const t=++checkGeneration;checked=null;$('start').disabled=true;$('check').disabled=true;
 try{
  const selected=$('exam').value,parsed=ECExam86.parseExam(bank,selected),p=core.audioPlan(parsed),clips=p.flatMap(g=>g.clips);
  if(clips.some(c=>!c.file))throw Error('Đề có clip thiếu đường dẫn. Hãy dùng chế độ luyện.');
  const unique=[...new Set(clips.map(c=>c.file))];let cursor=0,scanned=0,missing=[];
  status('Đang kiểm tra '+unique.length+' clip…');
  async function worker(){while(t===checkGeneration){const f=unique[cursor++];if(!f)return;try{const r=await fetch(path(f),{method:'HEAD',cache:'no-store'});const type=r.headers.get('content-type')||'',size=Number(r.headers.get('content-length'));if(!r.ok||(!/audio|octet-stream/i.test(type))||(size&&size<500))missing.push(f)}catch{missing.push(f)}scanned++;if(t===checkGeneration)$('status').textContent='Đã kiểm tra '+scanned+'/'+unique.length+' · thiếu '+missing.length}}
  await Promise.all(Array.from({length:8},worker));if(t!==checkGeneration)return;
  if(missing.length)throw Error('Thiếu hoặc không truy cập được '+missing.length+'/'+unique.length+' MP3. Tạo MP3 qua GitHub Actions rồi kiểm tra lại. Không dùng giọng thiết bị trong phòng thi.');
  checked={id:selected,ex:parsed,plan:p};$('start').disabled=false;status('Đã tìm thấy '+unique.length+' MP3. Kiểm tra khả năng giải mã khi phát; kết quả này không chứng nhận chất lượng giọng.');
 }catch(e){if(t===checkGeneration)status(e.message)}finally{if(t===checkGeneration)$('check').disabled=false}
}
function stop(){runGeneration++;if(cancelClip)cancelClip();player.pause();player.removeAttribute('src');player.load()}
function renderSheet(){
 const list=rows(),start=phase==='listening'?0:100,end=phase==='listening'?100:200;
 $('sheet').innerHTML='<div class="sheet-grid">'+list.slice(start,end).map(({q,i})=>'<button data-index="'+i+'" class="'+(record.answers[q.id]!==undefined?'done ':'')+(i===current?'active':'')+'" '+(phase==='listening'&&i>unlocked?'disabled':'')+' aria-label="Câu '+q.number+'">'+q.number+'</button>').join('')+'</div>';
 $('sheet').querySelectorAll('[data-index]').forEach(b=>b.onclick=()=>{const n=+b.dataset.index;if(phase==='listening'&&n>unlocked)return;current=n;draw()});$('answered').textContent=Object.keys(record.answers).length+'/200 đã trả lời';
}
function graphic(g){if(!g.graphic)return '';const x=g.graphic;return x.rows&&x.columns?'<div class="s-table"><strong>'+E(x.title)+'</strong><table><thead><tr>'+x.columns.map(v=>'<th>'+E(v)+'</th>').join('')+'</tr></thead><tbody>'+x.rows.map(row=>'<tr>'+row.map(v=>'<td>'+E(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p>'+E(x.en||x.title||'')+'</p>'}
function visual(g){return (g.image?'<img src="'+E(path(g.image))+'" alt="Ảnh câu hỏi Part 1">':'')+graphic(g)}
function draw(){
 if(!record||!ex||phase==='done')return;
 const g=ex.groups[current];if(!g)return;
 const hide=g.part<=2;
 $('question').innerHTML='<article class="s-group"><h2>Part '+g.part+' · Câu '+g.questions.map(q=>q.number).join(', ')+'</h2>'+visual(g)+(g.part>=5?g.source.map(s=>'<div class="s-source">'+E(s.en)+'</div>').join(''):'')+g.questions.map(q=>'<fieldset><legend><strong>'+q.number+'. '+(hide?'Chọn đáp án đã nghe':E(q.en))+'</strong></legend><div class="s-opts">'+q.options.map((o,i)=>'<label class="s-opt"><input type="radio" name="'+E(q.id)+'" data-q="'+E(q.id)+'" value="'+i+'" '+(record.answers[q.id]===i?'checked':'')+'><span><strong>'+String.fromCharCode(65+i)+'</strong>'+(!hide?' · '+E(o.en):'')+'</span></label>').join('')+'</div></fieldset>').join('')+'<div class="s-actions"><button id="prev" '+(current===(phase==='listening'?0:54)?'disabled':'')+'>Nhóm trước</button><button id="next" '+(phase==='listening'?current>=unlocked?'disabled':'':current>=ex.groups.length-1?'disabled':'')+'>Nhóm tiếp</button></div></article>';
 $('question').querySelectorAll('[data-q]').forEach(x=>x.onchange=()=>{if(core.phase(record.start,Date.now())!==phase){tick();return}record.answers[x.dataset.q]=+x.value;persist();renderSheet()});
 const first=ex.groups.findIndex(g=>g.part===5);
 $('prev').disabled=current===(phase==='listening'?0:first);
 $('prev').onclick=()=>{if(current>(phase==='listening'?0:first)){current--;draw()}};
 $('next').onclick=()=>{if(current<(phase==='listening'?unlocked:ex.groups.length-1)){current++;draw()}};
 renderSheet();
}
function showReview(){
 stop();clearInterval(timer);phase='done';$('room').hidden=true;$('setup').hidden=true;$('review').hidden=false;
 const r=record.result||ECExam86.grade(ex,record.answers);
 const rowsHtml=Object.entries(r.parts).map(([p,v])=>'<tr><th>Part '+p+'</th><td>'+v.correct+'/'+v.total+'</td><td>'+v.answered+'/'+v.total+'</td></tr>').join('');
 const wrongSelector=reviewWrong?' checked':'';
 $('review').innerHTML='<h2>Kết quả '+E(ex.id)+'</h2><p><strong>'+r.correct+'/200</strong> · Listening '+r.listening.correct+'/100 · Reading '+r.reading.correct+'/100 · Đã trả lời '+r.attempted+'/200</p>'+(record.interrupted?'<p class="s-wrong s-result">Lượt này chưa hoàn thành đúng quy trình: '+E(record.reason||'Kết thúc sớm')+'. Không dùng để đánh giá năng lực thi nghiêm túc.</p>':'<p>Lượt thi hoàn thành. Điểm thô, không quy đổi điểm TOEIC chính thức.</p>')+'<div class="s-table"><table><thead><tr><th>Part</th><th>Đúng</th><th>Đã trả lời</th></tr></thead><tbody>'+rowsHtml+'</tbody></table></div><div class="s-actions"><button id="return">Về phòng thi</button><a href="diagnostics.html">Chẩn đoán &amp; kế hoạch 7 ngày</a><label><input type="checkbox" id="onlywrong"'+wrongSelector+'> Chỉ câu sai / bỏ trống</label></div><h3>Lời giải theo nhóm câu</h3>'+ex.groups.map(g=>{
  const qs=g.questions.filter(q=>!reviewWrong||record.answers[q.id]!==q.correct);if(!qs.length)return '';
  return '<details class="s-result"><summary>Part '+g.part+' · Câu '+qs.map(q=>q.number).join(', ')+'</summary>'+visual(g)+g.source.map(s=>'<div class="s-source">'+(g.part===6?E(s.en).replace(/\[(\d+)\]\s*-------/g,(m,n)=>{const q=g.questions.find(x=>x.number===+n);return q?'<mark>'+E(q.options[q.correct].en)+'</mark>':m}):E(s.en))+'<span class="vi">'+E(s.vi)+'</span></div>').join('')+qs.map(q=>'<div class="s-explain"><h4>'+q.number+'. '+E(q.en)+'</h4><p>'+E(q.vi)+'</p><p>Đã chọn: '+(record.answers[q.id]===undefined?'Bỏ trống':String.fromCharCode(65+record.answers[q.id]))+'</p>'+q.options.map((o,i)=>'<div class="s-result '+(i===q.correct?'s-right':i===record.answers[q.id]?'s-wrong':'')+'"><strong>'+String.fromCharCode(65+i)+'. '+E(o.en)+'</strong><span class="vi">'+E(o.vi)+'</span><p>'+E(o.why||'')+'</p></div>').join('')+'<p><strong>Giải thích:</strong> '+E(q.why)+'</p>'+(q.evidence?'<div class="s-source"><strong>Dẫn chứng</strong>\n'+E(q.evidence)+'<span class="vi">'+E(q.evidenceVi)+'</span></div>':'')+'</div>').join('')+(g.vocab?.length?ECGlossary86.render(g.vocab,{speak:'auto'}):'')+'</details>';
 }).join('');
 $('return').onclick=()=>{record=null;reviewWrong=false;$('review').hidden=true;$('setup').hidden=false;change()};$('onlywrong').onchange=e=>{reviewWrong=e.target.checked;showReview()};
}
function finish(interrupted,reason){if(!record||phase==='done')return;record.submitted=Date.now();record.interrupted=!!interrupted;record.reason=reason||'';record.result=ECExam86.grade(ex,record.answers);persist();showReview()}
function tick(){
 if(!record||phase==='done')return;
 const next=core.phase(record.start,Date.now());
 $('clock').textContent=String(Math.floor(core.remaining(record.start,Date.now())/60)).padStart(2,'0')+':'+String(core.remaining(record.start,Date.now())%60).padStart(2,'0');
 if(next==='done'){finish(!record.audioCompleted,record.audioCompleted?'':'Listening chưa phát hết trước khi hết giờ.');return}
 if(next==='reading'&&phase==='listening'){
  if(!record.audioCompleted){finish(true,'Hết 45 phút nhưng chuỗi audio chưa hoàn tất. Cần kiểm tra nhịp và file.');return}
  stop();phase='reading';current=ex.groups.findIndex(g=>g.part===5);$('phase').textContent='Reading';$('play-status').textContent='Listening đã khóa. Được chuyển tự do giữa các câu Reading.';draw();
 }
}
function pause(ms,t){return new Promise(resolve=>setTimeout(()=>resolve(t===runGeneration),ms))}
function clip(c,t){return new Promise(resolve=>{
 let settled=false,timeout=null;const finish=ok=>{if(settled)return;settled=true;clearTimeout(timeout);player.removeEventListener('ended',ended);player.removeEventListener('error',err);if(cancelClip===cancel)cancelClip=null;resolve(ok)},ended=()=>finish(true),err=()=>finish(false),cancel=()=>finish(false);
 cancelClip=cancel;player.addEventListener('ended',ended,{once:true});player.addEventListener('error',err,{once:true});player.src=path(c.file);player.playbackRate=1;timeout=setTimeout(err,180000);player.play().catch(err);
})}
async function playLoop(){
 const t=++runGeneration;
 for(let i=0;i<plan.length;i++){
  if(t!==runGeneration||phase!=='listening')return;
  unlocked=i;current=i;draw();
  const g=plan[i];
  for(let j=0;j<g.clips.length;j++){
   if(t!==runGeneration||phase!=='listening')return;
   $('play-status').textContent='Part '+g.part+' · Nhóm '+(i+1)+'/'+plan.length+' · Đoạn '+(j+1)+'/'+g.clips.length+' đang phát';
   const ok=await clip(g.clips[j],t);
   if(t!==runGeneration)return;
   if(!ok){finish(true,'Không phát được clip ở nhóm '+(i+1)+'. Không thay bằng giọng thiết bị.');return}
   $('play-status').textContent='Part '+g.part+' · khoảng nghỉ trả lời';
   if(!await pause(g.clips[j].wait,t))return;
  }
 }
 record.audioCompleted=true;persist();$('play-status').textContent='Đã phát hết Listening. Anh có thể kiểm tra phiếu trả lời đến hết 45 phút.';
}
function start(){
 if(!checked||checked.id!==$('exam').value)return;
 if(read()[checked.id]&&!confirm('Bắt đầu lượt mới sẽ thay bản lưu gần nhất của đề này trong phòng thi. Bài ở kho cũ vẫn được giữ. Tiếp tục?'))return;
 ex=checked.ex;plan=checked.plan;record={id:ex.id,start:Date.now(),answers:{},audioCompleted:false};phase='listening';current=0;unlocked=0;persist();$('setup').hidden=true;$('review').hidden=true;$('room').hidden=false;$('phase').textContent='Listening';draw();tick();timer=setInterval(tick,500);playLoop();
}
$('exam').onchange=change;$('check').onclick=check;$('start').onclick=start;$('end').onclick=()=>{if(confirm('Kết thúc ngay? Lượt thi khi chưa đủ thời gian sẽ được đánh dấu kết thúc sớm.'))finish(true,'Người học chủ động kết thúc trước hạn.')};window.addEventListener('pagehide',()=>{if(record&&phase!=='done'){record.interrupted=true;record.reason='Rời phòng thi.';persist();stop()}});
try{const r=await fetch('../v86/v86-toeic.json');if(!r.ok)throw Error(r.status);bank=(await r.json()).lessons;$('exam').innerHTML=[...new Set(bank.filter(g=>g.exam_type==='LR').map(g=>g.exam))].sort((a,b)=>Number(a.slice(2))-Number(b.slice(2))).map(id=>'<option>'+E(id)+'</option>').join('');$('exam').value=new URLSearchParams(location.search).get('exam')||'LR24';if(!$('exam').value)$('exam').value='LR24';$('exam').disabled=false;change()}catch(e){status('Không tải được kho đề: '+e.message)}
})();
