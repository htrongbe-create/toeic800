(()=>{"use strict";
const data=window.MINI_LISTENING, $=id=>document.getElementById(id), storageKey='ec-v700-mini-listening-v1', LETTERS=['A','B','C'];
if(!Array.isArray(data)||data.length!==10){$('exercise').hidden=true;$('empty').hidden=false;$('empty').textContent='Không tải được dữ liệu bài luyện. Anh tải lại trang nhé.';return;}
let progress={};try{const parsed=JSON.parse(localStorage.getItem(storageKey)||'{}');if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))progress=parsed}catch(e){}
let mode='all',pool=data,index=0,checked=false,chosen=null;
const audio=$('audio'), note=$('audio-note');
const record=q=>{const x=progress[q.id];return x&&typeof x==='object'?x:null};
const text=(el,s)=>{el.textContent=s;return el};
function element(tag,cls,s){const el=document.createElement(tag);if(cls)el.className=cls;if(s!==undefined)text(el,s);return el;}
function current(){return pool[index]}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(progress))}catch(e){}}
function refreshStats(){
 const items=data.map(record).filter(Boolean),first=items.filter(x=>x.first===true).length,wrong=items.filter(x=>x.last===false).length;
 $('stats').replaceChildren(...[[items.length+'/10','Đã trả lời'],[first+'/'+items.length,'Đúng lần đầu'],[wrong,'Cần ôn']].map(([v,s])=>{const el=element('div','stat');el.append(element('b','',String(v)),element('span','',s));return el;}));
 $('review-mode').textContent='Ôn câu sai ('+wrong+')';
}
function stop(){audio.pause();}
function setSource(key){
 const rate=Number($('rate').value)||1;stop();
 const q=current();if(!q)return;
 audio.src='mini-audio/'+q.id+'-'+key+'.mp3';audio.playbackRate=rate;note.textContent='';
}
function safePlay(){let p;try{p=audio.play()}catch(e){note.textContent='Không phát được MP3. Anh kiểm tra kết nối và thử lại.';return;}if(p&&p.catch)p.catch(()=>{note.textContent='Không phát được MP3. Anh bấm nút phát hoặc nghe lại.';});}
function show(){
 checked=false;chosen=null;stop();refreshStats();
 $('all-mode').setAttribute('aria-pressed',String(mode==='all'));$('review-mode').setAttribute('aria-pressed',String(mode==='review'));
 if(!pool.length){$('exercise').hidden=true;$('empty').hidden=false;return}
 $('exercise').hidden=false;$('empty').hidden=true;
 const q=current(),r=record(q);
 $('position').textContent='Câu '+(index+1)+' / '+pool.length+(mode==='review'?' · Ôn câu sai':'');
 $('record-note').textContent=r?(r.last?'Đã trả lời đúng gần nhất':'Đã làm sai gần nhất'):'Chưa làm';
 $('solution').hidden=true;$('solution').replaceChildren();
 for(const el of document.querySelectorAll('input[name=option]')){el.checked=false;el.disabled=false}
 $('check').disabled=true;$('retry').hidden=true;$('prev').disabled=index===0;$('next').disabled=index===pool.length-1;
 $('jump').replaceChildren(...pool.map((r,i)=>{const o=element('option','',String(i+1)+' / '+pool.length);o.value=String(i);return o;}));$('jump').value=String(index);
 setSource('all');
}
function playLine(key){if(checked){setSource(key);safePlay()}}
function replay(){setSource('all');safePlay()}
function addPlay(parent,key,label){const b=element('button','xplay','▶ '+label);b.type='button';b.addEventListener('click',()=>playLine(key));parent.append(b)}
function check(){
 if(checked||chosen===null||!current())return;
 checked=true;const q=current(),ok=chosen===q.correct,r=record(q);
 progress[q.id]={attempts:(r?.attempts||0)+1,first:r?.first??ok,last:ok};save();refreshStats();
 for(const el of document.querySelectorAll('input[name=option]'))el.disabled=true;
 $('check').disabled=true;$('retry').hidden=false;$('record-note').textContent=ok?'Đã trả lời đúng gần nhất':'Đã làm sai gần nhất';stop();
 const sol=$('solution');sol.hidden=false;
 sol.append(element('div','result '+(ok?'good':'bad'),(ok?'✓ Chính xác':'✗ Chưa đúng')+' · Đáp án đúng: '+LETTERS[q.correct]));
 sol.append(element('h2','','Transcript & lời giải'));
 const stem=element('div','transcript');stem.append(element('strong','',q.question),element('p','vi',q.questionVi));addPlay(stem,'q','Nghe câu hỏi');sol.append(stem);
 q.options.forEach((op,i)=>{const row=element('div','opt'+(i===q.correct?' correct':i===chosen?' chosen':''));row.append(element('strong','',LETTERS[i]+'. '+op[0]+(i===q.correct?' ✓':'')),element('p','vi',op[1]),element('p','reason',q.why[i]));addPlay(row,['a','b','c'][i],'Nghe lựa chọn '+LETTERS[i]);sol.append(row)});
 const point=element('div','point');point.append(element('h3','',q.type),element('p','',q.grammar),element('h3','','Từ vựng trọng tâm'));
 const ul=element('ul');q.vocab.forEach(([w,vi,ex])=>ul.append(element('li','',w+' — '+vi+'. Cụm dùng: '+ex+'.')));point.append(ul);sol.append(point);
}
function switchMode(m){mode=m;pool=m==='review'?data.filter(q=>record(q)?.last===false):data;index=0;show()}
$('all-mode').addEventListener('click',()=>switchMode('all'));$('review-mode').addEventListener('click',()=>switchMode('review'));
for(const input of document.querySelectorAll('input[name=option]'))input.addEventListener('change',()=>{if(!checked){chosen=Number(input.value);$('check').disabled=false}});
$('check').addEventListener('click',check);$('replay').addEventListener('click',replay);$('retry').addEventListener('click',show);
$('prev').addEventListener('click',()=>{if(index>0){index--;show()}});$('next').addEventListener('click',()=>{if(index+1<pool.length){index++;show()}});$('jump').addEventListener('change',()=>{index=Number($('jump').value);show()});
$('rate').addEventListener('change',()=>{audio.playbackRate=Number($('rate').value)});
audio.addEventListener('error',()=>{if(audio.src)note.textContent='Tệp MP3 chưa tải được. Thử kiểm tra kết nối và nghe lại.';});
show();
})();
