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
const E=id=>document.getElementById(id);
let catalog=[],active=null,items=[],selectedTest='',mode='full',current=0,activePhase='',phaseDeadline=0,started=false,finished=false,ticker=0,answerMap={},released=new Set(),tracks=[],trackIndex=-1,mediaSerial=0,pageSerial=0,imgURL='',audioURL='',resultURL='',nextTimer=0,firstAudioLoaded=false,lastAudioError=false,sourceReady=false,preparing=false;
const packs=new Map();
function status(t){E('exam-status').textContent=t}
function opt(label,val){let o=document.createElement('option');o.textContent=label;o.value=val;return o}
function remote(m){return {size:m.size,slice(a,b){return {async arrayBuffer(){if(a===b)return new ArrayBuffer(0);const r=await fetch('/api/pack/'+m.id,{headers:{Range:'bytes='+a+'-'+(b-1)},credentials:'same-origin',cache:'no-store'});if(r.status!==206||r.headers.get('content-range')!=='bytes '+a+'-'+(b-1)+'/'+m.size)throw Error('Không tải được dữ liệu đề');let data=await r.arrayBuffer();if(data.byteLength!==b-a)throw Error('Dữ liệu thiếu');return data}}}}}
function blobURL(bytes,type){return URL.createObjectURL(new Blob([bytes],{type}))}
function candidates(){
 mode=E('exam-mode').value;let valid=catalog.filter(x=>x.ready&&x.kind==='quiz'&&(mode==='full'?x.questions===200:mode==='listening'?x.questions===200||x.group==='listen':x.questions===200||x.group==='ets23'));
 return valid.flatMap(m=>Array.from({length:m.count},(_,i)=>({id:m.id,index:i,title:m.title+' · Test '+String(m.base+i).padStart(2,'0')})))
}
function listTests(){let c=candidates();E('exam-select').replaceChildren(...c.map(x=>opt(x.title,x.id+':'+x.index)));E('exam-select').disabled=!c.length;E('exam-prepare').disabled=!c.length;E('exam-start').disabled=true;sourceReady=false;status(c.length+' đề sẵn sàng theo chế độ này.')}
async function prepare(){
 if(preparing||started)return;preparing=true;sourceReady=false;E('exam-prepare').disabled=true;E('exam-start').disabled=true;E('exam-mode').disabled=true;E('exam-select').disabled=true;status('Đang kiểm tra cấu trúc đề và audio…');
 try{
  const [id,i]=E('exam-select').value.split(':'),meta=catalog.find(m=>m.id===id&&m.ready);let a=packs.get(id);
  if(!a){a=await loadPack(remote(meta));if(a.m.id!==meta.manifest)throw Error('Sai bộ đề');packs.set(id,a)}
  let t=a.m.questionSets[+i];if(!t)throw Error('Thiếu Test');
  const valid=t.items.filter(q=>mode==='full'||(mode==='listening'?q.part<=4:q.part>=5));
  const expected=mode==='full'?200:100,first=mode==='reading'?101:1;
  if(valid.length!==expected||!valid.every((q,n)=>q.q===first+n&&q.key&&q.keyPage))throw Error('Đề không đủ câu hoặc khóa đã xác minh');
  const parts=mode==='full'?[6,25,39,30,30,16,54]:mode==='listening'?[6,25,39,30]:[30,16,54];
  const offset=mode==='reading'?5:1;for(let k=0;k<parts.length;k++)if(valid.filter(q=>q.part===offset+k).length!==parts[k])throw Error('Sai cấu trúc Part');
  active={a,meta,t};items=valid;selectedTest=t.id;answerMap={};released.clear();current=0;finished=false;firstAudioLoaded=false;lastAudioError=false;trackIndex=-1;tracks=[];
  let lc=items.filter(q=>q.part<=4);for(const q of lc){let prev=tracks.at(-1);if(prev?.id===q.track)prev.items.push(q.q);else tracks.push({id:q.track,items:[q.q]})}
  if(lc.length&&(tracks.length!==54||tracks.some(t=>!t.id||!a.m.tracks.find(v=>v.id===t.id))))throw Error('Thiếu nhóm audio');
  if(lc.length){await loadTrack(0);firstAudioLoaded=true}
  sourceReady=true;status('Đủ '+items.length+' câu và '+tracks.length+' nhóm MP3. Bấm Bắt đầu thi khi sẵn sàng.');E('exam-start').disabled=false;
 }catch(e){status('Chưa thể bắt đầu: '+e.message)}finally{preparing=false;E('exam-mode').disabled=false;E('exam-select').disabled=false;E('exam-prepare').disabled=false}
}
async function loadTrack(idx){const a=active?.a,track=tracks[idx],seq=++mediaSerial;if(!a||!track)throw Error('Thiếu đoạn nghe');let target=a.m.tracks.find(x=>x.id===track.id);if(!target)throw Error('Không thấy audio');let b=await a.z.read(target.path);if(seq!==mediaSerial)return false;let el=E('exam-audio');el.pause();el.removeAttribute('src');if(audioURL)URL.revokeObjectURL(audioURL);audioURL=blobURL(b,'audio/mpeg');el.src=audioURL;el.load();return true}
function setPhase(p,duration){activePhase=p;phaseDeadline=Date.now()+duration*60000;E('phase').textContent=p==='LC'?'Listening':'Reading';updateClock()}
function available(q){return started&&!finished&&(activePhase==='LC'?q.part<=4&&released.has(q.q):q.part>=5)}
function updateClock(){let remain=Math.max(0,Math.ceil((phaseDeadline-Date.now())/1000));E('clock').textContent=String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');return remain}
function start(){
 if(!sourceReady||started||preparing)return;
 started=true;finished=false;E('exam-setup').hidden=true;E('exam-live').hidden=false;E('exam-result').hidden=true;
 if(mode==='reading'){setPhase('RC',75);showQuestion(0)}
 else{setPhase('LC',45);activateTrack(0,true)}
 ticker=setInterval(()=>{if(!started||finished)return;if(updateClock()===0){if(activePhase==='LC'&&mode==='full')beginReading();else finish(false)}},250)
}
function clearAudio(){++mediaSerial;clearTimeout(nextTimer);const el=E('exam-audio');el.pause();el.removeAttribute('src');el.load();if(audioURL)URL.revokeObjectURL(audioURL);audioURL='';E('resume-audio').hidden=true}
function beginReading(){if(!started||finished||activePhase!=='LC')return;clearAudio();E('audio-status').textContent='Đã hết 45 phút Listening. Bắt đầu Reading 75 phút.';setPhase('RC',75);const idx=items.findIndex(q=>q.part>=5);showQuestion(idx)}
async function activateTrack(idx,preloaded=false){
 if(!started||finished||activePhase!=='LC'||idx<0||idx>=tracks.length)return;
 const tr=tracks[idx];trackIndex=idx;for(const q of tr.items)released.add(q);current=items.findIndex(q=>q.q===tr.items[0]);showQuestion(current);E('audio-status').textContent='Nhóm '+(idx+1)+' / '+tracks.length+' · Câu '+tr.items[0]+(tr.items.length>1?'–'+tr.items.at(-1):'');
 try{if(!preloaded&&!(await loadTrack(idx)))return;if(!started||finished||activePhase!=='LC'||trackIndex!==idx)return;await E('exam-audio').play();E('resume-audio').hidden=true}
 catch(e){if(!started||finished||activePhase!=='LC')return;lastAudioError=true;E('audio-status').textContent='Chưa phát được audio. Bấm Tiếp tục phát; thời gian vẫn chạy.';E('resume-audio').hidden=false}
}
E('exam-audio').addEventListener('ended',()=>{if(!started||finished||activePhase!=='LC')return;if(trackIndex+1<tracks.length){E('audio-status').textContent='Đang chuyển nhóm tiếp theo…';nextTimer=setTimeout(()=>activateTrack(trackIndex+1),3000)}else E('audio-status').textContent='Đã phát hết audio. Kiểm tra các câu đã nghe cho đến khi hết thời gian.'});
E('exam-audio').addEventListener('error',()=>{if(started&&!finished&&activePhase==='LC'&&E('exam-audio').src){lastAudioError=true;E('resume-audio').hidden=false;E('audio-status').textContent='Audio chưa phát được; thử nút Tiếp tục phát.'}});
E('resume-audio').onclick=async()=>{try{if(!E('exam-audio').src)await loadTrack(trackIndex);await E('exam-audio').play();E('resume-audio').hidden=true}catch{E('audio-status').textContent='Không phát được audio. Anh có thể nộp bài với ghi chú lỗi âm thanh.'}};
function renderNavigation(){let done=Object.keys(answerMap).length;E('progress-label').textContent=done+'/'+items.length+' đã trả lời';E('exam-progress').max=items.length;E('exam-progress').value=done;
 let grid=E('question-grid');grid.replaceChildren();for(let i=0;i<items.length;i++){let q=items[i];if(activePhase==='LC'&&q.part>4||activePhase==='RC'&&q.part<5)continue;let b=document.createElement('button');b.textContent=q.q;b.setAttribute('aria-label','Câu '+q.q);b.disabled=!available(q);b.dataset.done=String(!!answerMap[q.q]);b.dataset.current=String(i===current);b.onclick=()=>showQuestion(i);grid.append(b)}
 E('exam-prev').disabled=current<=0||!available(items[current-1]);E('exam-next').disabled=current>=items.length-1||!available(items[current+1])
}
function renderChoices(){let q=items[current];if(!q)return;E('answer-buttons').replaceChildren();for(const l of 'ABCD'.slice(0,q.choices)){let b=document.createElement('button');b.textContent=l;b.setAttribute('aria-label','Chọn '+l+' câu '+q.q);b.setAttribute('aria-pressed',String(answerMap[q.q]===l));b.onclick=()=>{if(!available(q)||items[current]!==q)return;answerMap[q.q]=l;renderChoices();renderNavigation()};E('answer-buttons').append(b)}}
let currentPage=0;
async function showQuestion(i){if(!Number.isInteger(i)||!items[i]||!available(items[i]))return;current=i;let q=items[i];E('question-title').textContent='Part '+q.part+' · Câu '+q.q;renderChoices();renderNavigation();E('context-page').hidden=!q.contextPage;E('question-page').hidden=!q.contextPage;showPage(q.page)}
async function showPage(n){let q=items[current],seq=++pageSerial,a=active.a;let lo=Math.min(q.page,q.contextPage||q.page),hi=Math.max(q.page,q.contextPage||q.page);if(!Number.isInteger(n)||n<lo||n>hi||!a.m.pages[n-1])return;currentPage=n;E('sheet-prev').hidden=n<=lo;E('sheet-next').hidden=n>=hi;E('page-label').textContent='Trang đề '+n;E('exam-image').removeAttribute('src');if(imgURL)URL.revokeObjectURL(imgURL);imgURL='';try{let b=await a.z.read(a.m.pages[n-1].image);if(seq!==pageSerial||finished)return;imgURL=blobURL(b,'image/jpeg');E('exam-image').src=imgURL}catch(e){if(seq===pageSerial)E('page-label').textContent='Không mở được hình: '+e.message}}
E('context-page').onclick=()=>showPage(items[current].contextPage);E('question-page').onclick=()=>showPage(items[current].page);E('sheet-prev').onclick=()=>showPage(currentPage-1);E('sheet-next').onclick=()=>showPage(currentPage+1);E('exam-prev').onclick=()=>showQuestion(current-1);E('exam-next').onclick=()=>showQuestion(current+1);
function saveResult(score,parts,early){try{let key='toeic-private-strict-v1',rows=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(rows))rows=[];rows.push({id:Date.now(),pack:active.meta.id,test:selectedTest,mode,score,total:items.length,parts,early:!!early,audioIssue:lastAudioError});localStorage.setItem(key,JSON.stringify(rows.slice(-100)))}catch{}}
function finish(early){if(!started||finished)return;finished=true;started=false;clearInterval(ticker);clearAudio();++pageSerial;if(imgURL)URL.revokeObjectURL(imgURL);imgURL='';E('exam-live').hidden=true;E('exam-result').hidden=false;let score=0,parts={};for(let q of items){const x=parts[q.part]||={right:0,total:0,answered:0};x.total++;if(answerMap[q.q])x.answered++;if(answerMap[q.q]===q.key){x.right++;score++}}
 saveResult(score,parts,early);E('result-score').textContent=score+'/'+items.length+' câu đúng · '+Object.keys(answerMap).length+' câu đã trả lời'+(early?' · Nộp trước giờ':'')+(lastAudioError?' · Có lỗi audio':'');let box=E('part-scores');box.replaceChildren();for(let [part,x] of Object.entries(parts)){let d=document.createElement('div');d.className='result-card';d.textContent='Part '+part+': '+x.right+'/'+x.total;box.append(d)}
 let select=E('result-question');select.replaceChildren(...items.map(q=>opt('Câu '+q.q+' · '+(answerMap[q.q]===q.key?'Đúng':answerMap[q.q]?'Sai':'Chưa chọn'),q.q)));let wrong=items.find(q=>answerMap[q.q]!==q.key);if(wrong)select.value=wrong.q;showResultQuestion();window.scrollTo(0,0)
}
let reviewSerial=0;
function resultItem(){return items.find(q=>q.q===Number(E('result-question').value))}
async function showResultQuestion(){let q=resultItem(),seq=++reviewSerial;if(!finished||!q)return;let chosen=answerMap[q.q],d=E('result-detail');d.replaceChildren();for(let msg of ['Anh chọn: '+(chosen||'chưa trả lời'),'Đáp án gốc: '+q.key]){let p=document.createElement('p');p.textContent=msg;d.append(p)}
 E('result-image').removeAttribute('src');if(resultURL)URL.revokeObjectURL(resultURL);resultURL='';
 try{let r=await fetch('/api/explain/'+active.meta.id+'/'+active.t.id,{cache:'no-store'});if(!r.ok)throw Error();let data=await r.json(),row=data.rows?.[q.q];if(seq!==reviewSerial||!finished)return;if(row?.key===q.key){for(let msg of [row.correct,row.why,...Object.entries(row.options).map(([k,v])=>k+': '+v),'Dịch: '+row.translation,'Từ vựng: '+row.vocab]){let p=document.createElement('p');p.textContent=msg;d.append(p)}}else{let p=document.createElement('p');p.textContent='Lời giải tiếng Việt đang bổ sung; xem câu và khóa gốc, hoặc mở luyện từng Part để xem căn cứ.';d.append(p)}}catch{}
}
async function showResultPage(n){let q=resultItem(),seq=++reviewSerial;if(!finished||!q||![q.page,q.contextPage,q.keyPage].includes(n))return;let a=active.a;try{let b=await a.z.read(a.m.pages[n-1].image);if(seq!==reviewSerial)return;if(resultURL)URL.revokeObjectURL(resultURL);resultURL=blobURL(b,'image/jpeg');E('result-image').src=resultURL}catch{}}
E('result-question').onchange=showResultQuestion;E('result-open-question').onclick=()=>{let q=resultItem();showResultPage(q.contextPage||q.page)};E('result-open-key').onclick=()=>{let q=resultItem();if(q.keyPage)showResultPage(q.keyPage)};E('submit-exam').onclick=()=>{if(started&&!finished&&confirm('Nộp bài và kết thúc? Anh còn có thể làm tiếp nếu chưa sẵn sàng.'))finish(true)};E('exam-restart').onclick=()=>location.reload();
E('exam-mode').onchange=listTests;E('exam-select').onchange=()=>{sourceReady=false;E('exam-start').disabled=true;status('Bấm kiểm tra và chuẩn bị để mở đề đã chọn.')};E('exam-prepare').onclick=prepare;E('exam-start').onclick=start;
window.addEventListener('beforeunload',e=>{if(started&&!finished){e.preventDefault();e.returnValue=''}});
(async()=>{try{let r=await fetch('/api/catalog',{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('Không mở được kho riêng');catalog=await r.json();listTests()}catch(e){status(e.message)}})();
