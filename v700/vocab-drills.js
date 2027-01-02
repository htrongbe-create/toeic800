/* Original vocabulary drills; exact user dataset, no remote grading or new storage. */
(function(root){'use strict';
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const trim=s=>String(s||'').trim(),typed=s=>trim(s).normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ');
const modes=[['flash','Lật thẻ'],['quiz','Trắc nghiệm'],['type','Gõ từ'],['listen','Nghe rồi gõ'],['pronounce','Phát âm'],['phrase','Lật cụm từ'],['phrase-type','Gõ cụm từ'],['sentence','Điền từ trong câu'],['compose','Đặt câu']];
function pair(v){return (Array.isArray(v.coll)?v.coll:[]).find(p=>Array.isArray(p)&&trim(p[0])&&trim(p[1]))||null}
function example(v){return trim(v.example||v.en)}
function cloze(v){const en=example(v),term=trim(v.term);if(!en||en.length>500||!term)return null;
 const pattern=term.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+');const all=[...en.matchAll(new RegExp('(^|[^A-Za-z0-9])('+pattern+')(?![A-Za-z0-9])','gi'))];if(all.length!==1)return null;
 const m=all[0],at=m.index+m[1].length;return {prompt:en.slice(0,at)+' ______ '+en.slice(at+m[2].length),answer:m[2]}}
function eligible(v,mode){if(mode==='listen')return !!(v.audioUS||v.audioUK);if(mode==='phrase'||mode==='phrase-type')return !!pair(v);if(mode==='sentence')return !!cloze(v);if(mode==='compose')return !!example(v)&&example(v).length<=500;return true}
function task(v,mode){
 if(mode==='phrase'||mode==='phrase-type'){const p=pair(v);return p?{front:p[0],back:p[1],prompt:p[1],answer:p[0]}:null}
 if(mode==='sentence')return cloze(v);
 return {front:v.term,back:v.vi,prompt:v.vi,answer:v.term};
}
function grade(answer,value){return !!typed(value)&&typed(answer)===typed(value)}
function flip(front,back,shown,opts={}){
 const frontLabel=opts.frontLabel||'Mặt trước · Chạm để lật',backLabel=opts.backLabel||'Mặt sau · Chạm để lật lại';
 return '<button type="button" id="reveal" class="ec-flip-card cardface card-face '+(shown?'flipped':'')+'" aria-label="'+E((shown?'Lật lại mặt từ':opts.revealLabel||'Hiện đáp án')+': '+(shown?back:front))+'" aria-pressed="'+shown+'"><span class="ec-flip-caption">'+E(shown?backLabel:frontLabel)+'</span><strong>'+E(shown?back:front)+'</strong>'+(opts.meta?'<span class="ec-flip-meta">'+E(opts.meta)+'</span>':'')+(shown?'<span class="ec-flip-meta">Mặt trước: '+E(front)+'</span>':'')+'<span class="ec-flip-tap">↻ '+(shown?'Lật lại':'Chạm để lật')+'</span></button>'
}
function arrows(card,prev,next,pDisabled,nDisabled,count){return '<div class="ec-flip-wrap"><button type="button" class="ec-flip-arrow" id="'+prev+'" aria-label="Từ trước" '+(pDisabled?'disabled':'')+'>‹</button>'+card+'<button type="button" class="ec-flip-arrow" id="'+next+'" aria-label="Từ sau" '+(nDisabled?'disabled':'')+'>›</button></div><div class="ec-flip-count">'+E(count)+'</div>'}
function modeBar(select,host){host.replaceChildren(...[...select.options].map(o=>{const b=root.document.createElement('button');b.type='button';b.dataset.vocabMode=o.value;b.textContent=o.textContent;b.setAttribute('aria-pressed',String(select.value===o.value));b.onclick=()=>{select.value=o.value;select.dispatchEvent(new Event('change',{bubbles:true}));updateBar(select,host)};return b}))}
function updateBar(select,host){if(!host)return;for(const b of host.querySelectorAll('[data-vocab-mode]'))b.setAttribute('aria-pressed',String(b.dataset.vocabMode===select.value))}
function focusCard(){const b=root.document.getElementById('reveal');if(b){b.focus({preventScroll:true});const r=b.getBoundingClientRect();if(r.top<0||r.bottom>root.innerHeight)b.scrollIntoView({block:'center',behavior:'auto'})}}
let rec=null,stream=null,chunks=[],objectUrl=null,generation=0;
function stopRecord(){generation++;const old=root.document?.getElementById('vocab-play-record');if(old){old.pause();old.removeAttribute('src');old.load();}if(rec&&rec.state!=='inactive')try{rec.stop()}catch{};rec=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null}
function recordUI(){return '<div class="ec-record"><p class="muted">Nghe mẫu, nói lại, tự đối chiếu. Thu âm chỉ trên thiết bị; không gửi đi hay chấm phát âm tự động.</p><div class="ec-drill-actions"><button type="button" id="vocab-record">🎙 Thu âm</button><button type="button" id="vocab-stop-record" disabled>Dừng</button></div><audio id="vocab-play-record" controls hidden></audio><p id="vocab-record-status" role="status"></p></div>'}
function bindRecord(){
 const $=id=>root.document.getElementById(id),start=$('vocab-record'),end=$('vocab-stop-record'),out=$('vocab-play-record'),status=$('vocab-record-status');
 if(!start)return;
 start.onclick=async()=>{stopRecord();const token=++generation;out.hidden=true;out.removeAttribute('src');start.disabled=true;status.textContent='Đang xin phép micro…';
  try{if(!root.navigator.mediaDevices?.getUserMedia||!root.MediaRecorder)throw Error('unavailable');const next=await root.navigator.mediaDevices.getUserMedia({audio:true});
   if(token!==generation){next.getTracks().forEach(t=>t.stop());return}stream=next;chunks=[];rec=new root.MediaRecorder(stream);
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onstop=()=>{if(token!==generation)return;stream?.getTracks().forEach(t=>t.stop());stream=null;objectUrl=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType||'audio/webm'}));out.src=objectUrl;out.hidden=false;start.disabled=false;end.disabled=true;status.textContent='Bản thu sẵn sàng. Bấm phát để tự nghe lại.'};
   rec.start();end.disabled=false;status.textContent='Đang thu âm. Bấm Dừng khi đã đọc xong.';
  }catch{if(token===generation){stopRecord();start.disabled=false;end.disabled=true;status.textContent='Chưa mở được micro. Anh vẫn có thể nghe mẫu rồi tự đọc lại.'}}
 };
 end.onclick=()=>{if(rec?.state==='recording')rec.stop()};
}
function installStyle(){if(!root.document||root.document.querySelector('#ec-vocab-drill-style'))return;const style=root.document.createElement('style');style.id='ec-vocab-drill-style';style.textContent='.ec-flip-wrap{display:grid;grid-template-columns:48px minmax(0,1fr) 48px;gap:8px;align-items:center;margin:10px 0}.ec-flip-card{display:flex!important;flex-direction:column;justify-content:center;align-items:center;gap:12px;min-width:0;width:100%;min-height:200px;padding:14px!important;background:#e6f2f5!important;color:#183d48!important;border:2px solid #82a8b6!important;border-radius:18px!important;box-shadow:0 3px 10px #0001;overflow-wrap:break-word;white-space:normal!important;cursor:pointer}.ec-flip-card.flipped{background:#e2f4e8!important;color:#19492c!important;border-color:#86b397!important}.ec-flip-card strong{display:block;font-size:clamp(1.2rem,4vw,1.8rem);line-height:1.3;max-width:100%;overflow-wrap:anywhere}.ec-flip-caption,.ec-flip-meta,.ec-flip-tap{font-size:.86rem;font-weight:500}.ec-flip-arrow{font-size:2rem!important;width:48px;min-height:52px;display:flex;align-items:center;justify-content:center;padding:0!important}.ec-flip-count{text-align:center;font-weight:650;margin:5px 0}.ec-vocab-modebar{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.ec-vocab-modebar button{min-height:44px;white-space:normal}.ec-vocab-modebar [aria-pressed=true]{background:#176d5a;color:#fff}.ec-drill-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.ec-drill-actions button{min-height:44px}.ec-drill-input label{display:grid;gap:6px}.ec-drill-input input,.ec-drill-input textarea{font:inherit;width:100%;min-width:0;padding:10px;border-radius:8px;min-height:44px;box-sizing:border-box}.ec-drill-input textarea{min-height:90px}.ec-record audio{max-width:100%;height:44px}.ec-vocab-extra{margin-top:8px}.ec-vocab-extra summary{cursor:pointer;font-weight:650;padding:8px}.ec-flip-wrap+div .actions{margin-top:4px}@media(max-width:360px){.ec-flip-wrap{grid-template-columns:42px minmax(0,1fr) 42px;gap:4px}.ec-flip-arrow{width:42px}.ec-flip-card{min-height:175px;padding:8px!important}}';root.document.head.append(style)}
const api={modes,eligible,task,grade,example,flip,arrows,modeBar,updateBar,focusCard,recordUI,bindRecord,stopRecord,installStyle};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else{root.EC700VocabDrills=api;installStyle()}
})(typeof globalThis!=='undefined'?globalThis:this);
