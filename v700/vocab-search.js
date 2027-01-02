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
const posLabels={n:'Danh từ',v:'Động từ',adj:'Tính từ',adv:'Trạng từ',prep:'Giới từ',conj:'Liên từ',pron:'Đại từ',det:'Từ hạn định',part:'Phân từ',intj:'Thán từ',art:'Mạo từ',num:'Số từ',phrase:'Cụm từ',other:'Khác',unknown:'Chưa xác định từ loại'};
function posKinds(raw){
 const p=norm(raw).replace(/\./g,'').trim(),out=new Set();if(!p)return ['unknown'];
 const words=p.replace(/[-/(),;]/g,' ').split(/\s+/);
 const aliases={n:'n',noun:'n',np:'n',v:'v',verb:'v',vp:'v',pv:'v',adj:'adj',adjective:'adj',adv:'adv',advp:'adv',adverb:'adv',prep:'prep',preposition:'prep',conj:'conj',conjunction:'conj',pron:'pron',pronoun:'pron',det:'det',determiner:'det',part:'part',participle:'part',intj:'intj',interjection:'intj',art:'art',article:'art',num:'num',numeral:'num',pp:'prep'};
 for(const w of words)if(aliases[w])out.add(aliases[w]);
 if(/(?:phrase|phr|phrasal|\bnp\b|\bvp\b|\bpv\b|\badvp\b|\bpp\b)/.test(p))out.add('phrase');
 return out.size?[...out]:['other'];
}
const posName=raw=>posKinds(raw).map(k=>posLabels[k]).join(' / ');
const posMatch=(s,pos)=>pos==='all'||posKinds(s.pos).includes(pos);
function visibleSenses(e,pos){return e.senses.map((s,i)=>({s,i})).filter(({s})=>posMatch(s,pos))}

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
const irregular={am:'be',is:'be',are:'be',was:'be',were:'be',been:'be',being:'be',had:'have',has:'have',did:'do',done:'do',made:'make',took:'take',taken:'take',got:'get',gotten:'get',went:'go',gone:'go',came:'come',gave:'give',given:'give',saw:'see',seen:'see',knew:'know',known:'know',thought:'think',said:'say',told:'tell',found:'find',kept:'keep',left:'leave',met:'meet',paid:'pay',bought:'buy',sold:'sell',sent:'send',brought:'bring',wrote:'write',written:'write',spoke:'speak',spoken:'speak'};
function aliasesFor(q){
 const a=morph(q);if(irregular[q])a.set(irregular[q],'v');
 if(q.includes(' ')){const [first,...rest]=q.split(' '),forms=morph(first);if(irregular[first])forms.set(irregular[first],'v');for(const [k,p] of forms)a.set([k,...rest].join(' '),p)}
 return a;
}
function supports(e,p){return e.senses.some(s=>posKinds(s.pos).some(k=>p.includes(k)&&['n','v'].includes(k)))}

