(()=>{'use strict';
const $=x=>document.getElementById(x),pcount={1:6,2:25,3:39,4:30,5:30,6:16,7:54},minutes={1:4,2:8,3:18,4:15,5:12,6:10,7:53},labels={1:'Mô tả tranh',2:'Hỏi đáp',3:'Hội thoại',4:'Bài nói ngắn',5:'Hoàn thành câu',6:'Hoàn thành đoạn',7:'Đọc hiểu'};
const repo=new URL('../',location.href),audio=$('player');
const node=(tag,t,cls)=>{const e=document.createElement(tag);if(t)e.textContent=t;if(cls)e.className=cls;return e};
let resolver,exams=[],verified=null,verification=0,active=null,position=0,timer=null,playing=false,mediaGeneration=0,answers=new Map(),played=new Set(),badAudio=new Set(),started=false;
function selected(){return [...document.querySelectorAll('#parts input:checked')].map(b=>Number(b.value))}
function choose(parts){for(const b of document.querySelectorAll('#parts input'))b.checked=parts.includes(Number(b.value));invalidate()}
function plan(){const parts=selected(),exam=$('exam').value;if(!resolver||!parts.length||!exams.includes(exam))return null;const revision=resolver.current(exam),groups=resolver.resolve(exam,revision).filter(g=>parts.includes(g.part));const n=groups.reduce((x,g)=>x+g.questions.length,0);if(n!==parts.reduce((x,p)=>x+pcount[p],0))throw Error('Nhóm đề không đủ câu hỏi');return {exam,revision,parts,groups,n,seconds:60*parts.reduce((x,p)=>x+minutes[p],0)}}
function media(ref){if(typeof ref!=='string'||!ref||/[:?#\\]/.test(ref))throw Error('Không có đường dẫn media gốc');const u=new URL('../v86/'+ref,location.href);if(u.origin!==location.origin||!u.pathname.startsWith(repo.pathname))throw Error('Đường dẫn media không thuộc kho gốc');return u.href}
function clips(g){if(g.part>4)return [];const a=g.source.map(s=>media(s.plannedAudio));if(g.part>=3)for(const q of g.questions)if(q.plannedAudio)a.push(media(q.plannedAudio));if(!a.length)throw Error('Không có MP3 gốc');return a}
function invalidate(){verification++;verified=null;$('start').disabled=true;let p;try{p=plan()}catch(e){$('selection').textContent=e.message;$('preflight').disabled=true;return}$('selection').textContent=p?p.exam+' · '+p.n+' câu · '+p.seconds/60+' phút · '+p.parts.map(x=>'Part '+x).join(', '):'Chọn ít nhất một Part.';$('preflight').disabled=!p;$('setup-status').textContent=p?'Kiểm tra dữ liệu và MP3 trước khi bắt đầu.':''}
for(const p of Object.keys(labels)){const l=node('label'),b=node('input');b.type='checkbox';b.value=p;b.addEventListener('change',invalidate);l.append(b,node('span','Part '+p+' · '+labels[p]));$('parts').append(l)}
$('listen-only').onclick=()=>choose([1,2,3,4]);$('read-only').onclick=()=>choose([5,6,7]);$('all-parts').onclick=()=>choose([1,2,3,4,5,6,7]);$('clear').onclick=()=>choose([]);$('exam').onchange=invalidate;
$('preflight').onclick=async()=>{let p;try{p=plan();if(!p)return}catch(e){$('setup-status').textContent=e.message;return}const token=++verification;$('preflight').disabled=true;$('start').disabled=true;$('setup-status').textContent='Đang kiểm tra các file gốc…';
 try{const urls=[...new Set(p.groups.flatMap(g=>[...clips(g),...(g.image?[media(g.image)]:[])]))];let done=0,cursor=0;const workers=Array.from({length:Math.min(6,urls.length)},async()=>{for(;;){const i=cursor++;if(i>=urls.length||token!==verification)return;const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),15000);try{const r=await fetch(urls[i],{method:'HEAD',signal:ctl.signal});if(!r.ok)throw Error('Một file gốc không tải được ('+r.status+')');done++;if(token===verification)$('setup-status').textContent='Đã kiểm tra '+done+'/'+urls.length+' file…'}finally{clearTimeout(t)}}});await Promise.all(workers);
 if(token!==verification)return;verified=p;$('start').disabled=false;$('setup-status').textContent='Sẵn sàng: '+p.n+' câu, '+urls.length+' file MP3/ảnh. Không dùng giọng thay thế.';
 }catch(e){if(token===verification)$('setup-status').textContent='Chưa thể bắt đầu: '+e.message}finally{if(token===verification)$('preflight').disabled=false}};
function stopMedia(){mediaGeneration++;playing=false;audio.pause();audio.removeAttribute('src');audio.load();audio.onended=null;audio.onerror=null}
function updateClock(){if(!active||!started)return;const sec=Math.max(0,Math.ceil((active.deadline-Date.now())/1000));$('clock').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');if(!sec)finish(true)}
function options(g,q,number){const el=node('div','','question');el.dataset.questionId=q.id;
 const showText=g.part!==1&&g.part!==2;el.append(node('h3',number+'. '+(showText?q.en:'Chọn đáp án nghe được')));
 q.options.forEach((o,i)=>{const l=node('label'),r=node('input');r.type='radio';r.name='q-'+q.id;r.value=String(i);r.checked=answers.get(q.id)===i;r.addEventListener('change',()=>{answers.set(q.id,i);updateCount();updateNav()});l.append(r,node('span',String.fromCharCode(65+i)+'. '+(showText?o.en:'')));el.append(l)});return el}
function updateCount(){$('count').textContent=answers.size+'/'+active.n+' câu đã chọn'}
function updateNav(){const buttons=active.groups.map((g,i)=>{const b=node('button',String(i+1)+(g.questions.every(q=>answers.has(q.id))?' ✓':''));b.type='button';b.disabled=playing;b.setAttribute('aria-current',i===position?'true':'false');b.onclick=()=>go(i);return b});$('nav').replaceChildren(...buttons)}
function graphic(g){const ch=g.graphic;if(!ch||!Array.isArray(ch.columns)||!Array.isArray(ch.rows))return null;const wrap=node('div','','graphic-wrap'),table=node('table');if(ch.title)table.append(node('caption',String(ch.title)));const head=node('thead'),tr=node('tr');for(const col of ch.columns){const th=node('th',String(col));th.scope='col';tr.append(th)}head.append(tr);table.append(head);const body=node('tbody');for(const row of ch.rows){if(!Array.isArray(row))continue;const tr=node('tr');for(const cell of row)tr.append(node('td',String(cell??'')));body.append(tr)}table.append(body);wrap.append(table);return wrap}
function render(){const g=active.groups[position],number=active.groups.slice(0,position).reduce((n,x)=>n+x.questions.length,0),host=$('group');host.replaceChildren(node('h2','Part '+g.part+' · '+labels[g.part]+' · Nhóm '+(position+1)+'/'+active.groups.length));host.dataset.groupId=g.id;
 if(g.image){const im=node('img');im.src=media(g.image);im.alt='Hình ảnh của đề';host.append(im)}
 const chart=graphic(g);if(chart)host.append(chart);
 if(g.part>=6)for(const d of g.source)host.append(node('div',d.en,'passage'));
 g.questions.forEach((q,i)=>host.append(options(g,q,number+i+1)));
 $('previous').disabled=position===0||playing;$('next').disabled=position===active.groups.length-1||playing;
 $('play').hidden=g.part>4;$('play').disabled=played.has(g.id)||playing;
 $('runstatus').textContent=g.part>4?'Đọc và chọn đáp án. Chỉ hiện lời giải sau khi nộp.':badAudio.has(g.id)?'Một clip gặp lỗi; bài luyện không thể phản ánh đúng khả năng nghe.':played.has(g.id)?'Đã phát nhóm này. Không phát lại trong lượt bấm giờ.':'Bấm phát nhóm nghe một lần. Đồng hồ vẫn chạy.';
 updateCount();updateNav()}
function go(i){if(!started||playing||i<0||i>=active.groups.length)return;position=i;render()}
$('previous').onclick=()=>go(position-1);$('next').onclick=()=>go(position+1);
$('play').onclick=()=>{
 if(!active||!started||playing)return;const g=active.groups[position];if(g.part>4||played.has(g.id))return;
 let urls;try{urls=clips(g)}catch(e){$('runstatus').textContent=e.message;return}
 playing=true;const gen=++mediaGeneration;let at=0,heard=false;render();
 function fail(){if(gen!==mediaGeneration)return;playing=false;if(heard){played.add(g.id);badAudio.add(g.id)}render();$('runstatus').textContent=heard?'Có clip bị gián đoạn; không tính đây là bài nghe đủ điều kiện.':'Chưa phát được clip đầu. Anh có thể bấm phát lại.'}
 function next(){if(gen!==mediaGeneration||!started)return;if(at>=urls.length){playing=false;played.add(g.id);render();return}
 const index=at++;audio.src=urls[index];$('runstatus').textContent='Đang phát MP3 '+at+'/'+urls.length+' · không hiện transcript';audio.onended=next;audio.onerror=fail;
 audio.play().then(()=>{if(gen===mediaGeneration)heard=true}).catch(fail)}
 next()
};
$('start').onclick=()=>{if(!verified||started)return;active={...verified,deadline:Date.now()+verified.seconds*1000};answers=new Map();played=new Set();badAudio=new Set();position=0;started=true;$('run').querySelector('details').open=false;$('setup').hidden=true;$('result').hidden=true;$('run').hidden=false;render();updateClock();timer=setInterval(updateClock,250)};
let reviewAudio=null,reviewOwner=null;
function stopReviewAudio(){if(reviewAudio){reviewAudio.pause();reviewAudio.removeAttribute('src');reviewAudio.load()}reviewAudio=null;reviewOwner=null}
function clean(s){return String(s||'').normalize('NFKC').replace(/\s+/g,' ').trim()}
function recommend(g,body){
 const rows=(Array.isArray(g.vocab)?g.vocab:[]).map(v=>({term:clean(v.en||v.term),vi:clean(v.vi),pos:clean(v.pos),en:clean(v.example),exampleVi:clean(v.exampleVi),collocations:clean(v.collocations)})).filter(v=>v.term&&v.vi);
 if(!rows.length)return;
 const block=node('section','','review-vocab');block.append(node('h4','Từ vựng nên học theo bài'));
 const status=node('p');status.setAttribute('role','status');
 const key='ec-v700-dict-words-v1',norm=v=>clean(v).toLowerCase();
 const save=items=>{
  let bag;try{bag=JSON.parse(localStorage.getItem(key)||'{}');if(!bag||typeof bag!=='object'||Array.isArray(bag))throw Error('bag')}catch{status.textContent='Giỏ từ không đọc được; không ghi đè.';return}
  let n=0,existing=0;for(const v of items){const k=norm(v.term);if(Object.entries(bag).some(([id,x])=>norm(id)===k||norm(x?.term)===k)){existing++;continue}
   const {collocations,...row}=v;bag[k]={...row,exam:active.exam,part:g.part,lineId:'goi-y-luyen-bam-gio'};n++;
  }
  try{if(n)localStorage.setItem(key,JSON.stringify(bag));status.textContent=(n?'Đã thêm '+n+' từ. ':'')+(existing?existing+' từ đã có; giữ nguyên dữ liệu cũ.':'')}catch{status.textContent='Chưa lưu được; không ghi đè.'}
 };
 const all=node('button','Thêm tất cả vào giỏ ('+rows.length+')');all.type='button';all.onclick=()=>save(rows);block.append(all);
 const go=node('a',' Ôn giỏ từ');go.href='vocab-study.html?scope=basket';block.append(go,status);
 for(const v of rows){const row=node('article','','review-vocab-row');row.append(node('b',v.term),node('p',[v.pos,v.vi].filter(Boolean).join(' · ')));
 if(v.en)row.append(node('p',v.en,'note'));if(v.exampleVi)row.append(node('p',v.exampleVi,'note'));if(v.collocations)row.append(node('p',v.collocations,'note'));
 const b=node('button','＋ Giỏ từ');b.type='button';b.dataset.timedBasketTerm=norm(v.term);b.onclick=()=>save([v]);row.append(b);block.append(row)}
 body.append(block)
}
function reviewSource(g){
 const d=node('details','','review-source');d.append(node('summary',g.part<5?'Nghe lại và xem lời thoại gốc':g.part===5?'Xem từ vựng nên học':'Xem bài đọc gốc và từ vựng'));
 d.addEventListener('toggle',()=>{
  if(!d.open){if(reviewOwner===d)stopReviewAudio();return}
  if(d.dataset.loaded)return;d.dataset.loaded='1';const content=node('div','','review-source-body');
  if(g.image){const im=node('img');im.src=media(g.image);im.alt='Hình ảnh gốc của đề';content.append(im)}
  const chart=graphic(g);if(chart)content.append(chart);
  if(g.part<5){
   const a=node('audio');a.controls=true;a.preload='none';const actions=node('div','','actions'),urls=clips(g);
   urls.forEach((url,i)=>{const b=node('button','🔊 Nghe clip '+(i+1));b.type='button';b.dataset.reviewClip=String(i);b.onclick=()=>{stopReviewAudio();reviewOwner=d;reviewAudio=a;a.src=url;a.play().catch(()=>{a.setAttribute('aria-label','Không phát được MP3 gốc; dùng nút phát để thử lại')})};actions.append(b)});
   content.append(actions,a);
  }
  for(const source of g.source){const p=node('div','','passage');const en=node('p',source.en||'');en.lang='en';p.append(en);if(source.vi){const vi=node('p',source.vi,'review-translation');vi.lang='vi';p.append(vi)}content.append(p)}
  recommend(g,content);d.append(content)
 });return d
}
function review(wrongOnly){stopReviewAudio();const rows=[];let n=0;for(const g of active.groups){const group=node('section','','review-group');group.dataset.reviewGroup=g.id;const items=[];for(const raw of g.questions){n++;const q=window.EC700Quality?.view(raw)||raw,chosen=answers.get(q.id);if(wrongOnly&&chosen===q.correct)continue;const d=node('article','','review-question');d.append(node('h3',n+'. '+q.en),node('p',chosen===q.correct?'Đúng':'Sai/chưa làm',chosen===q.correct?'good':'bad'));if(q.vi)d.append(node('p',q.vi));
 q.options.forEach((o,i)=>{const mark=(i===q.correct?'✓ Đúng · ':'')+(i===chosen?'Anh chọn · ':'');const line=node('p',mark+String.fromCharCode(65+i)+'. '+o.en+(o.vi?' — '+o.vi:''),i===q.correct?'good':'');d.append(line);if(o.why)d.append(node('p',o.why,'note'))});
 if(q.why)d.append(node('p',q.why));if(q.evidence)d.append(node('p','Dẫn chứng: '+q.evidence));if(q.evidenceVi)d.append(node('p',q.evidenceVi));
 const a=node('a',g.part<5?'Mở đúng nhóm để luyện nghe, chép và tra từ':'Mở đúng nhóm để luyện lại và tra từ');const same=resolver.resolve(active.exam,active.revision).filter(z=>z.part===g.part);a.href='../v201/v700.html?'+new URLSearchParams({skill:g.part<=4?'listening':'reading',exam:active.exam,part:g.part,mode:'questions',group:same.findIndex(z=>z.id===g.id)+1});d.append(a);items.push(d)}if(items.length){group.append(node('h3','Part '+g.part+' · '+(g.title||labels[g.part])),reviewSource(g),...items);rows.push(group)}}
 $('review').replaceChildren(...rows);if(!rows.length)$('review').append(node('p','Không có câu sai trong lượt này.'))}
function finish(timeout=false){if(!started||!active)return;if(!timeout&&!confirm('Nộp bài ngay và mở lời giải?'))return;started=false;clearInterval(timer);stopMedia();$('run').hidden=true;$('result').hidden=false;
 const correct=active.groups.reduce((n,g)=>n+g.questions.filter(q=>answers.get(q.id)===q.correct).length,0),listening=active.groups.filter(g=>g.part<5),unplayed=listening.filter(g=>!played.has(g.id)).length;
 $('summary').textContent=(timeout?'Hết giờ · ':'')+active.exam+' · '+correct+'/'+active.n+' câu đúng · '+answers.size+' đã trả lời.'+(unplayed||badAudio.size?' Có '+unplayed+' nhóm nghe chưa phát xong và '+badAudio.size+' nhóm lỗi; kết quả nghe chỉ tham khảo.':'');
 review(false);$('result').scrollIntoView({block:'start'})}
$('submit').onclick=()=>finish();$('wrong').onclick=()=>review(true);$('show-all').onclick=()=>review(false);$('restart').onclick=()=>{stopReviewAudio();active=null;verified=null;$('result').hidden=true;$('setup').hidden=false;invalidate()};
window.addEventListener('beforeunload',e=>{if(started){e.preventDefault();e.returnValue=''}});
(async()=>{try{const r=await fetch('../v86/v86-toeic.json');if(!r.ok)throw Error('Không tải được đề');const bank=await r.json();resolver=window.ECRevisionBank.build(bank.lessons,window.EC700Revisions);exams=[...new Set(bank.lessons.filter(g=>g.exam_type==='LR').map(g=>g.exam))].sort();if(exams.length!==50)throw Error('Kho đề chưa đủ 50');for(const e of exams)$('exam').append(new Option(e,e));const asked=new URLSearchParams(location.search).get('exam');if(exams.includes(asked))$('exam').value=asked;const mode=new URLSearchParams(location.search).get('mode');choose(mode==='listening'?[1,2,3,4]:mode==='reading'?[5,6,7]:[1,2,3,4,5,6,7])}
catch(e){$('setup-status').textContent='Không mở được dữ liệu đề: '+e.message;$('preflight').disabled=true;$('start').disabled=true}})();
})();