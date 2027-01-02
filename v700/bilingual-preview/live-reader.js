'use strict';
/* Private pack format: ZIP stored entries only, manifest describes local content.
 * No network reads/writes. All archive content rendered as text or checked image/audio blob.
 */
const $=id=>document.getElementById(id);
const MAX=512*1024*1024, encoder=new TextDecoder('utf-8',{fatal:true});
const crcTable=Uint32Array.from({length:256},(_,x)=>{for(let k=0;k<8;k++)x=x&1?0xedb88320^(x>>>1):x>>>1;return x>>>0});
function crc(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
async function slice(file,a,b){if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<a||b>file.size)throw Error('Vị trí tệp không hợp lệ');return new Uint8Array(await file.slice(a,b).arrayBuffer())}
function view(b){return new DataView(b.buffer,b.byteOffset,b.byteLength)}
async function openZip(file){
 if(file.size<22||file.size>MAX)throw Error('Kích thước gói không hợp lệ (tối đa 512 MB).');
 const start=Math.max(0,file.size-65557),tail=await slice(file,start,file.size),v=view(tail);let e=-1;
 for(let i=tail.length-22;i>=0;i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===tail.length){e=i;break}
 if(e<0||v.getUint16(e+4,true)||v.getUint16(e+6,true))throw Error('Không tìm thấy ZIP một phần.');
 const n=v.getUint16(e+10,true),size=v.getUint32(e+12,true),off=v.getUint32(e+16,true);
 if(!n||n>1000||n!==v.getUint16(e+8,true)||size>2e6||off+size>start+e)throw Error('Danh mục ZIP không hợp lệ.');
 const raw=await slice(file,off,off+size),d=view(raw),entries=new Map();let p=0;
 for(let k=0;k<n;k++){
  if(p+46>raw.length||d.getUint32(p,true)!==0x02014b50)throw Error('Danh mục bị hỏng.');
  const flags=d.getUint16(p+8,true),method=d.getUint16(p+10,true),checksum=d.getUint32(p+16,true),compressed=d.getUint32(p+20,true),len=d.getUint32(p+24,true),nm=d.getUint16(p+28,true),ex=d.getUint16(p+30,true),cm=d.getUint16(p+32,true),local=d.getUint32(p+42,true),end=p+46+nm+ex+cm;
  if(end>raw.length||flags&1||method!==0||len!==compressed||local+30>off||len>32e6)throw Error('Gói không đúng định dạng cá nhân (ZIP stored).');
  const name=encoder.decode(raw.slice(p+46,p+46+nm));
  if(!/^(manifest\.json|pages\/\d{3}\.jpg|tracks\/\d{2}-\d{2}\.mp3|ocr\/\d{3}\.txt)$/.test(name)||entries.has(name))throw Error('Tên tệp không hợp lệ trong gói.');
  entries.set(name,{local,len,checksum});p=end;
 }
 if(p!==raw.length)throw Error('Danh mục ZIP có dữ liệu thừa.');
 return {file,entries,async read(name){
  const z=entries.get(name);if(!z)throw Error('Thiếu tệp: '+name);
  const h=await slice(file,z.local,z.local+30),q=view(h);
  if(q.getUint32(0,true)!==0x04034b50||q.getUint16(8,true)!==0)throw Error('Tệp ZIP bị hỏng.');
  const nn=q.getUint16(26,true),ee=q.getUint16(28,true),a=z.local+30+nn+ee;
  if(a+z.len>off||encoder.decode(await slice(file,z.local+30,z.local+30+nn))!==name)throw Error('Tên hoặc vị trí tệp bị hỏng.');
  const bytes=await slice(file,a,a+z.len);if(crc(bytes)!==z.checksum)throw Error('CRC sai: '+name);return bytes;
 }};
}
const isInt=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
function checkManifest(m,z){
 if(m?.format!=='toeic-personal-v1'||!/^prep-[a-f0-9]{16}$/.test(m.id)||typeof m.title!=='string'||m.title.length>100||!isInt(m.pageCount,1,600)||!Array.isArray(m.pages)||m.pages.length!==m.pageCount||!Array.isArray(m.chapters)||!Array.isArray(m.tracks)||!Array.isArray(m.keyPages))throw Error('Manifest gói không hợp lệ.');
 const seen=new Set(),trackSet=new Set();
 for(let i=0;i<m.pages.length;i++){let p=m.pages[i], stem=String(i+1).padStart(3,'0');if(p.num!==i+1||p.image!=='pages/'+stem+'.jpg'||!z.entries.has(p.image)||p.ocr!=='ocr/'+stem+'.txt'||!z.entries.has(p.ocr)||typeof p.label!=='string'||p.label.length>30||!Array.isArray(p.tracks))throw Error('Trang không hợp lệ: '+(i+1))}
 for(const t of m.tracks){if(!/^\d{2}-\d{2}$/.test(t.id)||t.path!=='tracks/'+t.id+'.mp3'||!z.entries.has(t.path)||trackSet.has(t.id)||(t.label!==undefined&&(typeof t.label!=='string'||t.label.length>100)))throw Error('Track không hợp lệ.');trackSet.add(t.id)}
 for(const p of m.pages)if(p.tracks.some(t=>!trackSet.has(t)))throw Error('Trang chứa track không có trong gói.');
 for(const c of m.chapters){if(typeof c.title!=='string'||c.title.length>150||!isInt(c.start,1,m.pageCount)||!isInt(c.end,c.start,m.pageCount)||seen.has(c.start)||!['listening','reading','other','answers'].includes(c.kind)||!isInt(c.unit,0,12))throw Error('Bài học không hợp lệ.');seen.add(c.start)}
 if(m.chapters.some((c,i)=>i>0&&c.start<=m.chapters[i-1].end)||m.keyPages.some(n=>!isInt(n,1,m.pageCount))||new Set(m.keyPages).size!==m.keyPages.length)throw Error('Khoảng trang không hợp lệ.');
 if(m.questionSets!==undefined){
 if(!Array.isArray(m.questionSets)||m.questionSets.length>20)throw Error('Danh sách đề không hợp lệ.');
 let sets=new Set();
 for(const t of m.questionSets){
  if(!/^[a-zA-Z0-9_-]{1,30}$/.test(t.id)||sets.has(t.id)||typeof t.title!=='string'||t.title.length>100||!Array.isArray(t.items)||!t.items.length||t.items.length>200)throw Error('Đề không hợp lệ');sets.add(t.id);let qs=new Set();
  for(const q of t.items){let expected=q.q<=6?1:q.q<=31?2:q.q<=70?3:q.q<=100?4:q.q<=130?5:q.q<=146?6:7;
   if(!isInt(q.q,1,200)||qs.has(q.q)||q.part!==expected||!isInt(q.page,1,m.pageCount)||q.choices!==(q.part===2?3:4)||(q.contextPage!==undefined&&(!isInt(q.contextPage,1,m.pageCount)||q.contextPage>=q.page))||(q.track!==undefined&&!trackSet.has(q.track))||(q.key!==undefined&&(!['A','B','C','D'].slice(0,q.choices).includes(q.key)||!isInt(q.keyPage,1,m.pageCount)||!m.keyPages.includes(q.keyPage))))throw Error('Câu không hợp lệ trong '+t.id);
   qs.add(q.q);
  }
  if(t.items.some((q,i)=>i>0&&q.q!==t.items[i-1].q+1))throw Error('Câu không theo thứ tự');
 }
}
if(m.wordSets!==undefined){
 if(!Array.isArray(m.wordSets)||m.wordSets.length>60)throw Error('Kho từ vựng không hợp lệ.');
 let ids=new Set();for(const l of m.wordSets){
  if(!/^[a-zA-Z0-9_-]{1,30}$/.test(l.id)||ids.has(l.id)||typeof l.title!=='string'||l.title.length>130||!Array.isArray(l.words)||!l.words.length||l.words.length>50||(l.track!==undefined&&!trackSet.has(l.track)))throw Error('Bài học từ không hợp lệ');ids.add(l.id);
  let terms=new Set();for(const w of l.words){if(typeof w.term!=='string'||!w.term.trim()||w.term.length>100||terms.has(w.term.toLowerCase())||typeof w.pos!=='string'||w.pos.length>50||typeof w.definition!=='string'||!w.definition.trim()||w.definition.length>600||!isInt(w.page,1,m.pageCount))throw Error('Từ vựng không hợp lệ');terms.add(w.term.toLowerCase())}
 }
}
return m;
}
async function loadPack(file){const z=await openZip(file),m=checkManifest(JSON.parse(encoder.decode(await z.read('manifest.json'))),z);return {z,m}}
const DB='toeic-personal-preparation-v1';
let db;
async function getDB(){
 if(db)return db;return new Promise((ok,no)=>{let r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('packs',{keyPath:'id'});r.result.createObjectStore('work',{keyPath:'id'})};r.onerror=()=>no(r.error);r.onsuccess=()=>{db=r.result;ok(db)}})
}
async function idb(store,mode,fn){let d=await getDB();return new Promise((ok,no)=>{let t=d.transaction(store,mode),req=fn(t.objectStore(store));t.oncomplete=()=>ok(req.result);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||Error('Lưu bị hủy'))})}
const packs=new Map(),work=new Map();let active=null,pg=1,zoom=100,pageSerial=0,audioSerial=0,keySerial=0,imgURL='',audioURL='',keyURL='',state,searchSerial=0,trackID='',pageReady=false;
const status=t=>{$('status').textContent=t};
function opt(text,value){let o=document.createElement('option');o.textContent=text;o.value=value;return o}
function objectURL(bytes,type){return URL.createObjectURL(new Blob([bytes],{type}))}