function allowed(e,scope){
 if(scope==='all')return true;if(scope==='course')return e.course;if(scope==='Kỹ năng'&&e.seenSkills?.length)return true;
 if(scope.startsWith('LR'))return e.scopes.has(scope)||e.seenIn?.includes(scope);
 if(scope==='lr')return [...e.scopes].some(x=>/^LR\d{2}$/.test(x))||!!e.seenIn?.length;
 return e.scopes.has(scope);
}
function search(q,scope,pos='all'){
 const n=norm(q),f=fold(q),exact=byKey.has(n),aliases=exact?new Map():aliasesFor(n);
 if(!n)return db.entries.filter(e=>allowed(e,scope)&&e.senses.some(s=>posMatch(s,pos))).map(e=>({e,rank:0}));
 const output=[];
 for(const e of db.entries){
  if(!allowed(e,scope)||!e.senses.some(s=>posMatch(s,pos)))continue;
  let rank=Infinity,alias=false;
  if(e.key===n)rank=0;
  else if(e.key.replace(/-/g,' ')===n.replace(/-/g,' '))rank=1;
  else if(aliases.has(e.key)&&supports(e,aliases.get(e.key))){rank=2;alias=true}
  else if(e.key.startsWith(n))rank=3;
  else if(e.enSearch.includes(n)||e.enAlt.includes(n.replace(/-/g,' ')))rank=4;
  else if(f&&(pos==='all'?e.viSearch.includes(f):visibleSenses(e,pos).some(({s})=>fold([s.vi,...(s.viVariants||[])].join(' ')).includes(f))))rank=5;
  if(rank!==Infinity)output.push({e,rank,alias});
 }
 return output.sort((a,b)=>a.rank-b.rank||a.e.key.localeCompare(b.e.key,'en'));
}
// Separate, local, openly licensed single-word dictionary. The TOEIC bank remains unchanged.
const singleRoot=new URL('v700/single-words/',root),SINGLE_COUNT=__SINGLE_COUNT__;
const singleKey=t=>{const k=norm(t);return /^[a-z]+(?:[-'][a-z]+)*$/.test(k)&&k.length<=80?k:''};
let basicManifest=null,basicManifestPending=null,basicInflatePending=null;
const basicShards=new Map(),basicEntryCache=new Map();
async function singleManifest(){
 if(basicManifest)return basicManifest;if(basicManifestPending)return basicManifestPending;
 basicManifestPending=(async()=>{const res=await fetch(new URL('manifest.json?v=__SINGLE_HASH__',singleRoot),{credentials:'same-origin'});
  if(!res.ok)throw Error('Không tải được kho từ đơn. Anh thử lại.');
  const data=await res.json();if(data.schema!==1||data.count<100000||data.license!=='CC BY-SA 4.0'||Object.keys(data.shards||{}).length!==26)throw Error('Kho từ đơn chưa hợp lệ.');
  basicManifest=data;return data
 })().catch(err=>{basicManifestPending=null;throw err});return basicManifestPending;
}
async function inflateBasic(buf,expected){
 let bytes=new Uint8Array(buf);
 if(bytes[0]===31&&bytes[1]===139){
  if(typeof DecompressionStream==='function'){
   try{bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}catch{}
  }
  if(bytes[0]===31&&bytes[1]===139){
   if(!window.pako?.ungzip){
    if(!basicInflatePending)basicInflatePending=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=new URL('pako-inflate.min.js?v=__PAKO_HASH__',singleRoot);s.onload=resolve;s.onerror=reject;document.head.append(s)}).catch(e=>{basicInflatePending=null;throw e});
    await basicInflatePending;
   }
   if(!window.pako?.ungzip)throw Error('Trình duyệt chưa mở được kho từ đơn.');
   bytes=window.pako.ungzip(bytes);
  }
 }
 if(bytes.byteLength!==expected)throw Error('Tệp kho từ đơn chưa khớp.');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
async function basicShard(letter){
 if(!/^[a-z]$/.test(letter))return null;
 if(!basicShards.has(letter)){
  const p=(async()=>{const m=await singleManifest(),meta=m.shards[letter];
   if(!meta||meta.file!==letter+'.bin'||!Number.isSafeInteger(meta.rawBytes)||meta.rawBytes>2500000||!/^([a-f0-9]{64})$/.test(meta.sha256))throw Error('Tệp kho từ đơn không hợp lệ.');
   const res=await fetch(new URL(meta.file+'?v='+meta.sha256.slice(0,12),singleRoot),{credentials:'same-origin'});
   if(!res.ok)throw Error('Không tải được nhóm từ đơn '+letter.toUpperCase()+'.');
   const bytes=await res.arrayBuffer(),u8=new Uint8Array(bytes);
   if(u8[0]===31&&u8[1]===139){
    if(u8.length!==meta.bytes)throw Error('Tệp kho từ đơn chưa đúng kích thước.');
    if(globalThis.crypto?.subtle){const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');if(digest!==meta.sha256)throw Error('Tệp kho từ đơn chưa khớp mã kiểm tra.')}
   }
   const obj=await inflateBasic(bytes,meta.rawBytes);
   if(!obj||Array.isArray(obj)||Object.keys(obj).length!==meta.words)throw Error('Nhóm từ đơn chưa khớp.');
   return obj;
  })().catch(e=>{basicShards.delete(letter);throw e});basicShards.set(letter,p);
 }return basicShards.get(letter);
}
const basicSource=e=>'<p class="ec700vs-muted">Kho từ đơn tham khảo · <a target="_blank" rel="noopener noreferrer" href="https://vi.wiktionary.org/wiki/'+encodeURIComponent(e.key)+'">Wiktionary</a> · <a target="_blank" rel="noopener noreferrer" href="'+E(new URL('ATTRIBUTION.html',singleRoot).href)+'">Nguồn &amp; CC BY-SA 4.0</a>. Nghĩa từ điển, không tự gán nghĩa theo câu.</p>';
function basicRow(k,row){
 if(!Array.isArray(row)||row.length!==2||!Array.isArray(row[1]))return null;
 const ipa=typeof row[0]==='string'&&row[0]?String(row[0]):'',senses=[];
 for(const g of row[1]){
  if(!Array.isArray(g)||g.length!==3||!Array.isArray(g[1])||!Array.isArray(g[2]))continue;
  const pos=String(g[0]),refs=g[2].filter(singleKey),related=refs.map(x=>[x,'Dạng gốc']).slice(0,8);
  for(const vi of g[1])if(typeof vi==='string'&&vi.trim())senses.push({vi,pos,ipa:ipa?[ipa]:[],family:related,refs:['Wiktionary tiếng Việt · CC BY-SA 4.0'],basicBase:refs});
  if(!g[1].length&&refs.length)senses.push({vi:'Dạng của '+refs.join(', '),pos,ipa:ipa?[ipa]:[],family:related,refs:['Wiktionary tiếng Việt · CC BY-SA 4.0'],basicBase:refs});
 }
 return senses.length?{key:k,display:k,terms:[k],senses,general:true}:null;
}
async function basicExact(q){
 const k=singleKey(q);if(!k)return null;if(basicEntryCache.has(k))return basicEntryCache.get(k);
 const data=await basicShard(k[0]);let e=data&&Object.hasOwn(data,k)?basicRow(k,data[k]):null;
 if(!e)return null;
 // Explicit form links from Wiktionary are not guessed; add concise base meanings
 // only if the exact entry lacks an ordinary sense of that POS.
 for(const s of [...e.senses]){
  if(!s.basicBase?.length||e.senses.some(x=>x.pos===s.pos&&!x.basicBase?.length))continue;
  for(const ref of s.basicBase.slice(0,2)){
   const d=await basicShard(ref[0]);const base=d&&Object.hasOwn(d,ref)?basicRow(ref,d[ref]):null;
   const first=base?.senses.find(x=>x.pos===s.pos&&!x.basicBase?.length);
   if(first&&!e.senses.some(x=>x.pos===s.pos&&x.vi===first.vi+' (dạng của '+ref+')'))e.senses.splice(e.senses.indexOf(s),0,{...first,vi:first.vi+' (dạng của '+ref+')',family:[[ref,'Dạng gốc']],basicBase:[ref],ipa:s.ipa});
  }
 }
 basicEntryCache.set(k,e);return e;
}
async function basicPrefix(q,pos){
 const k=singleKey(q);if(!k)return [];
 const data=await basicShard(k[0]),out=[];
 if(Object.hasOwn(data,k)){
  const hit=await basicExact(k);
  if(hit&&hit.senses.some(s=>posMatch(s,pos)))out.push({e:hit,rank:0})
 }
 // Prefix browsing: list a bounded set, exact word always first.
 for(const key of Object.keys(data)){
  if(key===k||!key.startsWith(k))continue;
  const e=basicRow(key,data[key]);if(e&&e.senses.some(s=>posMatch(s,pos)))out.push({e,rank:3});
  if(out.length>=240)break;
 }
 return out;
}
async function exactSingleFirst(core,q,scope,pos){
 const k=singleKey(q);if(!k)return core;
 if(scope==='single')return basicPrefix(k,pos);
 if(scope!=='all'||core.some(r=>r.rank===0))return core;
 const extra=await basicExact(k);
 if(!extra||!extra.senses.some(s=>posMatch(s,pos)))return core;
 // A verified original morphology hit remains the first useful definition
 // when the open dictionary only provides an inflection reference.
 if(core[0]?.rank===2&&extra.senses.every(s=>s.basicBase?.length))return core;
 return [{e:extra,rank:0},...core];
}

function pair(title,arr){
 return arr?.length?'<section class="ec700vs-section"><h4>'+title+'</h4><ul>'+arr.map(([a,b])=>'<li><span lang="en">'+(title==='Họ từ'?'<button type="button" class="ec700vs-related" data-related-term="'+E(a)+'">'+E(a)+'</button>':E(a))+'</span>'+(b?' · '+E(b):'')+'</li>').join('')+'</ul></section>':'';
}
function renderSense(e,s,i){
 const refs=s.refs||[],course=s.course||[],audio=s.audio||{};
 const info=[posName(s.pos)+(s.pos?' ('+s.pos+')':''),...(s.level||[]),...(s.ipa||[]),...(s.ipaUS||[]).map(x=>'US '+x),...(s.ipaUK||[]).map(x=>'UK '+x)].filter(Boolean).join(' · ');
 return '<section class="ec700vs-sense"><h3>'+(e.senses.length>1?i+1+'. ':'')+E(s.vi)+'</h3>'+(info?'<p class="ec700vs-muted">'+E(info)+'</p>':'')+
 (s.viVariants?.length?'<p>'+E(s.viVariants.join(' · '))+'</p>':'')+
 '<div class="ec700vs-actions"><button type="button" data-vocab-say="en-US" data-sense="'+i+'">🔊 US'+(audio.audioUS?.length?' · MP3':'')+'</button><button type="button" data-vocab-say="en-GB" data-sense="'+i+'">🔊 UK'+(audio.audioUK?.length?' · MP3':'')+'</button><button type="button" data-vocab-save="'+i+'">+ Lưu SRS</button><button type="button" data-vocab-basket="'+i+'">+ Giỏ từ</button></div>'+
 (s.examples?.length?'<section class="ec700vs-section"><h4>Ví dụ</h4>'+s.examples.map(([a,b,c])=>'<p><span lang="en">'+E(a)+'</span>'+(b?'<br><span>'+E(b)+'</span>':'')+(c?'<br><small>'+E(c)+'</small>':'')+'</p>').join('')+'</section>':'')+
 pair('Cụm từ',s.coll)+pair('Từ gần nghĩa',s.syn)+pair('Từ trái nghĩa',s.ant)+pair('Họ từ',s.family)+
 (course.length?'<p class="ec700vs-muted">Giáo trình · Buổi '+E(course.join(', '))+'</p>':'')+
 (refs.length?'<details class="ec700vs-refs"><summary>Nguồn học liệu ('+refs.length+')</summary><ul>'+refs.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul></details>':'')+'</section>';
}
function srsRow(e,s){
 const path=x=>Array.isArray(x)&&x[0]?'../'+x[0]:undefined;
 return {term:e.display,pos:s.pos,vi:s.vi,ipa:s.ipa?.[0],ipaUS:s.ipaUS?.[0],ipaUK:s.ipaUK?.[0],en:s.examples?.[0]?.[0],exampleVi:s.examples?.[0]?.[1],coll:s.coll,syn:s.syn,ant:s.ant,family:s.family,audioUS:path(s.audio?.audioUS)||path(s.audio?.audio),audioUK:path(s.audio?.audioUK)};
}
function saveBasket(e,s){
 const key='ec-v700-dict-words-v1',v=srsRow(e,s);if(!v.vi)return false;
 try{const raw=JSON.parse(localStorage.getItem(key)||'{}');if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
 const k=norm(v.term);if(Object.hasOwn(raw,k))return false;
 const q=new URLSearchParams(location.search),exam=/^LR\d{2}$/.test(q.get('exam')||'')?q.get('exam'):'Tra từ',part=Number(q.get('part'))||0;
 raw[k]={...v,exam,part,lineId:'tra-nhanh'};localStorage.setItem(key,JSON.stringify(raw));return true
 }catch{return false}
}
function sameSavedSense(old,v){const pos=x=>fold(x||'').replace(/\./g,'').replace(/\s+/g,'').trim();return fold(old?.vi||old?.meaning||'')===fold(v.vi)&&pos(old?.pos)===pos(v.pos)}
function existingSenseNotice(v,where){
 try{const raw=JSON.parse(localStorage.getItem(where==='basket'?'ec-v700-dict-words-v1':'ec-v27-state')||'{}');const cards=where==='basket'?raw:raw.cards;
  if(!cards||typeof cards!=='object'||Array.isArray(cards))return '';
  const hit=Object.entries(cards).find(([k,o])=>norm(o?.term||k)===norm(v.term)||norm(k)===norm(v.term));if(!hit)return '';
  return sameSavedSense(hit[1],v)?(where==='basket'?'Từ này đã có trong giỏ. Không ghi đè.':'Từ này đã có trong SRS. Không ghi đè lịch ôn.'):(where==='basket'?'Giỏ đã có nghĩa khác của từ này. Không ghi đè.':'SRS đã có nghĩa khác của từ này. Không ghi đè lịch ôn.');
 }catch{return ''}
}
function basketNotice(e,s){return existingSenseNotice(srsRow(e,s),'basket')||(saveBasket(e,s)?'Đã thêm vào giỏ từ.':'Chưa lưu được. Không ghi đè.')}
function srsNotice(d,v){return existingSenseNotice(v,'srs')||(d.save(v)?'Đã lưu từ để ôn SRS.':'Chưa lưu được. Không ghi đè lịch ôn.')}
async function lib(){
 if(helper)return await helper();
 if(window.EC240Dictionary)return window.EC240Dictionary;
 throw Error('Chưa mở được công cụ phát âm/SRS.');
}
async function loadDetail(e){
 if(e.general)return e;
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
  body.innerHTML=(e.general?basicSource(e):'<p class="ec700vs-muted">Nghĩa từ kho đã biên soạn; chọn nghĩa phù hợp với ngữ cảnh.</p>')+visibleSenses(full,$('ec700vs-pos')?.value||'all').map(({s,i})=>renderSense(full,s,i)).join('')+
  (e.seenIn?.length?'<details class="ec700vs-refs"><summary>Xuất hiện trong đề '+e.seenIn.length+'</summary><p>'+E(e.seenIn.join(', '))+'</p><small>Khớp từ/cụm từ trong đề, không tự gán nghĩa theo từng câu.</small></details>':'')+(full.seenSkills?.length?'<p class="ec700vs-muted">Xuất hiện trong học liệu '+E(full.seenSkills.join(', '))+' (không tự gán nghĩa ngữ cảnh).</p>':'')+(full.untranslatedRefs?.length?'<p class="ec700vs-muted">Học liệu phát âm chưa có nghĩa riêng: '+E(full.untranslatedRefs.join(' · '))+'</p>':'')+(!e.general&&singleKey(e.key)?'<button type="button" data-single-open="'+E(e.key)+'">Xem thêm nghĩa từ đơn mở →</button>':'');
 }catch(err){if(!details.isConnected)return;delete details.dataset.loaded;body.innerHTML='<p>'+E(err.message)+'</p><button type="button" data-detail-retry>Thử lại</button>';body.querySelector('[data-detail-retry]').onclick=()=>openDetail(details,e)}
}

// Cambridge-style typeahead on the local dictionaries. Common learner words first,
// then the original TOEIC vocabulary and the open alphabet shard; never external requests.
const commonWords=('a an and are about after all also any apple ask at again always around answer away able address agree apply appointment available '+ 
'b be been being book business back bad bag bank before begin best big both boy bring buy break build busy better between bill because become by '+
'c can could come call car carry change child city close company course customer cat chair check choose clean cost create cover country '+
'd do does did day dear dog door down drink drive duty desk deal date decide doctor during different direct delivery develop '+
'e eat each early easy evening end enjoy enough even every event example email employee expense experience explain education '+
'f for from find first food friend family feel fine free five form follow full future fast face fact finish firm floor feel '+
'g go good get give great group girl green game garden general gift glad goal grow guide '+
'h hi hello have help happy home house how he her his here him has had hand head high hope hold hour hard health hear hotel history holiday happen human half heart hire '+
'i I in is it its if into idea important information invite interest improve issue include increase industry interview invoice item inside '+
'j just job join journey January July June judge junior jacket jeans juice '+
'k know keep kind key kitchen kid king knock knowledge kilometer '+
'l like love look last late learn leave let life light line little long live lunch listen large local list letter lesson level '+
'm me my make man many may meet morning mother more most much money month move music must main mean manager market meeting mail minute '+
'n no not now new next nice name night need near never number note news notice network north '+
'o of on or one our out over old open only other order office offer often once own outside opportunity '+
'p please people person place play point put part pay price plan phone paper party parent past present purchase prepare problem product project provide public possible policy '+
'q question quick quite quiet quality quarter queue quote quit qualify quantity '+
'r read right run room road rain red really remember return receive report request review result reason record reply rent restaurant reserve repair '+
's see say she so some such same school small start stop study speak sit stand stay still soon send shop show service support sale schedule sign supply staff '+
't the to this that these those they them there then time take thank think today tomorrow talk tell try two three train travel table team test teach teacher transport '+
'u up us use under until understand useful usual unit university uncle update urgent user unable unique '+
'v very visit view voice video value various valid vehicle vendor vacation visa volume village verify '+
'w we what where when why who will would which with work world water write word way want wait walk woman watch week welcome window well white wrong workshop '+
'x x-ray xylophone xenon xerox y yes you your year yesterday young yet yellow yard yield youth '+
'z zero zone zoo zip zebra zinc zoom').toLowerCase().split(/\s+/);
const commonRank=new Map();for(const w of commonWords)if((w.length>1||w==='a'||w==='i')&&!commonRank.has(w))commonRank.set(w,commonRank.size);
const SUGGEST_LIMIT=12;
async function prefixSuggestions(query,scope,pos){
 const q=norm(query);if(!q||q.length>80||!/^[a-z]+(?:[-' ][a-z]*)*$/.test(q))return [];
 const single=singleKey(q),matches=new Map();
 const add=(key,display,senses,seen=0,general=false)=>{
  if(!key.startsWith(q)||!senses.some(s=>posMatch(s,pos)))return;
  if(single&&!singleKey(key))return;
  const labels=[...new Set(senses.filter(s=>posMatch(s,pos)).flatMap(s=>posKinds(s.pos)))].map(k=>posLabels[k]);
  const rank=key===q&&q.length>1?-1:commonRank.has(key)?commonRank.get(key):100000;
  const item={key,display,labels,rank,seen,general};
  const old=matches.get(key);if(!old||old.general&&!general)matches.set(key,item);
 };
 if(scope!=='single')for(const e of db.entries)if(e.key.startsWith(q)&&allowed(e,scope))add(e.key,e.display,e.senses,e.seenIn?.length||0);
 if(single&&(scope==='single'||scope==='all')){
  try{const data=await basicShard(single[0]);for(const key of Object.keys(data)){
   if(!key.startsWith(q)||matches.has(key))continue;
   const e=basicRow(key,data[key]);if(e)add(key,key,e.senses,0,true)
  }}catch{/* Core suggestions still work even if open shard is temporarily unavailable. */}
 }
 return [...matches.values()].sort((a,b)=>a.rank-b.rank||b.seen-a.seen||Number(a.general)-Number(b.general)||a.key.length-b.key.length||a.key.localeCompare(b.key,'en')).slice(0,SUGGEST_LIMIT);
}
let suggestions=[],suggestActive=-1,suggestSerial=0,suggestTimer=null,suggestTyping=false;
function clearSuggestions(){
 suggestSerial++;clearTimeout(suggestTimer);suggestTimer=null;suggestions=[];suggestActive=-1;suggestTyping=false;
 const input=$('ec700vs-input'),box=$('ec700vs-suggestions');if(box){box.hidden=true;box.textContent=''}if(input){input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')}
}
function setSuggestActive(i){
 suggestActive=i;const options=$('ec700vs-suggestions').querySelectorAll('[role=option]');
 options.forEach((el,n)=>el.setAttribute('aria-selected',String(n===i)));
 const input=$('ec700vs-input');if(i>=0&&options[i]){input.setAttribute('aria-activedescendant',options[i].id);options[i].scrollIntoView({block:'nearest'})}else input.removeAttribute('aria-activedescendant');
}
function commitSuggestion(i,keyboard=false){
 const item=suggestions[i];if(!item)return;
 const input=$('ec700vs-input');input.value=item.key;clearSuggestions();clearTimeout(inputTimer);page=0;render();
 if(keyboard)input.focus();else input.blur();
}
function scheduleSuggestions(){
 clearSuggestions();const input=$('ec700vs-input'),q=input.value,scope=$('ec700vs-scope').value,pos=$('ec700vs-pos').value;
 if(!db||mode!=='search'||!norm(q)||!/^[a-z]+(?:[-' ][a-z]*)*$/i.test(norm(q)))return;
 suggestTyping=true;const gen=++suggestSerial;
 suggestTimer=setTimeout(async()=>{
  const matches=await prefixSuggestions(q,scope,pos);
  if(gen!==suggestSerial||!suggestTyping||!dialog?.open||input.value!==q||$('ec700vs-scope').value!==scope||$('ec700vs-pos').value!==pos)return;
  if(!matches.length)return;
  suggestions=matches;const box=$('ec700vs-suggestions'),k=norm(q);
  box.innerHTML=matches.map((m,i)=>'<button type="button" role="option" aria-selected="false" tabindex="-1" id="ec700vs-option-'+i+'" data-suggest-index="'+i+'"><span lang="en"><b>'+E(m.key.slice(0,k.length))+'</b>'+E(m.key.slice(k.length))+'</span><small>'+E(m.labels.slice(0,2).join(' · '))+'</small></button>').join('');
  box.hidden=false;input.setAttribute('aria-expanded','true');
 },65);
}

let renderSerial=0;
async function render(){
 const status=$('ec700vs-status'),list=$('ec700vs-list'),q=$('ec700vs-input').value,scope=$('ec700vs-scope').value,pos=$('ec700vs-pos').value,gen=++renderSerial;
 if(!db)return;
 let found=scope==='single'?[]:search(q,scope,pos),singleError='';
 if(scope==='single'&&!singleKey(q)){
  list.innerHTML='<p>Nhập một từ đơn tiếng Anh, hoặc chữ cái đầu để duyệt kho từ đơn. Ví dụ: hello, apple, work.</p>';status.textContent='Kho từ đơn Anh–Việt · '+fmt(SINGLE_COUNT)+' từ';$('ec700vs-page').textContent='';$('ec700vs-prev').disabled=$('ec700vs-next').disabled=true;rows=[];return;
 }
 if(singleKey(q)&&(scope==='single'||(scope==='all'&&!found.some(r=>r.rank===0)))){
  status.textContent='Đang tra từ đơn Anh–Việt…';list.innerHTML='<p>Đang tải nhóm từ đơn…</p>';
  try{found=await exactSingleFirst(found,q,scope,pos)}catch(err){singleError=err.message}
  if(gen!==renderSerial||!dialog.open||$('ec700vs-input').value!==q||$('ec700vs-scope').value!==scope||$('ec700vs-pos').value!==pos)return;
 }
 if(scope==='all'&&singleKey(q)&&found.some(r=>r.rank<=2&&singleKey(r.e.key)))found=found.filter(r=>r.rank<=2&&singleKey(r.e.key));
 rows=found;const pages=Math.max(1,Math.ceil(rows.length/SIZE));page=Math.max(0,Math.min(page,pages-1));
 const noExact=singleKey(q)&&(scope==='all'||scope==='single')&&!rows.some(r=>r.rank<=2);
 status.textContent=singleError?singleError:noExact&&pos!=='all'?'Không có nghĩa chính xác phù hợp từ loại đã chọn; thử Tất cả từ loại. Các mục bên dưới chỉ là gợi ý.':noExact&&rows.length?'Chưa có nghĩa chính xác; các mục bên dưới chỉ là gợi ý gần đúng.':fmt(rows.length)+' mục phù hợp · '+(scope==='single'?fmt(SINGLE_COUNT)+' từ đơn mở (tối đa 240 kết quả tiền tố)':fmt(db.stats.headwords)+' mục TOEIC + '+fmt(SINGLE_COUNT)+' từ đơn mở khi tra chính xác');
 $('ec700vs-page').textContent='Trang '+(page+1)+' / '+pages;$('ec700vs-prev').disabled=page===0;$('ec700vs-next').disabled=page>=pages-1;
 if(!rows.length){list.innerHTML='<p>'+(singleError?E(singleError)+' ':'')+'Chưa có mục từ phù hợp trong kho. Anh thử dạng gốc, một phần cụm từ hoặc nghĩa tiếng Việt. Không tự đoán nghĩa.</p>';return}
 list.innerHTML=rows.slice(page*SIZE,page*SIZE+SIZE).map(({e,alias},i)=>{
  const shown=visibleSenses(e,pos),means=[...new Set(shown.map(({s})=>s.vi))],labels=[...new Set(shown.flatMap(({s})=>posKinds(s.pos)))].map(k=>posLabels[k]);return '<details class="ec700vs-entry" data-row="'+(page*SIZE+i)+'"><summary><span class="ec700vs-term" lang="en">'+E(e.display)+'</span><span class="ec700vs-count">'+shown.length+' nghĩa'+(alias?' · dạng gốc':'')+(e.general?' · từ điển mở':'')+'</span><span class="ec700vs-pos-badges">'+E(labels.join(' · '))+'</span><span class="ec700vs-preview">'+E(means.slice(0,2).join(' · '))+(means.length>2?' …':'')+'</span></summary><div class="ec700vs-body"></div></details>';
 }).join('');
 const exact=rows[0]?.rank<=2&&mode==='search'&&norm(q);
 if(exact&&page===0){const item=list.querySelector('details');if(item){openDetail(item,rows[0].e);item.open=true}}
}
function switchTab(tab){
 clearSuggestions();mode=tab;page=0;for(const b of dialog.querySelectorAll('[data-vocab-tab]')){const active=b.dataset.vocabTab===tab;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1}
 if(tab==='browse')$('ec700vs-input').value='';render();$('ec700vs-input').focus();
}
function create(){
 if(dialog)return dialog;
 ensureCss();
 dialog=document.createElement('dialog');dialog.id='ec700-vocab-search';dialog.className='ec700vs-dialog';dialog.setAttribute('aria-labelledby','ec700vs-title');
 dialog.innerHTML='<div class="ec700vs-head"><h2 id="ec700vs-title">Tra từ tiếng Anh</h2><button type="button" id="ec700vs-close" aria-label="Đóng tra từ">✕</button></div><div class="ec700vs-tabs" role="tablist" aria-label="Chế độ tra từ"><button type="button" role="tab" aria-selected="true" aria-controls="ec700vs-panel" data-vocab-tab="search">Tra từ</button><button type="button" role="tab" aria-selected="false" aria-controls="ec700vs-panel" tabindex="-1" data-vocab-tab="browse">Từ vựng</button></div><section id="ec700vs-panel" role="tabpanel"><label for="ec700vs-input">Tìm từ, cụm từ hoặc nghĩa tiếng Việt</label><div class="ec700vs-combo"><input id="ec700vs-input" type="search" role="combobox" aria-autocomplete="list" aria-controls="ec700vs-suggestions" aria-expanded="false" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="120" placeholder="Ví dụ: hello, apple, workshop, produce"><div id="ec700vs-suggestions" role="listbox" aria-label="Gợi ý từ vựng" hidden></div></div><label for="ec700vs-scope">Kho từ</label><select id="ec700vs-scope"><option value="all">Tất cả (ưu tiên từ đơn chính xác)</option></select><label for="ec700vs-pos">Từ loại</label><select id="ec700vs-pos"><option value="all">Tất cả từ loại</option><option value="n">Danh từ</option><option value="v">Động từ</option><option value="adj">Tính từ</option><option value="adv">Trạng từ</option><option value="prep">Giới từ</option><option value="conj">Liên từ</option><option value="pron">Đại từ</option><option value="det">Từ hạn định</option><option value="part">Phân từ</option><option value="intj">Thán từ</option><option value="art">Mạo từ</option><option value="num">Số từ</option><option value="phrase">Cụm từ</option><option value="other">Khác</option><option value="unknown">Chưa xác định từ loại</option></select><p id="ec700vs-status" role="status" aria-live="polite">Đang tải kho từ vựng…</p><div id="ec700vs-list"></div><div class="ec700vs-pages"><button id="ec700vs-prev" type="button" disabled>← Trước</button><span id="ec700vs-page"></span><button id="ec700vs-next" type="button" disabled>Tiếp →</button></div><p id="ec700vs-action-status" class="ec700vs-muted" aria-live="polite"></p><p class="ec700vs-muted">Kho TOEIC biên soạn + tra từ đơn Anh–Việt mở. Không dùng trợ giúp khi thi. <a href="' +E(new URL('ATTRIBUTION.html',singleRoot).href)+ '" target="_blank" rel="noopener noreferrer">Nguồn từ điển mở</a>.</p><p class="ec700vs-muted"><a href="https://dauenglish.com/tai-lieu-toeic/tu-vung-toeic-2027" target="_blank" rel="noopener noreferrer">Tham khảo từ TOEIC Đậu English ↗</a> · <a href="https://dauenglish.com/vocabulary/hoc" target="_blank" rel="noopener noreferrer">Mở phòng từ vựng Đậu English ↗</a> (tab riêng, không đồng bộ dữ liệu).</p><button type="button" id="ec700vs-original" hidden>Tra theo từ điển cũ</button></section>';
 document.body.append(dialog);
 $('ec700vs-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{renderSerial++;clearTimeout(inputTimer);clearSuggestions();if(ownPronunciation){window.EC240Dictionary?.stop?.();ownPronunciation=false}priorFocus?.focus?.()});
 dialog.querySelectorAll('[data-vocab-tab]').forEach(b=>{b.onclick=()=>switchTab(b.dataset.vocabTab);b.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();switchTab(mode==='search'?'browse':'search');dialog.querySelector('[aria-selected=true]').focus()}}});
 const input=$('ec700vs-input'),box=$('ec700vs-suggestions');
 input.oninput=e=>{renderSerial++;clearTimeout(inputTimer);if(e.isComposing){clearSuggestions();return}scheduleSuggestions();inputTimer=setTimeout(()=>{page=0;render()},100)};
 input.addEventListener('compositionend',()=>{scheduleSuggestions();clearTimeout(inputTimer);inputTimer=setTimeout(()=>{page=0;render()},100)});
 input.onkeydown=e=>{
  if((e.key==='ArrowDown'||e.key==='ArrowUp')&&suggestions.length){e.preventDefault();const n=suggestions.length;setSuggestActive(suggestActive<0?(e.key==='ArrowDown'?0:n-1):(suggestActive+(e.key==='ArrowDown'?1:n-1))%n);return}
  if(e.key==='Enter'){e.preventDefault();if(suggestActive>=0){commitSuggestion(suggestActive,true);return}clearSuggestions();clearTimeout(inputTimer);page=0;render();return}
  if(e.key==='Escape'&&!box.hidden){e.preventDefault();e.stopPropagation();clearSuggestions();return}
  if(e.key==='Tab')clearSuggestions();
 };
 box.addEventListener('mousedown',e=>{if(e.target.closest('[data-suggest-index]'))e.preventDefault()});
 box.addEventListener('click',e=>{let b=e.target.closest('[data-suggest-index]');if(b)commitSuggestion(Number(b.dataset.suggestIndex))});
 dialog.addEventListener('pointerdown',e=>{if(!e.target.closest('.ec700vs-combo'))clearSuggestions()});
 $('ec700vs-scope').onchange=$('ec700vs-pos').onchange=()=>{clearSuggestions();page=0;render()};

 $('ec700vs-prev').onclick=()=>{page--;render();$('ec700vs-input').focus()};
 $('ec700vs-next').onclick=()=>{page++;render();$('ec700vs-input').focus()};
 $('ec700vs-original').onclick=()=>{const w=$('ec700vs-input').value;dialog.close();legacy?.(w)};
 $('ec700vs-list').addEventListener('toggle',e=>{const item=e.target;if(item.matches?.('.ec700vs-entry')&&item.open){const r=rows[+item.dataset.row];if(r)openDetail(item,r.e)}},true);
 $('ec700vs-list').addEventListener('click',async e=>{
  const single=e.target.closest('[data-single-open]');if(single){$('ec700vs-input').value=single.dataset.singleOpen;$('ec700vs-scope').value='single';$('ec700vs-pos').value='all';page=0;render();return}const rel=e.target.closest('[data-related-term]');if(rel){$('ec700vs-input').value=rel.dataset.relatedTerm;$('ec700vs-scope').value='all';$('ec700vs-pos').value='all';page=0;render();return}const b=e.target.closest('[data-vocab-say],[data-vocab-save],[data-vocab-basket]');if(!b)return;const entry=b.closest('[data-row]'),r=entry._full;if(!r)return;const i=+(b.dataset.sense??b.dataset.vocabSave??b.dataset.vocabBasket),s=r.senses[i],status=$('ec700vs-action-status');if(!s)return;
  b.disabled=true;try{if(b.dataset.vocabBasket!==undefined){status.textContent=basketNotice(r,s);return}const d=await lib(),v=srsRow(r,s);if(b.dataset.vocabSay){ownPronunciation=true;d.say(v,b.dataset.vocabSay,status)}else{status.textContent=srsNotice(d,v)}}catch(err){status.textContent=err.message}finally{b.disabled=false}
 });
 return dialog;
}
function fillScope(){
 if($('ec700vs-scope').options.length>1)return;
 const sc=$('ec700vs-scope'),items=[['single','Kho từ đơn Anh–Việt (nguồn mở)'],['course','Giáo trình 120 buổi'],['lr','TOEIC Listening–Reading'],['Kho gốc','Kho gốc V25'],['Từ điển chi tiết','Từ điển chi tiết & họ từ'],['Giao tiếp','Cụm từ giao tiếp'],['Kỹ thuật','Tiếng Anh kỹ thuật'],['Phát âm','Phát âm'],['Kỹ năng','Nói, viết & nghe nhanh'],['Bài luyện','Bài luyện khác']];
 for(let i=1;i<=db.stats.releasedExams;i++){const id='LR'+String(i).padStart(2,'0');items.push([id,id+' · từ trong đề'])}
 for(const [v,label] of items){const o=document.createElement('option');o.value=v;o.textContent=label;sc.append(o)}
}
async function open({term='',ensure,legacyLookup,browse=false}={}){
 dismissQuick();helper=ensure||helper;legacy=legacyLookup||legacy;const d=create(),gen=++openGeneration;
 priorFocus=document.activeElement;if(!d.open)d.showModal();
 clearSuggestions();mode=browse?'browse':'search';page=0;$('ec700vs-input').value=String(term||'').slice(0,120);$('ec700vs-scope').value='all';$('ec700vs-pos').value='all';
 for(const b of d.querySelectorAll('[data-vocab-tab]')){const active=b.dataset.vocabTab===mode;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1}
 $('ec700vs-status').textContent='Đang tải kho từ vựng…';$('ec700vs-original').hidden=true;$('ec700vs-action-status').textContent='';$('ec700vs-input').focus();
 try{await load();if(gen!==openGeneration||!d.open)return;fillScope();render();if($('ec700vs-input').value!==String(term||'').slice(0,120))scheduleSuggestions()}catch(e){if(gen!==openGeneration)return;$('ec700vs-list').textContent='';$('ec700vs-status').textContent=e.message;$('ec700vs-original').hidden=!legacy}
}
let quickPanel=null,quickGeneration=0,quickEntry=null,quickAnchor=null,quickTerm='',quickScrollX=0,quickScrollY=0;
function ensureCss(){if(document.querySelector('link[data-ec700-vocab-css]'))return;const link=document.createElement('link');link.rel='stylesheet';link.dataset.ec700VocabCss='1';link.href=new URL('v700/vocab-search.css?v=__CSS_HASH__',root);document.head.append(link)}
function dismissQuick(){quickGeneration++;if(quickPanel)quickPanel.hidden=true;quickEntry=null;if(ownPronunciation){window.EC240Dictionary?.stop?.();ownPronunciation=false}}
function positionQuick(){
 if(!quickPanel||quickPanel.hidden)return;
 const vv=window.visualViewport, vx=vv?.offsetLeft||0,vy=vv?.offsetTop||0,vw=vv?.width||innerWidth,vh=vv?.height||innerHeight;
 const right=vx+vw,bottom=vy+vh,pad=8,gap=9;
 const r=quickAnchor||{left:vx+vw/2,right:vx+vw/2,top:vy+vh/2,bottom:vy+vh/2};
 const above=Math.max(0,r.top-vy-gap-pad),below=Math.max(0,bottom-r.bottom-gap-pad);
 quickPanel.style.width=Math.min(304,Math.max(160,vw-pad*2))+'px';
 quickPanel.style.maxHeight=Math.max(120,Math.min(vh*.66,Math.max(above,below)))+'px';
 const h=quickPanel.offsetHeight,w=quickPanel.offsetWidth;
 const center=(r.left+r.right)/2;
 const x=Math.max(vx+pad,Math.min(center-w/2,right-w-pad));
 const y=above>=h||above>=below?r.top-gap-h:r.bottom+gap;
 quickPanel.style.left=x+'px';quickPanel.style.top=Math.max(vy+pad,Math.min(y,bottom-h-pad))+'px';
}
function quickSenseActions(full,i){
 const s=Number.isInteger(i)?full.senses[i]:null;
 if(!s)return '<p class="ec700q-note ec700vs-muted">Chọn nghĩa rồi nghe hoặc lưu đúng nghĩa đó.</p>';
 const ipa=[...(s.ipa||[]),...(s.ipaUS||[]).map(x=>'US '+x),...(s.ipaUK||[]).map(x=>'UK '+x)].join(' · '),audio=s.audio||{};
 return (ipa?'<p class="ec700q-ipa">'+E(ipa)+'</p>':'')+'<div class="ec700vs-actions"><button type="button" data-vocab-say="en-US" data-sense="'+i+'">🔊 US'+(audio.audioUS?.length?' · MP3':'')+'</button><button type="button" data-vocab-say="en-GB" data-sense="'+i+'">🔊 UK'+(audio.audioUK?.length?' · MP3':'')+'</button><button type="button" data-vocab-save="'+i+'">+ Lưu SRS</button><button type="button" data-vocab-basket="'+i+'">+ Giỏ từ</button></div>'+(!audio.audioUS?.length&&!audio.audioUK?.length&&!audio.audio?.length&&full.senses.length>1?'<p class="ec700q-note ec700vs-muted">Giọng thiết bị có thể không phân biệt âm theo nghĩa.</p>':'');
}
function selectQuickSense(i){
 if(!quickEntry)return;
 const host=$('ec700q-actions');if(!host)return;
 host.innerHTML=quickSenseActions(quickEntry,i);$('ec700q-status').textContent='';positionQuick();
}
function makeQuick(){
 if(quickPanel)return quickPanel;ensureCss();quickPanel=document.createElement('section');quickPanel.id='ec700-quick';quickPanel.hidden=true;quickPanel.setAttribute('role','region');quickPanel.setAttribute('aria-label','Tra nghĩa nhanh');
 quickPanel.innerHTML='<div class="ec700q-head"><div><small>TRA NHANH · EN–VI</small><h2 id="ec700q-title"></h2></div><button type="button" id="ec700q-close" aria-label="Đóng tra nhanh">✕</button></div><div id="ec700q-body" aria-live="polite"></div><div class="ec700q-foot"><button type="button" id="ec700q-more">Tra đầy đủ · thêm từ →</button><span id="ec700q-status" aria-live="polite"></span></div>';
 document.body.append(quickPanel);quickPanel.addEventListener('toggle',e=>{if(e.target.id==='ec700q-details')positionQuick()},true);
 $('ec700q-close').onclick=dismissQuick;
 $('ec700q-more').onclick=()=>open({term:quickTerm});
 quickPanel.addEventListener('change',e=>{if(e.target.id==='ec700q-sense')selectQuickSense(e.target.value===''?null:Number(e.target.value))});
 quickPanel.addEventListener('click',async ev=>{
  const b=ev.target.closest('button');if(!b)return;
  const related=b.dataset.relatedTerm||b.dataset.quickTerm;
  if(related){quick({term:related,rect:quickAnchor});return}
  if(!quickEntry)return;
  if(b.dataset.quickDetails!==undefined){const det=$('ec700q-details');if(det)det.open=!det.open;return}
  if(!b.matches('[data-vocab-save],[data-vocab-say],[data-vocab-basket]'))return;
  const i=+(b.dataset.sense??b.dataset.vocabSave??b.dataset.vocabBasket),s=quickEntry.senses[i];if(!s)return;
  const status=$('ec700q-status');b.disabled=true;try{if(b.dataset.vocabBasket!==undefined){status.textContent=basketNotice(quickEntry,s);return}const d=await lib(),v=srsRow(quickEntry,s);
   if(b.dataset.vocabSay){ownPronunciation=true;d.say(v,b.dataset.vocabSay,status)}else status.textContent=srsNotice(d,v);
  }catch(e){status.textContent=e.message}finally{b.disabled=false}
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!quickPanel.hidden)dismissQuick()});
 window.addEventListener('resize',positionQuick);window.visualViewport?.addEventListener('resize',positionQuick);window.addEventListener('scroll',()=>{if(quickPanel&&!quickPanel.hidden&&Math.max(Math.abs(scrollX-quickScrollX),Math.abs(scrollY-quickScrollY))>30)dismissQuick()},{passive:true});
 return quickPanel;
}
function quickChoices(term,rows){
 const tokens=norm(term).split(' ').filter(Boolean),seen=new Set(),list=[];
 for(const token of tokens){const first=search(token,'all')[0];if(first?.rank<=2&&!seen.has(first.e.key)){seen.add(first.e.key);list.push(first.e)}if(list.length>=8)break}
 if(!list.length)for(const {e} of rows.slice(0,5)){if(!seen.has(e.key)){seen.add(e.key);list.push(e)}}
 return '<p>Chưa có nghĩa chính xác cho cả từ/cụm từ này trong kho. Không tự đoán nghĩa theo câu.</p>'+(list.length?'<h3>Tra từng từ hoặc mục gần nhất</h3><div class="ec700q-related">'+list.map(e=>'<button type="button" data-quick-term="'+E(e.key)+'"><strong>'+E(e.display)+'</strong><span>'+E(e.senses[0].vi)+'</span></button>').join('')+'</div>':'<p>Thử chọn lại hoặc mở Tra toàn bộ từ điển.</p>');
}
async function quick({term='',rect,ensure,legacyLookup}={}){
 const t=String(term).trim().slice(0,120);if(!t||dialog?.open)return;
 helper=ensure||helper;legacy=legacyLookup||legacy;quickTerm=t;quickAnchor=rect||quickAnchor;quickScrollX=scrollX;quickScrollY=scrollY;const panel=makeQuick(),gen=++quickGeneration;quickEntry=null;
 $('ec700q-title').textContent=t;$('ec700q-body').textContent='Đang tra nghĩa trong kho…';$('ec700q-status').textContent='';panel.hidden=false;positionQuick();
 try{
  await load();if(gen!==quickGeneration||panel.hidden)return;
  let matches=search(t,'all');if(singleKey(t)&&!matches.some(r=>r.rank===0)){matches=await exactSingleFirst(matches,t,'all','all');if(gen!==quickGeneration||panel.hidden)return}
  const hit=matches[0];
  if(!hit||hit.rank>2){$('ec700q-body').innerHTML=quickChoices(t,matches);positionQuick();return}
  const entry=hit.e;
  const shown=entry.general?entry.senses.filter((s,i,a)=>a.findIndex(x=>x.pos===s.pos)===i).slice(0,7):entry.senses;const summary=shown.map((s,i)=>'<div class="ec700q-meaning"><span>'+E(posName(s.pos))+(s.pos?' · '+E(s.pos):'')+'</span><b>'+E(s.vi)+'</b></div>').join('');
  $('ec700q-body').innerHTML=(hit.alias?'<p class="ec700q-base">Dạng gốc: <strong>'+E(entry.display)+'</strong></p>':'')+summary+(entry.general?basicSource(entry):'<p class="ec700vs-muted ec700q-note">Chọn nghĩa hợp ngữ cảnh.</p>')+'<div id="ec700q-detail"></div>';
  positionQuick();
  const full=await loadDetail(entry);if(gen!==quickGeneration||panel.hidden)return;quickEntry=full;
  const detail=$('ec700q-detail');
  const picker=full.senses.length>1?'<label class="ec700q-select" for="ec700q-sense">Chọn nghĩa để nghe và lưu</label><select id="ec700q-sense"><option value="" selected disabled>Chọn một nghĩa</option>'+full.senses.map((s,i)=>'<option value="'+i+'">'+E(posName(s.pos)+' · '+s.vi)+'</option>').join('')+'</select>':'';
  detail.innerHTML=picker+'<div id="ec700q-actions">'+quickSenseActions(full,full.senses.length===1?0:null)+'</div><details id="ec700q-details"><summary>Ví dụ · cụm từ · họ từ (chọn nghĩa)</summary>'+full.senses.map((s,i)=>renderSense(full,s,i)).join('')+'</details>';
  positionQuick();
 }catch(e){if(gen===quickGeneration&&!panel.hidden){$('ec700q-status').textContent=e.message;positionQuick()}}
}

window.EC700VocabSearch={open,load,quick,dismissQuick};
})();
