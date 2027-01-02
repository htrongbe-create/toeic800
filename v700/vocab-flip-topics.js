/* Local thematic TOEIC vocabulary study. No new storage key. */
(function(root){
'use strict';
const D=typeof module!=='undefined'&&module.exports?require('./vocab-drills.js'):root.EC700VocabDrills;
const COUNT=3420,PAGE=20,BASKET='ec-v700-dict-words-v1';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim();
const searchFold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const basketKey=t=>String(t||'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[–‑]/g,'-').replace(/\s+/g,' ').trim();
const meaningEqual=(a,b)=>searchFold(a)===searchFold(b);
function registry(data){
 if(data?.schema!==1||data.count!==COUNT||!Array.isArray(data.rows)||data.rows.length!==COUNT||!Array.isArray(data.families)||data.families.length!==14)throw Error('Bộ từ trọng tâm chưa đúng phiên bản.');
 const topics=new Map(),families=new Map(),keys=new Set(),norms=new Set();
 for(const f of data.families){
  if(!f?.id||families.has(f.id)||!Array.isArray(f.topics))throw Error('Nhóm chủ đề bị trùng.');
  families.set(f.id,f);for(const t of f.topics){if(!t?.id||topics.has(t.id))throw Error('Chủ đề nhỏ bị trùng.');topics.set(t.id,{...t,family:f.id})}
 }
 for(const r of data.rows){
  if(typeof r.key!=='string'||typeof r.term!=='string'||!norm(r.term)||keys.has(r.key)||norms.has(norm(r.term))||!String(r.vi||'').trim()||!String(r.pos||'').trim()||!topics.has(r.topic))throw Error('Một mục từ không hợp lệ hoặc bị trùng.');
  for(const k of ['audioUS','audioUK'])if(r[k]&&!/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_.-]+)+\.mp3$/.test(r[k])||String(r[k]||'').split('/').includes('..'))throw Error('Đường dẫn phát âm không hợp lệ.');
  keys.add(r.key);norms.add(norm(r.term));
 }
 return {data,rows:data.rows,topics,families,byKey:new Map(data.rows.map(r=>[r.key,r]))};
}
function statusFor(r,cards,basket,now=Date.now()){
 const id=norm(r.term),card=obj(cards)[id],inBasket=basket instanceof Set?basket.has(id):Object.entries(obj(basket)).some(([k,v])=>k===basketKey(r.term)||norm(v?.term)===id);
 return {saved:!!card,same:!!card&&meaningEqual(card.vi||card.meaning,r.vi),due:!!card&&meaningEqual(card.vi||card.meaning,r.vi)&&typeof card.due==='number'&&card.due<=now,basket:inBasket,card};
}
function filter(reg,f,cards={},basket={},now=Date.now()){
 const detail=f.detail||'all',q=searchFold(f.search),letter=String(f.letter||'all').toLowerCase(),family=f.family||'all',topic=f.topic||'all',scope=f.scope||'all';
 const basketIds=scope==='basket'?new Set(Object.entries(obj(basket)).map(([k,v])=>norm(v?.term||k))):new Set();
 const list=reg.rows.filter(r=>{
  if(family!=='all'&&reg.topics.get(r.topic).family!==family)return false;
  if(topic!=='all'&&r.topic!==topic)return false;
  if(letter!=='all'&&!r.term.toLowerCase().startsWith(letter))return false;
  if(q&&!searchFold(r.term+' '+r.vi).includes(q))return false;
  if(detail==='bilingual'&&!(r.example&&r.exampleVi)||detail==='family'&&!r.family.length||detail==='ipa'&&!(r.ipa||r.ipaUS)||detail==='audio'&&!(r.audioUS||r.audioUK))return false;
  if(scope==='all')return true;
  const s=statusFor(r,cards,basketIds,now);
  return scope==='new'?!s.saved:scope==='saved'?s.saved:scope==='due'?s.due:scope==='basket'?s.basket:true;
 });
 return [...list].sort(f.order==='frequent'?(a,b)=>b.frequency-a.frequency||a.term.localeCompare(b.term,'en'):(a,b)=>a.term.localeCompare(b.term,'en'));
}
function shuffled(a,rand=Math.random){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function roundPool(rows,mode){return rows.filter(r=>D.eligible(r,mode))}
function typedKey(s){return String(s||'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim()}
function gradeTyped(r,value){return !!typedKey(value)&&typedKey(value)===typedKey(r.term)}
function makeRound(rows,n,dir,rand=Math.random,mode='flash'){const selected=D.modes.some(([v])=>v===mode)?mode:'flash';return {items:shuffled(roundPool(rows,selected),rand).slice(0,[10,20,30].includes(n)?n:20),direction:selected==='type'||selected==='listen'?'vi':dir==='vi'?'vi':'en',mode:selected,index:0,revealed:false,correct:0,total:0,wrong:[],rated:new Set(),marks:new Map(),options:null,choice:null}}
function scoreRound(round,ok){
 if(!round||!round.revealed||round.index>=round.items.length)return false;
 if(round.mode==='flash'||round.mode==='phrase'){
  if(!round.marks)round.marks=new Map();round.marks.set(round.items[round.index].key,!!ok);round.correct=[...round.marks.values()].filter(Boolean).length;round.total=round.marks.size;round.wrong=round.items.filter(r=>round.marks.get(r.key)===false);
 }else{if(ok)round.correct++;else round.wrong.push(round.items[round.index]);round.total++;}
 round.index++;round.revealed=false;round.options=null;round.choice=null;return true;
}
function quizOptions(r,candidates,rand=Math.random){
 // Explicit known meaning, distractors from other headwords with different
 // meanings and no shared substantial Vietnamese tokens; use matching POS
 // first, then distinct meanings. Never synthesize an answer.
 const clean=t=>searchFold(t).replace(/[^a-z0-9 ]/g,' ').replace(/ +/g,' ').trim();
 const stop=new Set(['su','viec','cai','nguoi','cua','co','duoc','va','mot','trong','cho','de','den','ve','lam','theo','khong']);
 const tokens=t=>new Set(clean(t).split(' ').filter(x=>x.length>2&&!stop.has(x)));
 const base=tokens(r.vi),family=new Set((r.family||[]).map(x=>norm(x[0]))),p=String(r.pos).toLowerCase().replace(/\./g,'').split(/[ /]/)[0];
 const list=shuffled(candidates,rand).sort((a,b)=>Number(String(b.pos).toLowerCase().replace(/\./g,'').split(/[ /]/)[0]===p)-Number(String(a.pos).toLowerCase().replace(/\./g,'').split(/[ /]/)[0]===p));
 const chosen=[r.vi],seen=new Set([clean(r.vi)]);
 for(const x of list){if(x.key===r.key||norm(x.term)===norm(r.term)||family.has(norm(x.term)))continue;
  const v=clean(x.vi),xt=tokens(x.vi);if(!v||seen.has(v)||[...xt].some(t=>base.has(t))||chosen.some(t=>clean(t).includes(v)||v.includes(clean(t))))continue;
  chosen.push(x.vi);seen.add(v);if(chosen.length===4)break;
 }
 return chosen.length===4?shuffled(chosen,rand):[];
}
function cardRow(r){return {term:r.term,vi:r.vi,pos:r.pos,ipa:r.ipa||r.ipaUS||'',en:r.example||'',exampleVi:r.exampleVi||'',family:r.family||[],coll:r.coll||[]}}
function basketRow(r){return {...cardRow(r),ipaUS:r.ipaUS||'',audioUS:r.audioUS?'../'+r.audioUS:'',audioUK:r.audioUK?'../'+r.audioUK:'',exam:'Từ theo chủ đề',part:0,lineId:'vocab-topic'}}
function addBasket(old,r){
 if(!old||typeof old!=='object'||Array.isArray(old))return null;
 if(statusFor(r,{},old).basket)return null;
 const id=basketKey(r.term);if(!id||['constructor','prototype','__proto__'].includes(id))return null;
 return {...old,[id]:basketRow(r)};
}
const API={registry,filter,statusFor,makeRound,scoreRound,quizOptions,cardRow,basketRow,addBasket,norm,gradeTyped,roundPool};
if(typeof module!=='undefined'&&module.exports){module.exports=API;return}
const $=id=>root.document.getElementById(id),C=root.EC27;
const read=(k,f)=>{try{return JSON.parse(root.localStorage.getItem(k))??f}catch{return f}};
const cards=()=>obj(C?.S?.cards),basket=()=>obj(read(BASKET,{}));
// EC27 holds one in-memory snapshot of its whole store. Read the latest
// persisted state immediately before mutations, never merge a stale snapshot.
function latestSrs(){
 try{
  const raw=root.localStorage.getItem(C.KEY),stored=raw===null?{}:JSON.parse(raw);
  if(!stored||typeof stored!=='object'||Array.isArray(stored))return false;
  const next={version:27,settings:{name:'Trọng',minutes:60,target:'balanced',accent:'en-US',rate:0.9},cards:{},events:[],plans:{},tech:{},favorites:[],imported:{},gameMistakes:[],...stored};
  for(const k of ['cards','plans','tech','imported','settings'])if(!next[k]||typeof next[k]!=='object'||Array.isArray(next[k]))return false;
  for(const k of ['events','favorites','gameMistakes'])if(!Array.isArray(next[k]))return false;
  next.settings={name:'Trọng',minutes:60,target:'balanced',accent:'en-US',rate:0.9,...next.settings};
  const state=C.S;for(const k of Object.keys(state))if(!own(next,k))delete state[k];
  for(const [k,v] of Object.entries(next))Object.defineProperty(state,k,{value:v,enumerable:true,writable:true,configurable:true});
  return true;
 }catch{return false}
}
const option=(v,t)=>'<option value="'+E(v)+'">'+E(t)+'</option>';
let reg=null,pool=[],page=0,round=null,noticeTimer=null,activeAudio=null,speakGeneration=0;
function notice(t){const el=$('notice');clearTimeout(noticeTimer);el.hidden=false;el.textContent=t;noticeTimer=setTimeout(()=>{el.hidden=true},5200)}
let speechTimer=null;
function clearSpeechTimer(){if(speechTimer!==null)clearTimeout(speechTimer);speechTimer=null}
function stopSpeech(){speakGeneration++;clearSpeechTimer();if(activeAudio){activeAudio.pause();activeAudio=null}root.speechSynthesis?.cancel()}
function speak(r,accent,example=false,deviceOnly=false){
 stopSpeech();clearTimeout(noticeTimer);$('notice').hidden=true;const gen=speakGeneration,word=example?r.example:r.term,path=example||deviceOnly?'':(accent==='en-US'?r.audioUS:r.audioUK);
 if(!word){notice('Mục này chưa có ví dụ trong kho.');return}
 const isCurrent=()=>gen===speakGeneration;
 const failMp3=()=>{if(!isCurrent())return;stopSpeech();notice('MP3 trong kho không phát được. Anh có thể thử nút giọng thiết bị nếu thiết bị hỗ trợ.')};
 if(path){
  if(typeof root.Audio!=='function'){failMp3();return}
  try{
   const url=new URL('../'+path,root.location.href);if(url.origin!==root.location.origin)throw Error('bad url');
   const a=new root.Audio(url.href);activeAudio=a;let started=false;
   a.onplaying=()=>{if(!isCurrent()||started)return;started=true;clearSpeechTimer();notice('Đang phát MP3 '+(accent==='en-US'?'US':'UK')+' trong kho.')};
   a.onerror=failMp3;a.onended=()=>{if(isCurrent()){clearSpeechTimer();activeAudio=null}};
   speechTimer=setTimeout(()=>{if(isCurrent()&&!started)failMp3()},10000);
   Promise.resolve(a.play()).catch(failMp3);return;
  }catch{failMp3();return}
 }
 // Device speech is a separate attempt, not a recording. Do not report success
 // until the browser actually emits a start event; installed voices vary.
 const unavailable='Thiết bị chưa có giọng tiếng Anh khả dụng. Anh vẫn có thể xem IPA và ví dụ, hoặc bật giọng đọc tiếng Anh trong cài đặt thiết bị.';
 if(!root.speechSynthesis||!root.SpeechSynthesisUtterance){notice(unavailable);return}
 try{
  const voices=root.speechSynthesis.getVoices().filter(v=>/^en(?:[-_]|$)/i.test(v.lang||''));
  const voice=voices.find(v=>String(v.lang).toLowerCase()===accent.toLowerCase())||voices[0];
  if(!voice){notice(unavailable);return}
  const u=new root.SpeechSynthesisUtterance(word);u.lang=voice.lang;u.rate=.92;u.voice=voice;
  let started=false;
  const fail=()=>{if(!isCurrent())return;stopSpeech();notice('Thiết bị không phát được giọng đọc tiếng Anh. Anh vẫn có thể học IPA/ví dụ hoặc thử lại trên thiết bị khác.')};
  u.onstart=()=>{if(!isCurrent()||started)return;started=true;clearSpeechTimer();notice('Đang đọc bằng giọng thiết bị ('+voice.lang+'). Không phải MP3 trong kho.')};
  u.onerror=fail;u.onend=()=>{if(isCurrent()){clearSpeechTimer();if(!started)fail()}};
  speechTimer=setTimeout(()=>{if(isCurrent()&&!started)fail()},7000);
  root.speechSynthesis.speak(u);
 }catch{if(isCurrent()){stopSpeech();notice('Thiết bị không phát được giọng đọc tiếng Anh. Anh có thể thử lại hoặc xem IPA và ví dụ.')}}
}
function soundButton(r,accent,deviceOnly=false){
 const isUS=accent==='en-US',label=isUS?'US':'UK',action=isUS?'us':'uk',hasMP3=!!(isUS?r.audioUS:r.audioUK);
 return '<button type="button" data-action="'+(deviceOnly?'device-':'')+action+'" data-key="'+E(r.key)+'">'+(hasMP3&&!deviceOnly?'🔊 MP3 '+label:'Thử giọng thiết bị '+label)+'</button>';
}
function saveSrs(r){
 if(!C){notice('Chưa mở được SRS gốc. Hãy thử tải lại.');return}
 if(!latestSrs()){notice('Không đọc được SRS mới nhất; chưa thay đổi dữ liệu.');return}
 const s=statusFor(r,cards(),basket());if(s.saved){notice(s.same?'Từ đã có trong SRS.':'SRS đã có nghĩa khác của từ này; không ghi đè.');return}
 const v=cardRow(r),exact={ipa:v.ipa,pos:v.pos,en:v.en,exampleVi:v.exampleVi,coll:v.coll,syn:[],ant:[],family:v.family};
 const ok=C.addCard(v,'V700 · Từ theo chủ đề',exact);notice(ok&&C.storageOK?'Đã lưu '+r.term+' vào SRS.':'Không lưu được; lịch ôn cũ không bị ghi đè.');
 refresh(false);
}
function saveBasket(r){
 try{const raw=root.localStorage.getItem(BASKET),old=raw===null?{}:JSON.parse(raw),next=addBasket(old,r);if(!next){notice('Từ đã có trong giỏ hoặc dữ liệu giỏ không hợp lệ. Không ghi đè.');return}
 root.localStorage.setItem(BASKET,JSON.stringify(next));notice('Đã lưu '+r.term+' vào giỏ từ.');refresh(false);
 }catch{notice('Không lưu được vào giỏ từ.')}
}
function rate(r,rating){
 if(!latestSrs()){notice('Không đọc được SRS mới nhất; chưa thay đổi dữ liệu.');return}
 const s=statusFor(r,cards(),basket());if(!s.saved||!s.same){notice('Chỉ đổi lịch khi thẻ SRS có đúng nghĩa đang học.');return}
 if(round?.rated?.has(r.key)){notice('Đã cập nhật lịch ôn cho thẻ này trong lượt hiện tại.');return}
 const v=C?.review(norm(r.term),rating);if(v&&C.storageOK&&round?.rated)round.rated.add(r.key);notice(v&&C.storageOK?'Đã ghi nhận. Lần ôn tiếp: '+new Date(v.due).toLocaleString('vi-VN'):'Không ghi nhận được lịch ôn.');
 refresh(false); if(v&&C.storageOK&&round?.revealed) { const btns=$('practice').querySelectorAll('[data-rating]');btns.forEach(b=>b.disabled=true); }
}
function filters(){return {family:$('family').value,topic:$('topic').value,scope:$('scope').value,search:$('search').value,detail:$('detailFilter').value,letter:$('letter').value,order:$('order').value}}
function setFamily(id){
 const f=reg.families.get(id);$('family').value=f?id:'all';
 $('topic').innerHTML=option('all','Tất cả chủ đề nhỏ')+(f?f.topics:[...reg.topics.values()]).map(t=>option(t.id,t.label)).join('');$('topic').value='all';
}
function topicLabel(r){return reg.topics.get(r.topic)?.label||'Từ chung'}
function tag(t){return '<span class="tag">'+E(t)+'</span>'}
const longExample=r=>String(r.example||'').length>500||String(r.exampleVi||'').length>500;
function detail(r){
 const exampleBody=r.example?'<div class="source-passage"><p lang="en" data-vocab-tap>'+E(r.example)+'</p><p class="muted">'+E(r.exampleVi||'Nguồn chưa có bản dịch cho ví dụ này.')+'</p><button type="button" data-action="example" data-key="'+E(r.key)+'">Thử đọc ví dụ · giọng thiết bị</button></div>':'';
 const exampleText=r.example?(longExample(r)?'<details class="long-example"><summary>Mở toàn bộ đoạn nguồn Anh–Việt</summary>'+exampleBody+'</details>':'<h3>Ví dụ từ kho học liệu</h3>'+exampleBody):'<p class="muted">Nguồn chưa có ví dụ cho nghĩa này.</p>';
 const list=items=>'<ul>'+items.map(x=>'<li><b>'+E(x[0])+'</b>'+(x[1]?' · '+E(x[1]):'')+'</li>').join('')+'</ul>';
 return '<div class="details"><p><b>Từ loại:</b> '+E(r.pos)+'</p><p><b>IPA:</b> '+E([r.ipa,r.ipaUS&&r.ipaUS!==r.ipa?'US '+r.ipaUS:''].filter(Boolean).join(' · ')||'Chưa có IPA trong kho')+'</p>'+
 exampleText+
 (r.coll.length?'<h3>Cụm từ</h3>'+list(r.coll):'')+(r.family.length?'<h3>Họ từ</h3>'+list(r.family):'<p class="muted">Kho chưa có họ từ cho mục này.</p>')+
 '<p class="muted">'+(r.basis==='context'?'Chủ đề gợi ý theo ngữ cảnh trong học liệu.':r.basis==='general'?'Từ phổ dụng, dùng ở nhiều ngữ cảnh.':'Chọn theo nghĩa hoặc chủ đề phù hợp.')+' '+(r.frequency?'Gặp trong '+r.frequency+' đề LR của English Compass, không phải tần suất ETS.':'')+'</p>'+(r.refs?.length?'<h3>Nguồn học liệu</h3><ul>'+r.refs.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul>':'')+'</div>';
}
function actions(r,showRating=false,showLearn=false){
 const st=statusFor(r,cards(),basket()),button=(action,label,disabled=false)=>'<button type="button" data-action="'+action+'" data-key="'+E(r.key)+'" '+(disabled?'disabled':'')+'>'+E(label)+'</button>';
 let html='<div class="actions">'+(showLearn?button('learn','Học thẻ này'):'')+soundButton(r,'en-US')+soundButton(r,'en-GB')+(r.audioUS?soundButton(r,'en-US',true):'')+(r.audioUK?soundButton(r,'en-GB',true):'')+button('save-srs',st.saved?(st.same?'✓ Đã lưu SRS':'SRS: nghĩa khác'):'+ Lưu SRS',st.saved)+button('save-basket',st.basket?'✓ Giỏ từ':'+ Giỏ từ',st.basket)+'</div>';
 if(showRating){if(st.same){html+='<p class="muted" style="margin-top:8px">Cập nhật lịch ôn hiện có</p><div class="rating">'+[['again','Quên'],['hard','Khó'],['good','Nhớ'],['easy','Rất dễ']].map(([id,t])=>'<button type="button" data-rating="'+id+'" data-key="'+E(r.key)+'" '+(round?.rated?.has(r.key)?'disabled':'')+'>'+t+'</button>').join('')+'</div>'}else if(st.saved)html+='<p class="muted">SRS đã lưu nghĩa khác của từ này. Không thay đổi lịch ôn của nghĩa cũ.</p>'}
 return html;
}
function renderList(){
 const pages=Math.max(1,Math.ceil(pool.length/PAGE));page=Math.max(0,Math.min(page,pages-1));const rows=pool.slice(page*PAGE,page*PAGE+PAGE);
 $('pageLabel').textContent=pool.length?'Mục '+(page*PAGE+1)+'–'+(page*PAGE+rows.length)+' / '+pool.length+' · Trang '+(page+1)+'/'+pages:'Không có mục phù hợp.';
 $('list').innerHTML=rows.length?rows.map(r=>'<article class="word"><div class="wordtop"><div><div class="term">'+E(r.term)+'</div><small>'+E(r.pos)+(r.ipa?' · '+E(r.ipa):'')+'</small></div><div><div class="meaning">'+E(r.vi)+'</div>'+tag(topicLabel(r))+(r.basis==='context'?tag('Ngữ cảnh'):'')+'</div></div><details><summary>Ví dụ, cụm từ &amp; họ từ</summary>'+detail(r)+'</details>'+actions(r,false,true)+'</article>').join(''):'<p class="muted">Đổi chủ đề, bỏ chữ cái hoặc từ khóa để tìm thêm.</p>';
 $('prev').disabled=page===0;$('next').disabled=page+1>=pages;
}
function activeRound(){return !!round&&round.index<round.items.length}
function updateRoundControls(){
 $('start').disabled=activeRound()||!roundPool(pool,$('mode').value).length;
 const emptyAudio=!round&&!roundPool(pool,$('mode').value).length;
 $('roundStatus').hidden=!round&&!emptyAudio;
 $('roundStatus').textContent=emptyAudio?'Bộ lọc chưa có mục đủ dữ liệu cho chế độ này. Chọn nhóm khác hoặc Lật thẻ.':activeRound()?'Lượt hiện tại giữ nguyên bộ từ và tiến độ. Bộ lọc & chế độ mới áp dụng cho lượt tiếp theo. Kết thúc lượt để bắt đầu lại.':round?'Kết quả và mục chưa nhớ vẫn được giữ đến khi chọn lượt mới, luyện lại hoặc đóng kết quả.':'';
}
function finishRound(){D.stopRecord();stopSpeech();round=null;refresh(false)}
function renderPractice(){
 D.stopRecord();const host=$('practice');$('listSection').hidden=activeRound();updateRoundControls();
 if(!round){host.innerHTML='<p class="muted">Chọn bộ lọc phù hợp rồi bắt đầu lượt luyện.</p>';return}
 if(round.index>=round.items.length){
  host.innerHTML='<div class="cardface"><h3>Đã hoàn thành lượt luyện</h3><strong>'+round.correct+'/'+round.total+(['flash','phrase','pronounce','compose'].includes(round.mode)?' tự nhớ đúng':' câu đúng')+'</strong><p>'+round.wrong.length+' mục cần ôn lại trong lượt này. '+(round.items.length-round.total)+' mục chưa tự đánh giá.</p><div class="actions"><button type="button" id="retry-wrong" '+(!round.wrong.length?'disabled':'')+'>Luyện lại mục chưa nhớ</button><button type="button" id="new-round">Lượt mới</button><button type="button" id="cancel-round">Đóng kết quả</button><a class="btn" href="vocab-study.html?scope=due">Ôn SRS đến hạn</a></div></div>';
  $('new-round').onclick=start;$('new-round').disabled=!pool.length;$('cancel-round').onclick=finishRound;$('retry-wrong').onclick=()=>{const items=shuffled(round.wrong);round={items,direction:round.direction,mode:round.mode,index:0,revealed:false,correct:0,total:0,wrong:[],rated:new Set(),marks:new Map(),options:null,choice:null};renderPractice()};return;
 }
 const r=round.items[round.index];
 if(round.mode==='type'||round.mode==='listen'){renderTyped(r);return}
 if(['phrase-type','sentence','compose','pronounce'].includes(round.mode)){renderExtra(r);return}
 if(round.mode==='quiz'){
  if(round.options===null)round.options=quizOptions(r,[...pool,...reg.rows]);
  if(round.options.length) {renderQuiz(r);return}
 }
 const task=D.task(r,round.mode),front=round.direction==='en'?task.front:task.back,back=round.direction==='en'?task.back:task.front;
 const score='Thẻ '+(round.index+1)+'/'+round.items.length+' · '+round.correct+'/'+round.total+' tự nhớ đúng';
 host.innerHTML='<div class="score">'+score+'</div><progress value="'+round.index+'" max="'+round.items.length+'" aria-label="Tiến độ lượt thẻ"></progress>'+D.arrows(D.flip(front,back,round.revealed,{meta:topicLabel(r)+' · '+r.pos,revealLabel:'Hiện đáp án'}),'card-prev','card-next',round.index===0,round.index===round.items.length-1,(round.index+1)+' / '+round.items.length)+
 (round.revealed?'<div class="actions" style="margin-top:6px"><button id="wrong" type="button">Chưa nhớ</button><button id="right" class="primary" type="button">Nhớ đúng →</button></div>'+actions(r,true)+'<details class="ec-vocab-extra"><summary>Ví dụ, cụm từ & họ từ</summary>'+detail(r)+'</details>':round.direction==='en'?'<div class="actions">'+soundButton(r,'en-US')+(r.audioUS?soundButton(r,'en-US',true):'')+'</div>':'')+
 '<p><button id="cancel-round" type="button">Kết thúc lượt</button></p>';
 function go(n){stopSpeech();D.stopRecord();round.index=Math.max(0,Math.min(round.items.length-1,n));round.revealed=false;round.choice=null;round.options=null;renderPractice();D.focusCard()}
 $('reveal').onclick=()=>{round.revealed=!round.revealed;renderPractice();D.focusCard()};
 $('reveal').onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(round.index+(e.key==='ArrowRight'?1:-1))}};
 $('card-prev').onclick=()=>go(round.index-1);$('card-next').onclick=()=>go(round.index+1);
 if($('wrong')){$('wrong').onclick=()=>{stopSpeech();scoreRound(round,false);renderPractice();D.focusCard()};$('right').onclick=()=>{stopSpeech();scoreRound(round,true);renderPractice();D.focusCard()}}
 $('cancel-round').onclick=finishRound;
}

function renderExtra(r){
 const host=$('practice'),mode=round.mode,t=D.task(r,mode),done=round.choice!==null,pron=mode==='pronounce',compose=mode==='compose';
 const correct=done&&!compose&&D.grade(t.answer,round.choice);
 const title={'phrase-type':'Gõ cụm từ',sentence:'Điền từ trong câu',compose:'Đặt câu',pronounce:'Luyện phát âm'}[mode];
 const prompt=pron||compose?'<strong>'+E(r.term)+'</strong><p>'+E(r.vi)+'</p>':'<p>'+E(t.prompt)+'</p>';
 const form='<form id="extra-form" class="ec-drill-input"><label>'+(compose?'Viết một câu bằng từ đang học':'Gõ đáp án tiếng Anh')+(compose?'<textarea id="extra-input" maxlength="500"></textarea>':'<input type="text" id="extra-input" autocomplete="off" spellcheck="false">')+'</label><div class="ec-drill-actions"><button type="submit" class="primary">'+(compose?'Đối chiếu ví dụ':'Kiểm tra')+'</button><button type="button" id="extra-skip">Xem mẫu</button></div></form>';
 const feedback=compose?'<div class="quiz-feedback"><b>Câu anh viết:</b><p>'+E(round.choice||'(chưa viết)')+'</p><b>Ví dụ gốc để tham khảo:</b><p>'+E(D.example(r))+'</p><p>Không chấm tự động bản dịch hay câu tự viết; anh tự đối chiếu.</p></div>':'<div class="quiz-feedback '+(correct?'':'wrong')+'"><b>'+(correct?'Chính xác!':'Chưa khớp đáp án mẫu')+'</b><p>'+E(t.answer)+'</p></div>';
 host.innerHTML='<div class="score">'+title+' · '+(round.index+1)+'/'+round.items.length+' · '+round.correct+'/'+round.total+(pron||compose?' tự đánh giá':' đúng')+'</div><progress value="'+round.index+'" max="'+round.items.length+'"></progress><div class="cardface">'+tag(topicLabel(r))+prompt+(pron?'':done?feedback:form)+'</div>'+
 (pron?soundButton(r,'en-US')+soundButton(r,'en-GB')+D.recordUI():'')+
 (pron||compose&&done?'<div class="actions"><button id="extra-wrong" type="button">Cần luyện lại</button><button id="extra-right" class="primary" type="button">Tự đánh giá: tốt →</button></div>':done?'<button id="extra-next" class="primary" type="button">Câu tiếp theo →</button>':'')+
 (done?actions(r,true)+'<details class="ec-vocab-extra"><summary>Chi tiết từ</summary>'+detail(r)+'</details>':'')+'<p><button id="cancel-round" type="button">Kết thúc lượt</button></p>';
 if(pron)D.bindRecord();
 if($('extra-form')){$('extra-form').onsubmit=e=>{e.preventDefault();const x=$('extra-input').value;if(!x.trim())return;round.choice=x;round.revealed=true;renderPractice()};$('extra-skip').onclick=()=>{round.choice='';round.revealed=true;renderPractice()}}
 function advance(ok){D.stopRecord();stopSpeech();round.revealed=true;scoreRound(round,ok);renderPractice()}
 if($('extra-next'))$('extra-next').onclick=()=>advance(correct);if($('extra-wrong')){$('extra-wrong').onclick=()=>advance(false);$('extra-right').onclick=()=>advance(true)}
 $('cancel-round').onclick=finishRound;
}
function renderTyped(r){
 const host=$('practice'),done=round.choice!==null,correct=done&&gradeTyped(r,round.choice),listen=round.mode==='listen';
 const prompt=listen?'<p>Nghe bản ghi trong kho rồi gõ đúng từ hoặc cụm từ.</p><div class="actions">'+(r.audioUS?soundButton(r,'en-US'):'')+(r.audioUK?soundButton(r,'en-GB'):'')+'</div>':'<div class="meaning">'+E(r.vi)+'</div><p class="muted">'+E(r.pos)+' · Bắt đầu bằng '+E(r.term.trim()[0]||'')+' · '+r.term.trim().split(/\s+/).length+' từ</p>';
 host.innerHTML='<div class="score">Câu '+(round.index+1)+'/'+round.items.length+' · '+round.correct+'/'+round.total+' đúng</div><progress value="'+round.index+'" max="'+round.items.length+'" aria-label="Tiến độ gõ từ"></progress><div class="cardface">'+tag(topicLabel(r))+prompt+
 (done?'<div class="quiz-feedback '+(correct?'':'wrong')+'"><b>'+(correct?'Chính xác!':'Chưa khớp mục từ')+'</b><p>Đã gõ: '+E(round.choice||'(chưa nhớ)')+'</p><p><strong>'+E(r.term)+'</strong> · '+E(r.vi)+'</p></div>':'<form id="typing-form"><label for="typed-word">Gõ chính xác từ tiếng Anh</label><input type="text" id="typed-word" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" maxlength="160" placeholder="Gõ từ hoặc cụm từ"><div class="actions"><button class="primary" type="submit">Kiểm tra từ</button><button id="typing-skip" type="button">Chưa nhớ · hiện từ</button></div></form>')+'</div>'+
 (done?detail(r)+actions(r,true)+'<button id="typing-next" class="primary" type="button">Câu tiếp theo →</button>':'')+'<p><button id="cancel-round" type="button">Kết thúc lượt</button></p>';
 if($('typing-form')){$('typing-form').onsubmit=e=>{e.preventDefault();const x=$('typed-word').value;if(!x.trim()||round.choice!==null)return;round.choice=x;round.revealed=true;stopSpeech();renderPractice()};$('typing-skip').onclick=()=>{if(round.choice!==null)return;round.choice='';round.revealed=true;stopSpeech();renderPractice()}}
 if($('typing-next'))$('typing-next').onclick=()=>{stopSpeech();scoreRound(round,correct);renderPractice()};
 $('cancel-round').onclick=finishRound;
}
function renderQuiz(r){
 const host=$('practice'),done=round.choice!==null,good=round.choice===r.vi;
 host.innerHTML='<div class="score">Câu '+(round.index+1)+'/'+round.items.length+' · '+round.correct+'/'+round.total+' đúng</div><progress value="'+round.index+'" max="'+round.items.length+'" aria-label="Tiến độ trắc nghiệm"></progress><div class="cardface">'+tag(topicLabel(r))+'<p class="muted">'+E(r.pos)+'</p><strong>'+E(r.term)+'</strong><p>Chọn nghĩa được biên soạn trong bộ từ này.</p>'+(r.example&&!longExample(r)?'<p class="muted">'+E(r.example)+'</p>':'')+'</div><div class="quiz-options">'+round.options.map((v,i)=>'<button type="button" data-quiz="'+i+'" class="'+(done&&v===r.vi?'correct':done&&round.choice===v?'wrong':'')+'" '+(done?'disabled':'')+'><b>'+String.fromCharCode(65+i)+'.</b> '+E(v)+'</button>').join('')+'</div>'+
 (done?'<div class="quiz-feedback '+(good?'':'wrong')+'"><b>'+ (good?'Chính xác!':'Chưa đúng')+'</b><p>'+E(r.term)+' · '+E(r.vi)+'</p></div>'+detail(r)+actions(r,true)+'<button id="quiz-next" class="primary" type="button">Câu tiếp theo →</button>':'<div class="actions">'+soundButton(r,'en-US')+(r.audioUS?soundButton(r,'en-US',true):'')+'</div>')+
 '<p><button id="cancel-round" type="button">Kết thúc lượt</button></p>';
 host.querySelectorAll('[data-quiz]').forEach(b=>b.onclick=()=>{if(round.choice!==null)return;round.choice=round.options[+b.dataset.quiz];round.revealed=true;renderPractice()});
 if($('quiz-next'))$('quiz-next').onclick=()=>{stopSpeech();scoreRound(round,good);renderPractice()};
 $('cancel-round').onclick=finishRound;
}
function learnOne(r){if(activeRound())return;stopSpeech();round=makeRound([r],10,$('direction').value,Math.random,'flash');renderPractice();$('practice').scrollIntoView({block:'nearest'})}
function start(){if(activeRound())return;if(!roundPool(pool,$('mode').value).length){notice('Bộ lọc chưa có từ phù hợp với chế độ này.');return}stopSpeech();round=makeRound(pool,+$('quantity').value,$('direction').value,Math.random,$('mode').value);renderPractice();$('practice').scrollIntoView({block:'nearest'})}
function renderMetrics(){
 const rows=reg.rows,now=Date.now(),c=cards(),b=new Set();
 let saved=0,due=0;for(const r of rows){const s=statusFor(r,c,b,now);saved+=Number(s.saved);due+=Number(s.due)}
 $('metrics').innerHTML=[['Từ trọng tâm',COUNT],['Ví dụ song ngữ',reg.data.stats.bilingual],['Đã lưu SRS trong bộ',saved],['Đến hạn đúng nghĩa',due]].map(([a,n])=>'<div class="metric"><small>'+E(a)+'</small><strong>'+n.toLocaleString('vi-VN')+'</strong></div>').join('');
}
function refresh(reset=true,preservePractice=false){
 if(reset)page=0;
 latestSrs();
 pool=filter(reg,filters(),cards(),basket());$('selection').textContent=pool.length.toLocaleString('vi-VN')+' mục phù hợp · '+(reg.families.get($('family').value)?.label||'Toàn bộ 3.420 từ');
 updateRoundControls();
 $('topicCards').querySelectorAll('button').forEach(b=>{const on=b.dataset.family===$('family').value;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});
 renderMetrics();renderList();if(!round||!preservePractice)renderPractice();else if(!activeRound()&&$('new-round'))$('new-round').disabled=!pool.length;
}
async function boot(){
 try{
  const theme=read('ec-v201-theme','light');root.document.documentElement.dataset.theme=theme==='dark'?'dark':'light';
  if(!C)throw Error('Không mở được kho SRS gốc');
  const r=await fetch('vocab-topics-data.json?v=__TOPIC_DATA_HASH__',{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);
  reg=registry(await r.json());
  $('family').innerHTML=option('all','Tất cả nhóm')+reg.data.families.map(f=>option(f.id,f.label+' ('+f.count+')')).join('');
  $('topicCards').innerHTML='<button type="button" data-family="all">Toàn bộ<small>'+COUNT.toLocaleString('vi-VN')+' mục</small></button>'+reg.data.families.map(f=>'<button type="button" data-family="'+E(f.id)+'">'+E(f.label)+'<small>'+f.count.toLocaleString('vi-VN')+' mục</small></button>').join('');
  $('letter').innerHTML=option('all','Mọi chữ cái')+'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l=>option(l.toLowerCase(),l)).join('');
  const route=new URLSearchParams(root.location.search);setFamily(reg.families.has(route.get('family'))?route.get('family'):'all');
  if(reg.topics.has(route.get('topic'))){const t=reg.topics.get(route.get('topic'));setFamily(t.family);$('topic').value=t.id}
  if(['new','saved','due','basket'].includes(route.get('scope')))$('scope').value=route.get('scope');
  $('family').onchange=()=>{setFamily($('family').value);refresh(true,true)};
  for(const id of ['topic','scope','letter','order','detailFilter'])$(id).onchange=()=>refresh(true,true);
  $('search').oninput=()=>refresh(true,true);
  $('topicCards').onclick=e=>{const b=e.target.closest?.('[data-family]');if(b){setFamily(b.dataset.family);refresh(true,true)}};
  $('prev').onclick=()=>{page--;renderList()};$('next').onclick=()=>{page++;renderList()};
  D.modeBar($('mode'),$('vocab-modebar'));$('start').onclick=start;$('mode').onchange=()=>{$('direction').disabled=!['flash','phrase'].includes($('mode').value);D.updateBar($('mode'),$('vocab-modebar'));updateRoundControls()};
  root.document.addEventListener('click',e=>{
   const b=e.target.closest?.('[data-action],[data-rating]');if(!b||b.disabled||!reg)return;const r=reg.byKey.get(b.dataset.key);if(!r)return;
   if(b.dataset.rating){rate(r,b.dataset.rating);return}
   if(b.dataset.action==='learn')learnOne(r);else if(b.dataset.action==='us')speak(r,'en-US');else if(b.dataset.action==='uk')speak(r,'en-GB');else if(b.dataset.action==='device-us')speak(r,'en-US',false,true);else if(b.dataset.action==='device-uk')speak(r,'en-GB',false,true);else if(b.dataset.action==='example')speak(r,'en-US',true);else if(b.dataset.action==='save-srs')saveSrs(r);else if(b.dataset.action==='save-basket')saveBasket(r)
  });
  root.addEventListener('storage',e=>{if(e.key===C.KEY||e.key===BASKET||e.key===null)refresh(false,true)});
  root.addEventListener('pageshow',e=>{if(e.persisted)refresh(false,true)});root.addEventListener('pagehide',()=>{D.stopRecord();stopSpeech()});
  $('loading').hidden=true;$('content').hidden=false;refresh();
 }catch(e){$('loading').textContent='Chưa tải được bộ từ trọng tâm: '+e.message+'. Kho từ cũ không bị thay đổi.'}
}
boot();
})(typeof globalThis!=='undefined'?globalThis:this);