let catalog=[],catalogBusy=false,selectedCatalog='',catalogLoaded=false;
const groupNames={ets26:'ETS 2026 · 10 đề đủ Listening & Reading',ets23:'ETS 2023 · 10 đề Reading',listen:'1.000 câu Listening · 10 đề',words:'600 Essential Words · 50 bài',prep:'TOEIC Preparation · 2 tập',reference:'Tài liệu gốc & chữa đề'};
function cardTitle(m,i){return m.kind==='quiz'?'Test '+String(m.base+i).padStart(2,'0'):m.kind==='word'?'Bài '+String(m.base+i).padStart(2,'0'):m.title}
function renderShelf(){
 if(!catalogLoaded)return;
 const box=$('shelf'),openGroups=new Set([...box.querySelectorAll('details[open]')].map(e=>e.dataset.group));box.replaceChildren();
 for(const [group,label] of Object.entries(groupNames)){
  const items=catalog.filter(p=>p.group===group);if(!items.length)continue;
  let d=document.createElement('details');d.className='catalog-section';d.dataset.group=group;d.open=openGroups.has(group)||(!box.children.length)||group==='listen'||group==='ets23';
  let sum=document.createElement('summary');sum.textContent=label;d.append(sum);let grid=document.createElement('div');grid.className='catalog-grid';for(const m of items)for(let i=0;i<m.count;i++){
   let key=m.id+':'+i,b=document.createElement('button'),t=document.createElement('strong'),sub=document.createElement('small');t.textContent=cardTitle(m,i);sub.textContent=m.ready?(m.kind==='quiz'?m.questions+' câu · Chọn Part':m.kind==='word'?'12 từ · Lật thẻ / gõ từ':'Mở bài / trang gốc'):'Đang chuẩn bị';
   b.append(t,sub);b.disabled=!m.ready||catalogBusy;b.classList.toggle('active',selectedCatalog===key);b.setAttribute('aria-pressed',String(selectedCatalog===key));b.onclick=()=>openCatalog(m,i);grid.append(b)
  }d.append(grid);box.append(d);
 }
}
function remoteFile(m){return {name:m.title,size:m.size,slice(a,b){return {async arrayBuffer(){if(a===b)return new ArrayBuffer(0);let r=await fetch('/api/pack/'+encodeURIComponent(m.id),{headers:{Range:'bytes='+a+'-'+(b-1)},credentials:'same-origin',cache:'no-store'});if(r.status!==206||r.headers.get('content-range')!=='bytes '+a+'-'+(b-1)+'/'+m.size)throw Error('Không mở được phần dữ liệu của đề. Hãy thử lại.');let bytes=await r.arrayBuffer();if(bytes.byteLength!==b-a)throw Error('Dữ liệu chưa tải đủ.');return bytes}}}}}
async function openCatalog(m,i){
 if(catalogBusy||!m.ready)return;catalogBusy=true;renderShelf();$('catalog-status').textContent='Đang mở '+m.title+' · '+cardTitle(m,i)+'…';
 try{let a=packs.get(m.manifest);if(!a){a=await loadPack(remoteFile(m));if(a.m.id!==m.manifest)throw Error('Sai gói tài liệu');packs.set(a.m.id,a)}
 await switchPack(a.m.id);
 if(m.kind==='quiz'){let t=a.m.questionSets?.[i];if(!t)throw Error('Chưa có đề tương ứng');$('test-select').value=t.id;await chooseQuiz(t.id);$('question-practice').scrollIntoView({block:'start'})}
 else if(m.kind==='word'){let w=a.m.wordSets?.[i];if(!w)throw Error('Chưa có bài tương ứng');$('word-lesson').value=w.id;await chooseWordLesson(w.id);$('word-practice').scrollIntoView({block:'start'})}
 else $('study').scrollIntoView({block:'start'});
 selectedCatalog=m.id+':'+i;$('catalog-status').textContent='Đã mở '+m.title+' · '+cardTitle(m,i)+'. Bài làm lưu trên trình duyệt này.';
 }catch(e){$('catalog-status').textContent='Không mở được: '+e.message}finally{catalogBusy=false;renderShelf()}
}
async function initCatalog(){
 try{let res=await fetch('/api/catalog',{credentials:'same-origin',cache:'no-store'});if(!res.ok)throw Error('Chưa kết nối được kho');catalog=await res.json();if(!Array.isArray(catalog))throw Error('Danh sách chưa sẵn sàng');catalogLoaded=true;renderShelf();let done=catalog.filter(m=>m.ready).length;$('catalog-status').textContent=done+'/'+catalog.length+' bộ sẵn sàng. Bấm đề để học; không cần tải tệp.';}catch(e){$('catalog-status').textContent=e.message}
}
function refreshVolumes(){let s=$('volume');s.replaceChildren();for(const [id,p] of packs)s.append(opt(p.m.title,id));s.disabled=packs.size===0;$('forget').disabled=!packs.size;if(active)s.value=active.m.id;renderShelf()}
function chapterOf(p){return active.m.chapters.find(c=>p>=c.start&&p<=c.end)}
const keyFor=(a,p)=>a.m.id+':'+p;
function fresh(){return {count:10,answers:{},notes:'',written:''}}
function sanitize(s){return {count:isInt(s?.count,1,50)?s.count:10,answers:Object.fromEntries(Object.entries(s?.answers||{}).filter(([k,v])=>/^\d{1,2}$/.test(k)&&isInt(+k,1,50)&&['A','B','C','D'].includes(v))),notes:typeof s?.notes==='string'?s.notes.slice(0,20000):'',written:typeof s?.written==='string'?s.written.slice(0,20000):''}}
async function rememberPage(a,p,s){const id=keyFor(a,p),saved=sanitize(s);work.set(id,saved);try{await idb('work','readwrite',st=>st.put({id,...saved}));if(active===a&&pg===p)$('saved').textContent='Đã lưu bài làm trên thiết bị.'}catch{if(active===a&&pg===p)$('saved').textContent='Bài làm chỉ lưu trong phiên này (không ghi được vào thiết bị).'}}
function lockPage(locked){pageReady=!locked;for(const id of ['count','set-count','notes','written'])$(id).disabled=locked;for(const b of $('answers').querySelectorAll('button'))b.disabled=locked}
function renderAnswers(){
 $('count').value=state.count;$('answers').replaceChildren();
 for(let i=1;i<=state.count;i++){const row=document.createElement('div');row.className='answer';const n=document.createElement('span');n.textContent=i+'.';row.append(n);
  for(let v of ['A','B','C','D']){let b=document.createElement('button');b.textContent=v;b.setAttribute('aria-label','Câu '+i+', '+v);b.setAttribute('aria-pressed',String(state.answers[i]===v));b.disabled=!pageReady;b.onclick=()=>{if(!pageReady)return;state.answers[i]===v?delete state.answers[i]:state.answers[i]=v;renderAnswers();rememberPage(active,pg,state)};row.append(b)}
  $('answers').append(row);
 }
}
async function showPage(n){
 if(!active||!isInt(n,1,active.m.pageCount))return;
 const a=active,seq=++pageSerial;pg=n;try{localStorage.setItem(DB+':resume:'+a.m.id,String(n))}catch{}const p=a.m.pages[n-1],c=chapterOf(n);
 $('page').value=n;$('total').textContent=' / '+a.m.pageCount;$('page').max=a.m.pageCount;$('prev').disabled=n===1;$('next').disabled=n===a.m.pageCount;
 $('printed').textContent=p.label?'Trang in: '+p.label:'';$('chapter').value=c?String(c.start):'';$('chapter-note').textContent=c?('Trang PDF '+c.start+'–'+c.end):'';
 if(imgURL)URL.revokeObjectURL(imgURL);imgURL='';$('page-image').removeAttribute('src');$('ocr-text').textContent='Đang mở…';$('sheet').scrollTop=0;
 state=fresh();lockPage(true);$('notes').value='';$('written').value='';renderAnswers();$('saved').textContent='';
 const mem=work.get(keyFor(a,n));let saved=mem;
 if(!saved)try{saved=await idb('work','readonly',st=>st.get(keyFor(a,n)))}catch{}
 if(seq!==pageSerial)return;
 state=sanitize(saved);lockPage(false);$('notes').value=state.notes;$('written').value=state.written;renderAnswers();
 try{let [image,ocr]=await Promise.all([a.z.read(p.image),a.z.read(p.ocr)]);if(seq!==pageSerial)return;imgURL=objectURL(image,'image/jpeg');$('page-image').src=imgURL;$('page-image').style.width=zoom+'%';$('ocr-text').textContent=encoder.decode(ocr)||'Không nhận dạng được chữ ở trang này.'}catch(e){if(seq===pageSerial){$('ocr-text').textContent='Không mở được trang: '+e.message;status(e.message)}}
 if(seq!==pageSerial)return;
 updateTracks(p,c);
}
function updateTracks(p,c){
 let s=$('track');s.replaceChildren(opt('Chọn bản ghi…',''));const linked=p.tracks;
 if(linked.length){const g=document.createElement('optgroup');g.label='Track nhận dạng từ trang (đối chiếu nhãn)';for(const id of linked)g.append(opt(active.m.tracks.find(t=>t.id===id)?.label||id,id));s.append(g)}
 const unit=c?.kind==='listening'?String(c.unit).padStart(2,'0')+'-':null;
 if(unit){const g=document.createElement('optgroup');g.label='Các track khác trong bài';for(const t of active.m.tracks.filter(t=>t.id.startsWith(unit)&&!linked.includes(t.id)))g.append(opt(t.label||t.id,t.id));if(g.children.length)s.append(g)}
 const g=document.createElement('optgroup');g.label='Tất cả audio của tập';for(const t of active.m.tracks.filter(t=>!linked.includes(t.id)&&(!unit||!t.id.startsWith(unit))))g.append(opt(t.label||t.id,t.id));if(g.children.length)s.append(g);
 s.value=trackID;$('track-note').textContent=linked.length?'Track được nhận dạng từ bản scan; vui lòng đối chiếu nhãn MP3 gốc.':unit?'Chưa xác nhận track cụ thể trên trang; chọn theo nhãn MP3 trong bài.':'Có thể mở bất kỳ track của tập.';
}
async function selectTrack(id){
 const a=active,seq=++audioSerial,t=a?.m.tracks.find(x=>x.id===id);trackID=id;if($('track').querySelector('option[value="'+id+'"]'))$('track').value=id;
 $('audio').pause();$('audio').removeAttribute('src');$('audio').load();if(audioURL)URL.revokeObjectURL(audioURL);audioURL='';
 if(!t)return;
 try{let bytes=await a.z.read(t.path);if(seq!==audioSerial)return;audioURL=objectURL(bytes,'audio/mpeg');$('audio').src=audioURL;$('audio').playbackRate=+$('speed').value;$('track-note').textContent='Track '+(t.label||id)+' đã mở. Bấm phát để nghe audio gốc.'}catch(e){if(seq===audioSerial)$('track-note').textContent='Không mở được track: '+e.message}
}
function hideKey(){++keySerial;$('key-preview').hidden=true;$('key-image').removeAttribute('src');if(keyURL)URL.revokeObjectURL(keyURL);keyURL=''}
async function switchPack(id){
 const a=packs.get(id);if(!a)return;dictReset();active=a;trackID='';++searchSerial;++pageSerial;++quizSerial;++wordSerial;$('question-practice').hidden=true;$('quiz-toolbar').hidden=true;$('word-practice').hidden=true;lockPage(true);await selectTrack('');if(active!==a)return;hideKey();refreshVolumes();$('study').hidden=false;$('chapter').replaceChildren();
 for(const c of a.m.chapters)$('chapter').append(opt(c.title,c.start));
 $('key-control').hidden=!a.m.keyPages.length;$('keypage').replaceChildren(...a.m.keyPages.map(n=>opt('Trang PDF '+n,n)));
 $('key-note').textContent=a.m.keyPages.length?'Các trang đáp án gốc có trong tài liệu. Mở trang tương ứng để tự đối chiếu; không sử dụng đáp án OCR chưa xác minh.':'PDF này chưa xác nhận có đáp án in kèm. Ghi bài làm riêng; không tự chấm hoặc suy đoán khóa đáp án.';
 let n=1;try{n=+localStorage.getItem(DB+':resume:'+id)||1}catch{}
 zoom=100;$('hits').replaceChildren();$('search').value='';await showPage(isInt(n,1,a.m.pageCount)?n:1);if(active===a){await initQuestions(a);await initWords(a)}
}
$('open').onclick=async()=>{let list=[...$('pack').files];if(!list.length){status('Hãy chọn gói trước.');return}$('open').disabled=true;let results=[];
 for(const f of list){try{let a=await loadPack(f);packs.set(a.m.id,a);let msg=a.m.title+': '+a.m.pageCount+' trang, '+a.m.tracks.length+' track';if($('remember').checked){try{let e=await navigator.storage?.estimate?.();if(e&&Number.isFinite(e.quota)&&Number.isFinite(e.usage)&&e.quota-e.usage<f.size+64*1024*1024)throw Error('Không đủ dung lượng an toàn');await idb('packs','readwrite',st=>st.put({id:a.m.id,file:f}));msg+=' (đã lưu trên thiết bị)'}catch{msg+=' (chỉ mở phiên này; bộ nhớ không đủ hoặc bị chặn)'}}results.push(msg);if(!active||active.m.id===a.m.id)await switchPack(a.m.id)}catch(e){results.push(f.name+': '+e.message)}}
 refreshVolumes();status(results.join(' • '));$('open').disabled=false;$('pack').value='';
};
$('volume').onchange=()=>switchPack($('volume').value);
$('forget').onclick=async()=>{if(!active||!confirm('Bỏ bản tệp đã lưu trên thiết bị? Bài làm và ghi chú vẫn được giữ.'))return;let id=active.m.id;try{await idb('packs','readwrite',s=>s.delete(id));status('Đã bỏ bản tệp lưu; vẫn có thể học trong phiên này.')}catch(e){status('Không xóa được bản tệp lưu: '+e.message)}};
$('prev').onclick=()=>showPage(pg-1);$('next').onclick=()=>showPage(pg+1);$('page').onchange=()=>{let n=+$('page').value;if(isInt(n,1,active.m.pageCount))showPage(n);else $('page').value=pg};$('chapter').onchange=()=>showPage(+$('chapter').value);
$('minus').onclick=()=>{$('page-image').style.width=(zoom=Math.max(80,zoom-20))+'%'};$('plus').onclick=()=>{$('page-image').style.width=(zoom=Math.min(260,zoom+20))+'%'};
$('track').onchange=()=>selectTrack($('track').value);$('rewind').onclick=()=>{$('audio').currentTime=Math.max(0,$('audio').currentTime-5)};$('speed').onchange=()=>{$('audio').playbackRate=+$('speed').value};
$('set-count').onclick=()=>{if(!pageReady)return;let n=+$('count').value;if(!isInt(n,1,50))return;state.count=n;renderAnswers();rememberPage(active,pg,state)};
for(const [id,k] of [['notes','notes'],['written','written']])$(id).oninput=()=>{if(!state||!pageReady)return;state[k]=$(id).value;rememberPage(active,pg,state)};
$('show-key').onclick=async()=>{const a=active,n=+$('keypage').value;if(!a?.m.keyPages.includes(n))return;hideKey();const seq=++keySerial;try{let b=await a.z.read(a.m.pages[n-1].image);if(seq!==keySerial)return;keyURL=objectURL(b,'image/jpeg');$('key-image').src=keyURL;$('key-preview').hidden=false}catch(e){status(e.message)}};$('hide-key').onclick=hideKey;


