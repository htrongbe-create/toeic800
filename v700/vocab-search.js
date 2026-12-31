/* Full existing-vocabulary search. Lazy, local, no storage writes until explicit SRS action. */
(()=>{'use strict';
const script=document.currentScript,root=new URL('../',script.src),indexURL=new URL('v700/vocab-search-index.json?v=__INDEX_HASH__',root);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[–‑]/g,'-').replace(/\s+/g,' ').trim();
const fold=s=>norm(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
const cleanTerm=s=>String(s??'').replace(/\s*\((?:(?:n|v|adj|adv|prep|det|pron|conj|pl|plural)\.?)(?:\s+(?:plural|phrase))?(?:\s*\/\s*(?:n|v|adj|adv)\.?)?\)\s*$/i,'').trim();
const $=(id)=>document.getElementById(id),fmt=n=>n.toLocaleString('vi-VN');
let pending=null,db=null,byKey=null,shards=new Map(),dialog=null,mode='search',page=0,rows=[],inputTimer=null,openGeneration=0,priorFocus=null,helper=null,legacy=null,ownPronunciation=false;
const SIZE=16;
function load(){
 if(db)return Promise.resolve(db);if(pending)return pending;
 pending=(async()=>{
  if(indexURL.origin!==location.origin)throw Error('Chỉ dùng kho từ trên trang học.');
  const res=await fetch(indexURL,{credentials:'same-origin'});if(!res.ok)throw Error('Không tải được kho từ vựng. Anh thử lại.');
  const raw=await res.json();
  if(raw.schema!==1||!Array.isArray(raw.entries)||raw.stats?.headwords!==raw.entries.length||!Number.isInteger(raw.stats?.releasedExams))throw Error('Dữ liệu từ vựng chưa hợp lệ.');
  const keys=new Map();
  for(const e of raw.entries){
   if(typeof e.key!=='string'||keys.has(e.key)||!Array.isArray(e.terms)||!Array.isArray(e.senses)||!e.senses.length)throw Error('Dữ liệu từ vựng chưa hợp lệ.');
   e.display=cleanTerm(e.terms[0])||e.key;
   e.enSearch=norm([e.key,...e.terms].join(' '));e.enAlt=e.enSearch.replace(/-/g,' ');
   e.viSearch=fold(e.senses.flatMap(s=>[s.vi,...(s.viVariants||[])]).join(' '));
   e.scopes=new Set(e.senses.flatMap(s=>s.scopes||[]));e.course=e.senses.some(s=>s.course===true);keys.set(e.key,e);
  }
  byKey=keys;db=raw;return db;
 })().catch(e=>{pending=null;throw e});
 return pending;
}
function morph(q){
 const out=new Map();
 if(!/^[a-z]+(?:'s)?$/.test(q))return out;
 const put=(k,p)=>{if(k!==q&&k.length>=3&&!out.has(k))out.set(k,p)};
 if(q.endsWith("'s"))put(q.slice(0,-2),'n');
 if(q.endsWith('ies'))put(q.slice(0,-3)+'y','nv');
 if(q.endsWith('es')){put(q.slice(0,-2),'nv');put(q.slice(0,-1),'nv')}
 else if(q.endsWith('s')&&!q.endsWith('ss'))put(q.slice(0,-1),'nv');
 if(q.endsWith('ing')){let b=q.slice(0,-3);put(b,'v');put(b+'e','v');if(/([bdfgklmnprstz])\1$/.test(b))put(b.slice(0,-1),'v')}
 if(q.endsWith('ied'))put(q.slice(0,-3)+'y','v');
 else if(q.endsWith('ed')){let b=q.slice(0,-2);put(b,'v');put(q.slice(0,-1),'v');if(/([bdfgklmnprstz])\1$/.test(b))put(b.slice(0,-1),'v')}
 return out;
}
function supports(e,p){return e.senses.some(s=>{const x=norm(s.pos||'').replace(/\./g,'');return (p.includes('n')&&/(^|[ /])(n|noun)($|[ /])/.test(x))||(p.includes('v')&&/(^|[ /])(v|verb)($|[ /])/.test(x))})}
function allowed(e,scope){
 if(scope==='all')return true;if(scope==='course')return e.course;if(scope==='Kỹ năng'&&e.seenSkills?.length)return true;
 if(scope.startsWith('LR'))return e.scopes.has(scope)||e.seenIn?.includes(scope);
 if(scope==='lr')return [...e.scopes].some(x=>/^LR\d{2}$/.test(x))||!!e.seenIn?.length;
 return e.scopes.has(scope);
}
function search(q,scope){
 const n=norm(q),f=fold(q),exact=byKey.has(n),aliases=exact?new Map():morph(n);
 if(!n)return db.entries.filter(e=>allowed(e,scope)).map(e=>({e,rank:0}));
 const output=[];
 for(const e of db.entries){
  if(!allowed(e,scope))continue;
  let rank=Infinity,alias=false;
  if(e.key===n)rank=0;
  else if(e.key.replace(/-/g,' ')===n.replace(/-/g,' '))rank=1;
  else if(aliases.has(e.key)&&supports(e,aliases.get(e.key))){rank=2;alias=true}
  else if(e.key.startsWith(n))rank=3;
  else if(e.enSearch.includes(n)||e.enAlt.includes(n.replace(/-/g,' ')))rank=4;
  else if(f&&e.viSearch.includes(f))rank=5;
  if(rank!==Infinity)output.push({e,rank,alias});
 }
 return output.sort((a,b)=>a.rank-b.rank||a.e.key.localeCompare(b.e.key,'en'));
}
function pair(title,arr){
 return arr?.length?'<section class="ec700vs-section"><h4>'+title+'</h4><ul>'+arr.map(([a,b])=>'<li><span lang="en">'+E(a)+'</span>'+(b?' · '+E(b):'')+'</li>').join('')+'</ul></section>':'';
}
function renderSense(e,s,i){
 const refs=s.refs||[],course=s.course||[],audio=s.audio||{};
 const info=[s.pos,...(s.level||[]),...(s.ipa||[]),...(s.ipaUS||[]).map(x=>'US '+x),...(s.ipaUK||[]).map(x=>'UK '+x)].filter(Boolean).join(' · ');
 return '<section class="ec700vs-sense"><h3>'+(e.senses.length>1?i+1+'. ':'')+E(s.vi)+'</h3>'+(info?'<p class="ec700vs-muted">'+E(info)+'</p>':'')+
 (s.viVariants?.length?'<p>'+E(s.viVariants.join(' · '))+'</p>':'')+
 '<div class="ec700vs-actions"><button type="button" data-vocab-say="en-US" data-sense="'+i+'">🔊 US'+(audio.audioUS?.length?' · MP3':'')+'</button><button type="button" data-vocab-say="en-GB" data-sense="'+i+'">🔊 UK'+(audio.audioUK?.length?' · MP3':'')+'</button><button type="button" data-vocab-save="'+i+'">+ Lưu SRS</button></div>'+
 (s.examples?.length?'<section class="ec700vs-section"><h4>Ví dụ</h4>'+s.examples.map(([a,b,c])=>'<p><span lang="en">'+E(a)+'</span>'+(b?'<br><span>'+E(b)+'</span>':'')+(c?'<br><small>'+E(c)+'</small>':'')+'</p>').join('')+'</section>':'')+
 pair('Cụm từ',s.coll)+pair('Từ gần nghĩa',s.syn)+pair('Từ trái nghĩa',s.ant)+pair('Họ từ',s.family)+
 (course.length?'<p class="ec700vs-muted">Giáo trình · Buổi '+E(course.join(', '))+'</p>':'')+
 (refs.length?'<details class="ec700vs-refs"><summary>Nguồn học liệu ('+refs.length+')</summary><ul>'+refs.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul></details>':'')+'</section>';
}
function srsRow(e,s){
 const path=x=>Array.isArray(x)&&x[0]?'../'+x[0]:undefined;
 return {term:e.display,pos:s.pos,vi:s.vi,ipa:s.ipa?.[0],ipaUS:s.ipaUS?.[0],en:s.examples?.[0]?.[0],exampleVi:s.examples?.[0]?.[1],coll:s.coll,syn:s.syn,ant:s.ant,family:s.family,audioUS:path(s.audio?.audioUS)||path(s.audio?.audio),audioUK:path(s.audio?.audioUK)};
}
async function lib(){
 if(helper)return await helper();
 if(window.EC240Dictionary)return window.EC240Dictionary;
 throw Error('Chưa mở được công cụ phát âm/SRS.');
}
async function loadDetail(e){
 const bucket=e.bucket,sha=db.details?.[bucket];
 if(!/^[0-9a-f]{2}$/.test(bucket)||!/^([a-f0-9]{64})$/.test(sha||''))throw Error('Thiếu chi tiết từ vựng.');
 if(!shards.has(bucket)){
  const p=(async()=>{
   const url=new URL('v700/vocab-search-details-'+bucket+'.json?v='+sha.slice(0,12),root);
   if(url.origin!==location.origin)throw Error('Nguồn không hợp lệ.');
   const res=await fetch(url,{credentials:'same-origin'});if(!res.ok)throw Error('Không tải được chi tiết từ vựng.');
   const data=await res.json();if(data.schema!==1||data.bucket!==bucket||!Array.isArray(data.entries))throw Error('Chi tiết từ vựng chưa hợp lệ.');
   return new Map(data.entries.map(x=>[x.key,x]));
  })().catch(err=>{shards.delete(bucket);throw err});
  shards.set(bucket,p);
 }
 const full=(await shards.get(bucket)).get(e.key);
 if(!full||full.senses.length!==e.senses.length||full.senses.some((s,i)=>s.vi!==e.senses[i].vi||s.pos!==e.senses[i].pos))throw Error('Chi tiết chưa khớp kho tra từ.');
 return {...full,display:e.display};
}
async function openDetail(details,e){
 if(details.dataset.loaded)return;details.dataset.loaded='loading';
 const body=details.querySelector('.ec700vs-body');body.textContent='Đang tải chi tiết từ vựng…';
 try{
  const full=await loadDetail(e);if(!details.isConnected)return;details._full=full;details.dataset.loaded='1';
  body.innerHTML='<p class="ec700vs-muted">Nghĩa từ kho đã biên soạn; chọn nghĩa phù hợp với ngữ cảnh.</p>'+full.senses.map((s,i)=>renderSense(full,s,i)).join('')+
  (e.seenIn?.length?'<details class="ec700vs-refs"><summary>Xuất hiện trong đề '+e.seenIn.length+'</summary><p>'+E(e.seenIn.join(', '))+'</p><small>Khớp từ/cụm từ trong đề, không tự gán nghĩa theo từng câu.</small></details>':'')+(full.seenSkills?.length?'<p class="ec700vs-muted">Xuất hiện trong học liệu '+E(full.seenSkills.join(', '))+' (không tự gán nghĩa ngữ cảnh).</p>':'')+(full.untranslatedRefs?.length?'<p class="ec700vs-muted">Học liệu phát âm chưa có nghĩa riêng: '+E(full.untranslatedRefs.join(' · '))+'</p>':'');
 }catch(err){if(!details.isConnected)return;delete details.dataset.loaded;body.innerHTML='<p>'+E(err.message)+'</p><button type="button" data-detail-retry>Thử lại</button>';body.querySelector('[data-detail-retry]').onclick=()=>openDetail(details,e)}
}

function render(){
 const status=$('ec700vs-status'),list=$('ec700vs-list'),q=$('ec700vs-input').value,scope=$('ec700vs-scope').value;
 if(!db)return;
 rows=search(q,scope);const pages=Math.max(1,Math.ceil(rows.length/SIZE));page=Math.max(0,Math.min(page,pages-1));
 status.textContent=fmt(rows.length)+' từ/cụm từ phù hợp · '+fmt(db.stats.headwords)+' mục trong kho';
 $('ec700vs-page').textContent='Trang '+(page+1)+' / '+pages;$('ec700vs-prev').disabled=page===0;$('ec700vs-next').disabled=page>=pages-1;
 if(!rows.length){list.innerHTML='<p>Chưa có mục từ phù hợp trong kho. Anh thử dạng gốc, một phần cụm từ hoặc nghĩa tiếng Việt. Không tự đoán nghĩa.</p>';return}
 list.innerHTML=rows.slice(page*SIZE,page*SIZE+SIZE).map(({e,alias},i)=>{
  const means=[...new Set(e.senses.map(s=>s.vi))];return '<details class="ec700vs-entry" data-row="'+(page*SIZE+i)+'"><summary><span class="ec700vs-term" lang="en">'+E(e.display)+'</span><span class="ec700vs-count">'+e.senses.length+' nghĩa'+(alias?' · dạng gốc':'')+'</span><span class="ec700vs-preview">'+E(means.slice(0,2).join(' · '))+(means.length>2?' …':'')+'</span></summary><div class="ec700vs-body"></div></details>';
 }).join('');
 const exact=rows[0]?.rank<=2&&mode==='search'&&norm(q);
 if(exact&&page===0){const item=list.querySelector('details');if(item){openDetail(item,rows[0].e);item.open=true}}
}
function switchTab(tab){
 mode=tab;page=0;for(const b of dialog.querySelectorAll('[data-vocab-tab]')){const active=b.dataset.vocabTab===tab;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1}
 if(tab==='browse')$('ec700vs-input').value='';render();$('ec700vs-input').focus();
}
function create(){
 if(dialog)return dialog;
 const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('v700/vocab-search.css?v=__CSS_HASH__',root);document.head.append(link);
 dialog=document.createElement('dialog');dialog.id='ec700-vocab-search';dialog.className='ec700vs-dialog';dialog.setAttribute('aria-labelledby','ec700vs-title');
 dialog.innerHTML='<div class="ec700vs-head"><h2 id="ec700vs-title">Tra từ tiếng Anh</h2><button type="button" id="ec700vs-close" aria-label="Đóng tra từ">✕</button></div><div class="ec700vs-tabs" role="tablist" aria-label="Chế độ tra từ"><button type="button" role="tab" aria-selected="true" aria-controls="ec700vs-panel" data-vocab-tab="search">Tra từ</button><button type="button" role="tab" aria-selected="false" aria-controls="ec700vs-panel" tabindex="-1" data-vocab-tab="browse">Từ vựng</button></div><section id="ec700vs-panel" role="tabpanel"><label for="ec700vs-input">Tìm từ, cụm từ hoặc nghĩa tiếng Việt</label><input id="ec700vs-input" type="search" autocomplete="off" maxlength="120" placeholder="Ví dụ: produce, carton, hộp bìa"><label for="ec700vs-scope">Kho từ</label><select id="ec700vs-scope"><option value="all">Tất cả kho từ</option></select><p id="ec700vs-status" role="status" aria-live="polite">Đang tải kho từ vựng…</p><div id="ec700vs-list"></div><div class="ec700vs-pages"><button id="ec700vs-prev" type="button" disabled>← Trước</button><span id="ec700vs-page"></span><button id="ec700vs-next" type="button" disabled>Tiếp →</button></div><p id="ec700vs-action-status" class="ec700vs-muted" aria-live="polite"></p><p class="ec700vs-muted">Chỉ dùng dữ liệu Anh–Việt có trong trang học. Không dùng trợ giúp khi thi.</p><button type="button" id="ec700vs-original" hidden>Tra theo từ điển cũ</button></section>';
 document.body.append(dialog);
 $('ec700vs-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{clearTimeout(inputTimer);if(ownPronunciation){window.EC240Dictionary?.stop?.();ownPronunciation=false}priorFocus?.focus?.()});
 dialog.querySelectorAll('[data-vocab-tab]').forEach(b=>{b.onclick=()=>switchTab(b.dataset.vocabTab);b.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();switchTab(mode==='search'?'browse':'search');dialog.querySelector('[aria-selected=true]').focus()}}});
 $('ec700vs-input').oninput=()=>{clearTimeout(inputTimer);inputTimer=setTimeout(()=>{page=0;render()},100)};
 $('ec700vs-input').onkeydown=e=>{if(e.key==='Enter'){clearTimeout(inputTimer);page=0;render()}};
 $('ec700vs-scope').onchange=()=>{page=0;render()};
 $('ec700vs-prev').onclick=()=>{page--;render();$('ec700vs-input').focus()};
 $('ec700vs-next').onclick=()=>{page++;render();$('ec700vs-input').focus()};
 $('ec700vs-original').onclick=()=>{const w=$('ec700vs-input').value;dialog.close();legacy?.(w)};
 $('ec700vs-list').addEventListener('toggle',e=>{const item=e.target;if(item.matches?.('.ec700vs-entry')&&item.open){const r=rows[+item.dataset.row];if(r)openDetail(item,r.e)}},true);
 $('ec700vs-list').addEventListener('click',async e=>{
  const b=e.target.closest('[data-vocab-say],[data-vocab-save]');if(!b)return;const entry=b.closest('[data-row]'),r=entry._full;if(!r)return;const i=+(b.dataset.sense??b.dataset.vocabSave),s=r.senses[i],status=$('ec700vs-action-status');if(!s)return;
  b.disabled=true;try{const d=await lib(),v=srsRow(r,s);if(b.dataset.vocabSay){ownPronunciation=true;d.say(v,b.dataset.vocabSay,status)}else{status.textContent=d.save(v)?'Đã lưu từ để ôn SRS.':'Từ này đã có hoặc chưa lưu được. Không ghi đè lịch ôn.'}}catch(err){status.textContent=err.message}finally{b.disabled=false}
 });
 return dialog;
}
function fillScope(){
 if($('ec700vs-scope').options.length>1)return;
 const sc=$('ec700vs-scope'),items=[['course','Giáo trình 120 buổi'],['lr','TOEIC Listening–Reading'],['Kho gốc','Kho gốc V25'],['Từ điển chi tiết','Từ điển chi tiết'],['Giao tiếp','Cụm từ giao tiếp'],['Kỹ thuật','Tiếng Anh kỹ thuật'],['Phát âm','Phát âm'],['Kỹ năng','Nói, viết & nghe nhanh'],['Bài luyện','Bài luyện khác']];
 for(let i=1;i<=db.stats.releasedExams;i++){const id='LR'+String(i).padStart(2,'0');items.push([id,id+' · từ trong đề'])}
 for(const [v,label] of items){const o=document.createElement('option');o.value=v;o.textContent=label;sc.append(o)}
}
async function open({term='',ensure,legacyLookup,browse=false}={}){
 helper=ensure||helper;legacy=legacyLookup||legacy;const d=create(),gen=++openGeneration;
 priorFocus=document.activeElement;if(!d.open)d.showModal();
 mode=browse?'browse':'search';page=0;$('ec700vs-input').value=String(term||'').slice(0,120);$('ec700vs-scope').value='all';
 for(const b of d.querySelectorAll('[data-vocab-tab]')){const active=b.dataset.vocabTab===mode;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1}
 $('ec700vs-status').textContent='Đang tải kho từ vựng…';$('ec700vs-original').hidden=true;$('ec700vs-action-status').textContent='';$('ec700vs-input').focus();
 try{await load();if(gen!==openGeneration||!d.open)return;fillScope();render()}catch(e){if(gen!==openGeneration)return;$('ec700vs-list').textContent='';$('ec700vs-status').textContent=e.message;$('ec700vs-original').hidden=!legacy}
}
window.EC700VocabSearch={open,load};
})();
