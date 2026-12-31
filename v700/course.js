(()=>{'use strict';
 const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const read=k=>{try{const x=JSON.parse(localStorage.getItem(k));return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch{return {}}};
 const key='ec-v700-course-steps-1';
 let plans=[],day=1,week=1;
 const legacyKey='english-compass-v120-state-v1';
 const old=()=>read(legacyKey).course||{};
 const confirmDay=(d,checked)=>{try{const raw=localStorage.getItem(legacyKey);let state=raw?JSON.parse(raw):{course:{},studio:{},vocab:{},exams:{}};if(!state||typeof state!=='object'||Array.isArray(state)||state.course&& (typeof state.course!=='object'||Array.isArray(state.course)))return false;state.course={...(state.course||{}),[d]:checked};localStorage.setItem(legacyKey,JSON.stringify(state));return true}catch{return false}};
 const done=(d)=>!!old()[d];
 const progress=()=>plans.filter(p=>done(p.day)).length;
 const next=()=>plans.find(p=>!done(p.day))?.day||120;
 const setStep=(d,step,check)=>{try{let state=read(key),record=state[d];if(!record||typeof record!=='object'||Array.isArray(record))record={};state[d]={...record,[step]:check};localStorage.setItem(key,JSON.stringify(state));return true}catch{return false}};
 const saved=(d,step)=>read(key)[d]?.[step]===true;
 const link=(url,title)=>'<a href="'+esc(url)+'">'+esc(title)+' →</a>';
 const sPart={1:'Nhìn tranh, phân biệt hành động và vị trí.',2:'Nghe từ để hỏi và phản hồi phù hợp.',3:'Đọc trước câu hỏi, nghe người nói và mục đích.',4:'Nghe ý chính, số liệu và thông tin thực tế.'};
 const rPart={5:'Xác định từ loại, cấu trúc rồi chọn đáp án phù hợp.',6:'Đọc ngữ cảnh trước/sau chỗ trống, chú ý liên kết ý.',7:'Đọc câu hỏi, tìm dẫn chứng trong đoạn văn, hiểu diễn đạt tương đương.'};
 function steps(p){
   const d=p.day;
   let a=[['theory','1. Học lý thuyết','Đọc bài kiến thức gốc theo đúng lịch của buổi '+d+'. Ghi lại một quy tắc hoặc mẫu câu.',link('../legacy-v27.html?learn=course&day='+d,'Bài kiến thức gốc')+' '+link('./grammar-practice.html','Luyện ngữ pháp Part 5')]];
   if(p.L>=1&&p.L<=4)a.push(['listening','2. Luyện nghe · Part '+p.L,sPart[p.L],link('../v201/v700.html?skill=listening&part='+p.L+'&kind=questions','Luyện câu hỏi')+' '+link('../v201/v700.html?skill=listening&part='+p.L+'&kind=dictation','Nghe chép')]);
   if(p.R>=5&&p.R<=7)a.push(['reading','3. Luyện đọc · Part '+p.R,rPart[p.R],link('../v201/v700.html?skill=reading&part='+p.R+'&kind=questions','Luyện bài đọc')]);
   const sw=p.activity==='writing'?'Viết':'Nói';
   a.push(['output','Thực hành '+sw,'Tự làm trước khi xem mẫu, dùng hướng dẫn để đối chiếu và sửa một lỗi.',link(p.activity==='writing'?'./index.html#writing':'./index.html#speaking','Mở '+sw)]);
   a.push(['vocab','Ôn từ và lỗi sai','Ôn từ đến hạn, dùng từ trong câu mới; ghi lại lỗi cần luyện ở buổi sau.',link('./vocab-study.html?scope=due','Thẻ ôn SRS')+' '+link('../v201/v700.html?skill=listening&kind=dictation','Sửa lỗi nghe chép')]);
   if(p.special)a.push(['test','Ôn tập hoặc thi mô phỏng','Mở kho đề cũ, chọn đề hoặc Part đã học. Chỉ nộp sau khi làm xong.',link('./index.html#exam','Kho đề thi thử')]);
   return a;
 }
 function choose(d,focus=false){if(!plans.some(p=>p.day===d))return;day=d;week=plans.find(p=>p.day===d).week;render();if(focus)$('session-title')?.focus({preventScroll:true})}
 function render(){if(!plans.length)return;const p=plans.find(x=>x.day===day)||plans[0];const rows=plans.filter(x=>x.week===week),a=steps(p);
  $('course-total').textContent=progress()+'/120';$('course-progress').value=progress();
  $('course-week').innerHTML=Array.from({length:20},(_,i)=>{const w=i+1;return '<option value="'+w+'" '+(w===week?'selected':'')+'>Tuần '+w+' · '+plans.filter(x=>x.week===w&&done(x.day)).length+'/6</option>'}).join('');
  $('course-days').innerHTML=rows.map(x=>'<li><button type="button" data-day="'+x.day+'" aria-current="'+(x.day===day?'true':'false')+'"><span>Buổi '+x.day+'</span><small>'+(done(x.day)?'✓ Đã học':'Chưa xác nhận')+'</small></button></li>').join('');
  const count=a.filter(x=>saved(day,x[0])).length;
  $('session').innerHTML='<p class="eyebrow">TUẦN '+week+' · BUỔI '+day+'</p><h2 id="session-title" tabindex="-1">'+esc(p.theme)+'</h2><span class="status-pill" id="step-count" aria-live="polite">'+count+'/'+a.length+' bước tự đánh dấu</span><p class="subtext">Học theo thứ tự hoặc mở riêng từng bước. Việc mở bài không tự tính là hoàn thành.</p><ul class="steps">'+a.map(([id,title,desc,links])=>'<li class="step"><input type="checkbox" id="step-'+id+'" data-step="'+id+'" '+(saved(day,id)?'checked':'')+'><div><label for="step-'+id+'"><span>'+esc(title)+'</span></label><p>'+esc(desc)+'</p>'+links+'</div></li>').join('')+'</ul><div id="step-error" role="status" class="subtext"></div><div class="course-actions"><div><button type="button" id="confirm-day" class="confirm-day" '+(!done(day)&&count!==a.length?'disabled':'')+'>'+(done(day)?'✓ Đã xác nhận · Bỏ xác nhận':'Xác nhận hoàn thành buổi '+day)+'</button><p id="confirm-note" class="subtext">'+(done(day)?'Tiến độ đã ghi vào giáo trình gốc.':'Đánh dấu đủ các bước trước khi xác nhận buổi.')+'</p><a href="../v120/v700.html?tab=course&amp;week='+week+'">Mở tiến độ giáo trình gốc →</a></div><div><button type="button" id="prev-day" '+(day===1?'disabled':'')+'>← Buổi trước</button> <button type="button" id="next-day" '+(day===120?'disabled':'')+'>Buổi sau →</button></div></div>';
  $('course-days').querySelectorAll('button[data-day]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.day),true)); $('course-week').onchange=e=>choose(plans.find(x=>x.week===Number(e.target.value)).day);
  $('course-resume').onclick=()=>choose(next(),true);$('prev-day').onclick=()=>choose(day-1,true);$('next-day').onclick=()=>choose(day+1,true);
  $('session').querySelectorAll('[data-step]').forEach(x=>x.onchange=()=>{if(!setStep(day,x.dataset.step,x.checked)){$('step-error').textContent='Không lưu được trên thiết bị.';x.checked=saved(day,x.dataset.step);return}$('step-error').textContent='Đã lưu bước tự học.';const n=a.filter(z=>saved(day,z[0])).length;$('step-count').textContent=n+'/'+a.length+' bước tự đánh dấu';$('confirm-day').disabled=!done(day)&&n!==a.length;$('confirm-note').textContent=done(day)?'Tiến độ đã ghi vào giáo trình gốc.':n===a.length?'Đã đủ bước, anh có thể xác nhận buổi.':'Đánh dấu đủ các bước trước khi xác nhận buổi.'});
  $('confirm-day').onclick=()=>{const wasDone=done(day);if(!wasDone&&!a.every(z=>saved(day,z[0])))return;if(!confirmDay(day,!wasDone)){$('step-error').textContent='Không lưu được tiến độ; dữ liệu gốc không bị thay đổi.';return}render();$('step-error').textContent=wasDone?'Đã bỏ xác nhận buổi.':'Đã xác nhận hoàn thành buổi '+day+'. Tiến độ trang chủ và giáo trình gốc đã đồng bộ.'};
 }
 const valid=p=>Number.isInteger(p?.day)&&p.day>=1&&p.day<=120&&p.week===Math.ceil(p.day/6)&&typeof p.theme==='string';
 fetch('../v80-course.json').then(r=>{if(!r.ok)throw Error('Không tải được giáo trình');return r.json()}).then(d=>{const found=d.plans;if(!Array.isArray(found)||found.length!==120||!found.every(valid)||new Set(found.map(p=>p.day)).size!==120)throw Error('Giáo trình không đầy đủ');plans=[...found].sort((a,b)=>a.day-b.day);const asked=Number(new URLSearchParams(location.search).get('day'));day=plans.some(p=>p.day===asked)?asked:next();week=plans.find(p=>p.day===day).week;$('course-load').hidden=true;$('course-content').hidden=false;render()}).catch(()=>{$('course-load').className='course-load-error';$('course-load').innerHTML='Không mở được kế hoạch học. '+link('../v120/v700.html?tab=course','Mở giáo trình gốc')});
 window.addEventListener('pageshow',()=>{if(plans.length)render()});window.addEventListener('storage',()=>{if(plans.length)render()});
})();