let wordLesson=null,wordIndex=0,wordBack=false,wordSerial=0,wordLearned={};
function currentWord(){return wordLesson?.words[wordIndex]}
async function initWords(a){
 ++wordSerial;wordLesson=null;wordLearned={};$('word-practice').hidden=!a.m.wordSets?.length;if(!a.m.wordSets?.length)return;
 $('word-lesson').replaceChildren(...a.m.wordSets.map(l=>opt(l.title,l.id)));await chooseWordLesson(a.m.wordSets[0].id)
}
async function chooseWordLesson(id){
 let a=active,l=a?.m.wordSets?.find(x=>x.id===id);if(!l)return;const seq=++wordSerial;wordLesson=l;wordIndex=0;wordBack=false;wordLearned={};
 try{let id=a.m.id+':word:'+l.id,row=work.get(id)||await idb('work','readonly',s=>s.get(id));if(seq!==wordSerial||a!==active)return;if(row?.learned)for(let i=0;i<l.words.length;i++)if(row.learned[i]===true)wordLearned[i]=true}catch{}
 if(seq===wordSerial&&a===active)paintWord()
}
function paintWord(){
 let w=currentWord();if(!w)return;let typing=$('word-mode').value==='type';$('word-card').textContent=typing?w.pos+' • '+w.definition:wordBack?w.pos+' • '+w.definition:w.term;
 $('wprev').disabled=wordIndex===0;$('wnext').disabled=wordIndex===wordLesson.words.length-1;$('word-type-row').hidden=!typing;$('word-type').value='';$('word-result').textContent='';
 $('wprogress').textContent=(wordIndex+1)+' / '+wordLesson.words.length+' từ • '+Object.keys(wordLearned).length+' đã luyện gõ đúng';
 $('word-audio').hidden=!wordLesson.track;$('word-audio-note').textContent=wordLesson.track?'Audio bài gốc được nhập từ CD; không nhất thiết là bản phát âm riêng từng từ.':'Tệp nguồn không có audio cho bài này.';
}
function normWord(s){return s.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ')}
$('word-lesson').onchange=()=>chooseWordLesson($('word-lesson').value);$('word-mode').onchange=()=>{wordBack=false;paintWord()};
$('word-card').onclick=()=>{if(!wordLesson||$('word-mode').value==='type')return;wordBack=!wordBack;paintWord()};
$('wprev').onclick=()=>{if(wordIndex>0){wordIndex--;wordBack=false;paintWord()}};$('wnext').onclick=()=>{if(wordLesson&&wordIndex<wordLesson.words.length-1){wordIndex++;wordBack=false;paintWord()}};
$('word-source').onclick=()=>{let w=currentWord();if(w)showPage(w.page)};
$('word-audio').onclick=()=>{if(wordLesson?.track)selectTrack(wordLesson.track)};
$('word-check').onclick=()=>{let w=currentWord();if(!w)return;let ok=normWord($('word-type').value)===normWord(w.term);$('word-result').textContent=ok?'Đúng!':'Chưa đúng. Đáp án: '+w.term;if(ok){wordLearned[wordIndex]=true;$('wprogress').textContent=(wordIndex+1)+' / '+wordLesson.words.length+' từ • '+Object.keys(wordLearned).length+' đã luyện gõ đúng';let a=active,l=wordLesson,record={id:a.m.id+':word:'+l.id,learned:{...wordLearned}};work.set(record.id,record);idb('work','readwrite',s=>s.put(record)).catch(()=>{$('word-result').textContent+=' Bài làm chỉ lưu phiên này.'})}};
$('word-type').onkeydown=e=>{if(e.key==='Enter'){$('word-check').click();e.preventDefault()}};

let quizSet=null,quizItems=[],quizIndex=0,quizState={},quizSerial=0;
let explanationSerial=0,sourceSerial=0,sourceImageURL='',sourceCursor=null;const explanations=new Map(),sourcePacks=new Map(),gradedChoices=new Map();
function quizId(a,t){return a.m.id+':quiz:'+t.id}
async function initQuestions(a){
 ++quizSerial;quizSet=null;quizState={};quizItems=[];$('question-practice').hidden=!a.m.questionSets?.length;$('quiz-toolbar').hidden=!a.m.questionSets?.length;
 if(!a.m.questionSets?.length)return;
 $('test-select').replaceChildren(...a.m.questionSets.map(t=>opt(t.title,t.id)));await chooseQuiz(a.m.questionSets[0].id);
}
function paintQuizFilters(){
 $('test-cards').replaceChildren();for(const t of active.m.questionSets||[]){let b=document.createElement('button');b.textContent=t.title;b.classList.toggle('active',quizSet===t);b.setAttribute('aria-pressed',String(quizSet===t));b.onclick=()=>{$('test-select').value=t.id;chooseQuiz(t.id)};$('test-cards').append(b)}
 $('part-tabs').replaceChildren();for(const o of $('part-select').options){let b=document.createElement('button');b.textContent=o.textContent;let hit=o.value===$('part-select').value;b.classList.toggle('active',hit);b.setAttribute('aria-pressed',String(hit));b.onclick=()=>{$('part-select').value=o.value;choosePart(o.value)};$('part-tabs').append(b)}
}
async function chooseQuiz(id){
 let a=active,t=a?.m.questionSets?.find(t=>t.id===id);if(!t)return;let seq=++quizSerial;
 quizSet=t;quizState={};$('part-select').replaceChildren(opt('Toàn bộ đề','all'),...[...new Set(t.items.map(q=>q.part))].map(p=>opt('Part '+p,p)));
 let data=work.get(quizId(a,t));if(!data)try{data=await idb('work','readonly',s=>s.get(quizId(a,t)))}catch{}
 if(seq!==quizSerial||a!==active)return;
 if(data&&data.choices&&typeof data.choices==='object')for(const q of t.items){let v=data.choices[q.q];if(['A','B','C','D'].slice(0,q.choices).includes(v))quizState[q.q]=v}
 $('test-select').value=t.id;await choosePart('all');
}
async function choosePart(part){if(!quizSet)return;quizItems=quizSet.items.filter(q=>part==='all'||q.part===+part);quizIndex=0;paintQuizFilters();$('qselect').replaceChildren(...quizItems.map(q=>opt(q.q,q.q)));await showQuestion(0)}
function paintQuestion(){
 let q=quizItems[quizIndex];if(!q)return;clearExplanation();$('qselect').value=String(q.q);$('qprev').disabled=quizIndex===0;$('qnext').disabled=quizIndex===quizItems.length-1;
 $('qanswer').replaceChildren();for(const v of ['A','B','C','D'].slice(0,q.choices)){let b=document.createElement('button');b.textContent=v;b.setAttribute('aria-label','Chọn '+v+' cho câu '+q.q);b.setAttribute('aria-pressed',String(quizState[q.q]===v));b.onclick=()=>{gradedChoices.delete(gradeKey());if(quizState[q.q]===v)delete quizState[q.q];else quizState[q.q]=v;paintQuestion();$('qresult').textContent='';let a=active,t=quizSet,record={id:quizId(a,t),choices:{...quizState}};work.set(record.id,record);idb('work','readwrite',s=>s.put(record)).catch(()=>{$('qprogress').textContent+=' • Chỉ lưu phiên này.'})};$('qanswer').append(b)}
 const done=quizItems.filter(x=>quizState[x.q]).length;$('qprogress-bar').style.width=(100*done/quizItems.length)+'%';$('qplay').disabled=!q.track;$('qrewind').disabled=!q.track;$('qprogress').textContent=done+'/'+quizItems.length+' câu đã chọn • Part '+q.part;$('check-question').disabled=!quizState[q.q]||!q.key;$('show-question-source').hidden=true;$('show-context').hidden=!q.contextPage;$('show-qpage').hidden=!q.contextPage;
}
async function showQuestion(i){
 if(!isInt(i,0,quizItems.length-1))return;let seq=++quizSerial,a=active,q=quizItems[i];quizIndex=i;dictReset();paintQuestion();void dictShow(q);$('qresult').textContent=q.key?'':'Chưa có khóa đáp án đã xác minh cho câu này.';
 await showPage(q.page);if(seq!==quizSerial||a!==active)return;
 if(q.track&&trackID!==q.track)await selectTrack(q.track);
 if(seq===quizSerial&&a===active&&gradedChoices.get(gradeKey())===quizState[q.q]&&quizState[q.q])await showGrade();
}
$('qplay').onclick=async()=>{let q=quizItems[quizIndex];if(!q?.track)return;if(trackID!==q.track||!$('audio').src)await selectTrack(q.track);let a=$('audio');try{if(a.paused)await a.play();else a.pause()}catch{$('qresult').textContent='Không phát được audio. Hãy thử nút Play trong khung nghe.'}};
$('qrewind').onclick=()=>{$('audio').currentTime=Math.max(0,$('audio').currentTime-5)};$('audio').addEventListener('play',()=>{$('qplay').textContent='⏸ Tạm dừng'});$('audio').addEventListener('pause',()=>{$('qplay').textContent='▶ Nghe'});
$('test-select').onchange=()=>chooseQuiz($('test-select').value);$('part-select').onchange=()=>choosePart($('part-select').value);$('qselect').onchange=()=>showQuestion(quizItems.findIndex(q=>q.q===+$('qselect').value));$('qprev').onclick=()=>showQuestion(quizIndex-1);$('qnext').onclick=()=>showQuestion(quizIndex+1);

function gradeKey(){return active&&quizSet&&quizItems[quizIndex]?active.m.id+':'+quizSet.id+':'+quizItems[quizIndex].q:''}
function clearSource(){++sourceSerial;sourceCursor=null;$('ex-source-view').hidden=true;$('ex-source-img').removeAttribute('src');if(sourceImageURL)URL.revokeObjectURL(sourceImageURL);sourceImageURL=''}
function clearExplanation(){clearWriting();++explanationSerial;clearSource();$('explain').hidden=true;$('ex-open-source').hidden=true;$('ex-options').replaceChildren();for(const id of ['ex-correct','ex-why','ex-translation','ex-vocab','ex-status'])$(id).textContent='';for(const b of $('qanswer').querySelectorAll('button'))b.removeAttribute('data-mark')}
async function readExplanations(bank,test){
 const id=bank+':'+test;if(explanations.has(id))return explanations.get(id);
 try{const r=await fetch('/api/explain/'+encodeURIComponent(bank)+'/'+encodeURIComponent(test),{credentials:'same-origin',cache:'no-store'});if(!r.ok)return {rows:{}};const data=await r.json();if(data&&typeof data.rows==='object'){explanations.set(id,data);return data}}catch{}return {rows:{}}
}
function chooseSource(q,ref,row){
 if(!ref||q.part>4)return null;
 let page=Number.isInteger(row?.sourcePage)&&row.sourcePage>=ref.start&&row.sourcePage<=ref.end?row.sourcePage:null,precise=!!page;
 if(!page&&q.part>=3){const first=32+Math.floor((q.q-32)/3)*3;page=ref.groups?.[String(first)];}
 if(!Number.isInteger(page)||page<ref.start||page>ref.end)page=ref.start;
 return {id:ref.id,page,start:ref.start,end:ref.end,precise,group:!precise&&page!==ref.start}
}
async function showGrade(){
 let q=quizItems[quizIndex],v=quizState[q?.q],a=active,t=quizSet;if(!q?.key||!v||!a||!t)return;
 clearExplanation();const serial=explanationSerial;
 gradedChoices.set(gradeKey(),v);
 $('qresult').textContent=(v===q.key?'Đúng!':'Chưa đúng. Anh chọn '+v+'.')+' Đáp án đúng: '+q.key+' (khóa gốc).';
 for(const b of $('qanswer').querySelectorAll('button')){const letter=b.textContent;if(letter===q.key)b.dataset.mark='correct';else if(letter===v)b.dataset.mark='wrong'}
 $('explain').hidden=false;$('show-question-source').hidden=!q.keyPage;$('ex-correct').textContent='Đáp án đúng: '+q.key;$('ex-status').textContent='Đang tìm lời giải chi tiết…';
 const bank=catalog.find(x=>x.manifest===a.m.id&&x.kind==='quiz')?.id;
 const info=bank?await readExplanations(bank,t.id):{rows:{}};
 if(serial!==explanationSerial||a!==active||t!==quizSet||quizItems[quizIndex]!==q||quizState[q.q]!==v)return;
 let row=info.rows?.[String(q.q)];if(row?.key!==q.key)row=null;
 if(row){
  $('ex-correct').textContent='Đáp án '+q.key+' · '+row.correct;
  $('ex-why').textContent=row.why;
  for(const letter of ['A','B','C','D'].slice(0,q.choices)){
   let p=document.createElement('p');p.className='ex-option '+(letter===q.key?'correct':letter===v?'wrong':'');p.textContent=letter+(letter===q.key?' · Đúng: ':letter===v?' · Anh chọn sai: ':' · Không phù hợp: ')+(row.options?.[letter]||'');$('ex-options').append(p)
  }
  $('ex-translation').textContent='Dịch: '+row.translation;
  $('ex-vocab').textContent='Từ vựng / cấu trúc: '+row.vocab;
  $('ex-status').textContent='Lời giải tiếng Việt đã đối chiếu câu và khóa đáp án gốc.';
  if(q.part===7&&row.writing&&bank)prepareWriting(row.writing,bank,t.id,q.q);
 }else{
  $('ex-why').textContent='Đáp án đúng đã xác minh từ tài liệu gốc. Lời giải tiếng Việt cho riêng câu này đang được bổ sung.';
  $('ex-status').textContent=q.part>=5?'Xem lại câu hỏi và đoạn văn gốc làm căn cứ; không tự suy đoán lý do khi chưa rà nội dung.':'Anh có thể mở lời thoại và phần giải thích gốc của Test ở nút dưới.';
 }
 const ref=chooseSource(q,info.source,row);
 if(ref){sourceCursor=ref;$('ex-open-source').hidden=false}
}
async function showExplanationSource(n){
 const cursor=sourceCursor,serial=++sourceSerial;if(!cursor||!Number.isInteger(n)||n<cursor.start||n>cursor.end)return;
 $('ex-source-view').hidden=false;$('ex-source-note').textContent='Đang mở trang gốc…';$('ex-source-img').removeAttribute('src');if(sourceImageURL)URL.revokeObjectURL(sourceImageURL);sourceImageURL='';
 try{let pack=sourcePacks.get(cursor.id);
  if(!pack){const m=catalog.find(x=>x.id===cursor.id&&x.ready);if(!m)throw Error('Tài liệu gốc chưa sẵn sàng');pack=await loadPack(remoteFile(m));if(pack.m.id!==m.manifest)throw Error('Gói lời giải không khớp');sourcePacks.set(cursor.id,pack)}
  const page=pack.m.pages[n-1];if(!page)throw Error('Trang lời giải không có');
  const bytes=await pack.z.read(page.image);if(serial!==sourceSerial||cursor!==sourceCursor)return;
  cursor.page=n;sourceImageURL=objectURL(bytes,'image/jpeg');$('ex-source-img').src=sourceImageURL;$('ex-source-page').textContent='Trang '+n+' / '+cursor.end;
  $('ex-source-prev').disabled=n===cursor.start;$('ex-source-next').disabled=n===cursor.end;
  $('ex-source-note').textContent=(cursor.precise?'Trang giải thích gốc đã đối chiếu cho câu này.':cursor.group?'Trang tham khảo có nhóm câu tương ứng.':'Trang mở đầu lời giải của Test; chuyển trang để đọc câu cần xem.')+' Tài liệu gốc có thể có cả đáp án của câu khác và giải thích tiếng Hàn.';
 }catch(e){if(serial===sourceSerial)$('ex-source-note').textContent='Không mở được lời giải gốc: '+e.message}
}
$('check-question').onclick=showGrade;
$('ex-open-source').onclick=()=>{if(sourceCursor)showExplanationSource(sourceCursor.page)};
$('ex-source-prev').onclick=()=>{if(sourceCursor)showExplanationSource(sourceCursor.page-1)};
$('ex-source-next').onclick=()=>{if(sourceCursor)showExplanationSource(sourceCursor.page+1)};
$('ex-close-source').onclick=()=>{++sourceSerial;$('ex-source-view').hidden=true;$('ex-source-img').removeAttribute('src');if(sourceImageURL)URL.revokeObjectURL(sourceImageURL);sourceImageURL=''};

$('show-context').onclick=()=>{let q=quizItems[quizIndex];if(q?.contextPage)showPage(q.contextPage)};$('show-qpage').onclick=()=>{let q=quizItems[quizIndex];if(q)showPage(q.page)};
$('show-question-source').onclick=()=>{let q=quizItems[quizIndex];if(q?.keyPage){$('keypage').value=String(q.keyPage);$('show-key').click();$('key-preview').scrollIntoView({block:'nearest'})}};

$('find').onclick=async()=>{const a=active,q=$('search').value.trim().toLowerCase(),seq=++searchSerial;let hits=$('hits');hits.replaceChildren();if(!q||!a)return;hits.textContent='Đang tìm…';let matches=[];for(const p of a.m.pages){if(seq!==searchSerial||a!==active)return;try{let t=encoder.decode(await a.z.read(p.ocr));if(t.toLowerCase().includes(q))matches.push(p.num)}catch{}}if(seq!==searchSerial||a!==active)return;hits.replaceChildren();let label=document.createElement('p');label.textContent=matches.length+' trang có kết quả OCR';hits.append(label);for(let n of matches){let b=document.createElement('button');b.textContent='Trang '+n;b.onclick=()=>showPage(n);hits.append(b)}};
// Dictation uses exact source lines and the same original test track, independent from multiple-choice grading.
let dictMode='exam',dictRequest=0,dictCurrent=null,dictLoop=false,dictBoxes=[],dictCache=new Map(),dictMemory=new Map();
const dictNorm=s=>s.trim().toLowerCase().replace(/[’‘]/g,"'").normalize('NFKC');
const dictKey=()=>dictCurrent?active.m.id+':'+quizSet.id+':'+dictCurrent.track+':'+$('dict-level').value:'';
function dictLoad(id){if(dictMemory.has(id))return dictMemory.get(id);let v={};try{v=JSON.parse(localStorage.getItem('toeic-private-dict-v1:'+id)||'{}')}catch{}if(!v||typeof v!=='object')v={};dictMemory.set(id,v);return v}
function dictSave(){if(!dictCurrent)return;let id=dictKey(),v=dictLoad(id);try{localStorage.setItem('toeic-private-dict-v1:'+id,JSON.stringify(v))}catch{}}
function dictStopLoop(){dictLoop=false;$('audio').loop=false;$('dict-loop').textContent='Lặp: Tắt';$('dict-loop').setAttribute('aria-pressed','false')}
async function dictAudio(replay=false){let q=quizItems[quizIndex];if(!q?.track)return;if(trackID!==q.track||!$('audio').src)await selectTrack(q.track);if(quizItems[quizIndex]!==q)return;try{if(replay)$('audio').currentTime=0;await $('audio').play()}catch{$('dict-result').textContent='Không phát được audio. Anh thử nút Nghe ở trên.'}}
$('dict-replay').onclick=()=>dictAudio(true);
$('dict-loop').onclick=()=>{dictLoop=!dictLoop;$('audio').loop=dictLoop;$('dict-loop').textContent='Lặp: '+(dictLoop?'Bật':'Tắt');$('dict-loop').setAttribute('aria-pressed',String(dictLoop));if(dictLoop)dictAudio()};
function dictReset(){++dictRequest;dictCurrent=null;dictBoxes=[];dictStopLoop();$('dict-body').hidden=true;$('dict-lines').replaceChildren();$('dict-result').textContent='';$('dict-vocab').hidden=true;$('dict-vocab').textContent=''}
async function dictShow(q){
 const seq=++dictRequest;dictCurrent=null;dictBoxes=[];$('dict-body').hidden=true;$('dict-lines').replaceChildren();$('dict-result').textContent='';$('dict-vocab').hidden=true;$('dict-vocab').textContent='';
 $('dictation').hidden=!q?.track||q.part>4;if($('dictation').hidden){dictStopLoop();return}
 for(const b of $('dict-modes').querySelectorAll('button')){const hit=b.dataset.mode===dictMode;b.classList.toggle('active',hit);b.setAttribute('aria-pressed',String(hit))}
 if(dictMode==='exam'){$('dict-status').textContent='Chọn Nghe chép, Nghe check hoặc Nghe full sau khi làm câu hỏi.';return}
 let a=active,t=quizSet,bank=catalog.find(x=>x.manifest===a.m.id&&x.kind==='quiz')?.id;
 $('dict-status').textContent='Đang mở lời thoại đã đối chiếu…';let info=null,k=bank+':'+t.id;
 try{if(dictCache.has(k))info=dictCache.get(k);else if(bank){let r=await fetch('/api/dictation/'+encodeURIComponent(bank)+'/'+encodeURIComponent(t.id),{credentials:'same-origin',cache:'no-store'});if(r.ok){info=await r.json();dictCache.set(k,info)}}}catch{}
 if(seq!==dictRequest||q!==quizItems[quizIndex]||a!==active||t!==quizSet)return;
 let row=info?.rows?.[q.q];
 if(!row||row.track!==q.track||!Array.isArray(row.lines)||!row.lines.length){$('dict-status').textContent='Lời thoại tương tác của câu này đang được rà soát. Anh vẫn có thể nghe audio gốc và làm câu hỏi.';return}
 dictCurrent=row;$('dict-body').hidden=false;$('dict-status').textContent='Audio gốc · '+(row.group?'Nhóm câu '+row.group:'Câu '+q.q)+' · Không thay đổi đáp án đã làm.';dictRender();
}
function dictRevealVocabulary(){if(!dictCurrent)return;let v=$('dict-vocab');if(dictCurrent.vocab){v.hidden=false;v.textContent='Từ vựng: '+dictCurrent.vocab}}
let dictShowVi=true;
$('dict-vi-toggle').onclick=()=>{dictShowVi=!dictShowVi;dictRender()};
function dictRender(){
 if(!dictCurrent)return;let root=$('dict-lines');root.replaceChildren();dictBoxes=[];$('dict-result').textContent='';const translated=dictCurrent.lines.filter(l=>typeof l.vi==='string'&&l.vi.trim()).length;$('dict-translation-choice').hidden=dictMode!=='full';$('dict-vi-toggle').hidden=!translated;$('dict-vi-toggle').textContent=dictShowVi?'Ẩn bản dịch':'Hiện bản dịch';$('dict-vi-toggle').setAttribute('aria-pressed',String(dictShowVi));$('dict-vi-status').textContent=translated===dictCurrent.lines.length?'Bản dịch tiếng Việt đã đối chiếu':translated?translated+'/'+dictCurrent.lines.length+' đoạn có bản dịch; phần còn lại đang bổ sung':'Bản dịch tiếng Việt đang được bổ sung';$('dict-actions').hidden=dictMode==='full';$('dict-level').disabled=dictMode==='full';$('dict-vocab').hidden=true;$('dict-vocab').textContent='';
 const level=+$('dict-level').value,save=dictLoad(dictKey());
 dictCurrent.lines.forEach((line,l)=>{
  const p=document.createElement('p');p.className='dict-line';const lab=document.createElement('strong');lab.textContent=line.label+' · ';p.append(lab);
  if(dictMode==='full'){p.append(document.createTextNode(line.text));if(dictShowVi&&typeof line.vi==='string'&&line.vi.trim()){const vi=document.createElement('span');vi.className='dict-vi';vi.lang='vi';vi.textContent=line.vi;p.append(vi)}root.append(p);return}
  const pieces=line.text.split(/([A-Za-z]+(?:['’\-][A-Za-z]+)*)/g),candidates=pieces.map((x,i)=>({x,i})).filter(({x,i})=>i%2&&x.length>=3);
  // Mask longer content words first; choose evenly among ties. For harder mode include all possible words.
  let n=level===3?Math.ceil(candidates.length*.7):Math.max(1,Math.ceil(candidates.length*(level===1?.22:.42)));
  if(!candidates.length){let j=pieces.findIndex((x,i)=>i%2&&x);if(j>=0)candidates.push({x:pieces[j],i:j})}
  const masked=new Set(candidates.sort((a,b)=>b.x.length-a.x.length||a.i-b.i).slice(0,n).map(x=>x.i));
  pieces.forEach((x,i)=>{
   if(!masked.has(i)){p.append(document.createTextNode(x));return}
   let id=l+':'+i,b;
   if(dictMode==='check'){b=document.createElement('button');b.type='button';b.className='dict-gap';b.textContent='••••';b.setAttribute('aria-label','Hiện từ '+(dictBoxes.length+1));b.onclick=()=>{b.textContent=x;b.classList.add('revealed');b.setAttribute('aria-label','Đã hiện từ');if(dictBoxes.every(o=>o.el.classList.contains('revealed')))dictRevealVocabulary()}}
   else{b=document.createElement('input');b.className='dict-gap';b.type='text';b.autocomplete='off';b.autocapitalize='none';b.spellcheck=false;b.setAttribute('aria-label','Điền từ '+(dictBoxes.length+1));b.placeholder='…';b.style.width=Math.max(64,Math.min(174,(x.length+1)*12))+'px';b.value=typeof save[id]==='string'?save[id]:'';b.oninput=()=>{save[id]=b.value;dictSave();b.removeAttribute('data-mark');if(dictNorm(b.value)===dictNorm(x)){b.dataset.mark='correct';const next=dictBoxes[dictBoxes.findIndex(o=>o.el===b)+1];if(next)next.el.focus();if(dictBoxes.every(o=>dictNorm(o.el.value)===dictNorm(o.word)))dictRevealVocabulary()}}}
   p.append(b);dictBoxes.push({el:b,word:x,id});
  });root.append(p)
 });$('dict-check').hidden=dictMode!=='dict';$('dict-hint').textContent=dictMode==='dict'?'Gợi ý 1 từ':'Hiện thêm 1 từ';if(dictMode==='full')dictRevealVocabulary()
}
$('dict-level').onchange=dictRender;
$('dict-check').onclick=()=>{if(dictMode!=='dict')return;let n=0;for(const o of dictBoxes){const ok=dictNorm(o.el.value)===dictNorm(o.word);o.el.dataset.mark=ok?'correct':'wrong';if(ok)n++} $('dict-result').textContent=n+'/'+dictBoxes.length+' từ đúng. '+(n===dictBoxes.length?'Hoàn thành!':'Nghe lại hoặc bấm Gợi ý 1 từ.');if(n===dictBoxes.length)dictRevealVocabulary()};
$('dict-hint').onclick=()=>{if(dictMode==='check'){dictBoxes.find(o=>!o.el.classList.contains('revealed'))?.el.click();return}let o=dictBoxes.find(o=>document.activeElement===o.el&&dictNorm(o.el.value)!==dictNorm(o.word))||dictBoxes.find(o=>dictNorm(o.el.value)!==dictNorm(o.word));if(!o)return;o.el.value=o.word;o.el.dataset.mark='hint';dictLoad(dictKey())[o.id]=o.word;dictSave();$('dict-result').textContent='Đã hiện 1 từ theo yêu cầu.';if(dictBoxes.every(o=>dictNorm(o.el.value)===dictNorm(o.word)))dictRevealVocabulary()};
$('dict-clear').onclick=()=>{if(dictMode==='dict'){dictMemory.set(dictKey(),{});dictSave()}dictRender()};
$('dict-modes').onclick=e=>{let b=e.target.closest('button[data-mode]');if(!b)return;dictMode=b.dataset.mode;dictShow(quizItems[quizIndex])};

initCatalog();


let currentWriting=null,writingId='';
function clearWriting(){
  currentWriting=null;writingId='';$('writing-bridge').hidden=true;$('writing-panel').hidden=true;$('writing-review-panel').hidden=true;$('writing-open').hidden=false;$('writing-draft').value='';$('writing-count').textContent='';$('writing-rubric').replaceChildren();$('writing-model').textContent='';$('writing-vocab').textContent='';
}
function prepareWriting(w,bank,test,q){
 if(!w||typeof w.title!=='string'||typeof w.context!=='string'||typeof w.prompt!=='string'||typeof w.model!=='string'||typeof w.vocab!=='string'||!Array.isArray(w.requirements)||w.requirements.length!==3||w.requirements.some(x=>typeof x!=='string'))return;
 currentWriting=w;writingId='toeic-private-writing-v1:'+bank+':'+test+':'+q;
 $('writing-bridge').hidden=false;$('writing-title').textContent=w.title;$('writing-context').textContent=w.context;$('writing-prompt').textContent=w.prompt;
 $('writing-req').replaceChildren();for(const v of w.requirements){const li=document.createElement('li');li.textContent=v;$('writing-req').append(li)}
 try{$('writing-draft').value=(localStorage.getItem(writingId)||'').slice(0,4000)}catch{}
 countWriting();
}
function countWriting(){
 const text=$('writing-draft').value.trim(),n=text?text.split(/\s+/u).length:0;
 $('writing-count').textContent=n+' từ · Lưu trên thiết bị này nếu trình duyệt cho phép.';$('writing-review').disabled=!n;
}
$('writing-open').onclick=()=>{if(!currentWriting)return;$('writing-panel').hidden=false;$('writing-open').hidden=true;$('writing-title').scrollIntoView({block:'nearest'});};
$('writing-close').onclick=()=>{$('writing-panel').hidden=true;$('writing-open').hidden=false;$('writing-review-panel').hidden=true;$('writing-open').focus();};
$('writing-draft').addEventListener('input',()=>{if(writingId)try{localStorage.setItem(writingId,$('writing-draft').value)}catch{}countWriting();});
$('writing-review').onclick=()=>{if(!currentWriting||!$('writing-draft').value.trim())return;$('writing-review-panel').hidden=false;$('writing-rubric').replaceChildren();for(const r of currentWriting.requirements){let label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';label.style.display='block';label.append(box,document.createTextNode(' '+r));$('writing-rubric').append(label)}$('writing-model').textContent=currentWriting.model;$('writing-vocab').textContent='Từ vựng: '+currentWriting.vocab;};
