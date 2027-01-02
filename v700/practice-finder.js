(()=>{'use strict';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const norm=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim();
const parts={1:'Mô tả tranh',2:'Hỏi đáp',3:'Hội thoại',4:'Bài nói ngắn',5:'Hoàn thành câu',6:'Hoàn thành đoạn',7:'Đọc hiểu'};
const node=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
let rows=[],filtered=[],page=1,ready=false;const size=24;
function opt(select,value,text){select.append(new Option(text,value))}
function progress(){try{const x=JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}');return x?.groups||{}}catch{return {}}}
function path(r,mode='questions'){return '../v201/v700.html?'+new URLSearchParams({skill:r.part<=4?'listening':'reading',exam:r.exam,part:r.part,mode,group:r.group})}
function card(r,done){const a=node('article','','lesson');a.dataset.groupId=r.id;const meta=[r.exam,'Part '+r.part,r.level||'Không ghi mức',r.count+' câu'];if(r.docs)meta.push(r.docs+' văn bản');a.append(node('p',meta.join(' · '),'tag'),node('h2',r.title||parts[r.part]),node('p',r.topic||parts[r.part]),node('p',done?'Đã làm nhóm câu hỏi':'Chưa làm nhóm câu hỏi','tag'));
 const actions=node('div','','actions'),link=node('a','Luyện câu hỏi','primary');link.href=path(r);actions.append(link);if(r.part<=4){const listen=node('a','Nghe chép');listen.href=path(r,'dictation');actions.append(listen)}a.append(actions);return a}
function filter(){const q=norm($('query').value),skill=$('skill').value,part=Number($('part').value),level=$('level').value,format=Number($('format').value),status=$('progress').value,history=progress();
 return rows.filter(r=>(!q||q.split(' ').every(w=>norm([r.title,r.topic,r.exam,parts[r.part]].join(' ')).includes(w)))&&(skill==='all'||(r.part<=4)===(skill==='listening'))&&(!part||part===r.part)&&(level==='all'||r.level===level)&&(!format||r.part===7&&r.docs===format)&&(status==='all'||(history[r.id]?.done===true)===(status==='done')))}
function writeUrl(){const p=new URLSearchParams();for(const k of ['query','skill','part','level','format','progress']){const v=$(k).value;if(v&&v!=='all'&&v!=='0')p.set(k,v)}if(page!==1)p.set('page',page);history.replaceState(null,'',location.pathname+(p.size?'?'+p:''))}
function render(reset=false){if(!ready)return;if(reset)page=1;filtered=filter();const totalPages=Math.max(1,Math.ceil(filtered.length/size));page=Math.min(totalPages,Math.max(1,page));const h=progress();$('results').replaceChildren(...filtered.slice((page-1)*size,page*size).map(r=>card(r,h[r.id]?.done===true)));if(!filtered.length)$('results').append(node('p','Không tìm thấy nhóm phù hợp. Hãy đổi bộ lọc.'));
 $('status').textContent=filtered.length+' nhóm phù hợp · '+filtered.reduce((n,r)=>n+r.count,0)+' câu hỏi · '+rows.length+' nhóm trong 50 đề';$('page').textContent='Trang '+page+'/'+totalPages;$('prev').disabled=page<=1;$('next').disabled=page>=totalPages;$('random').disabled=filtered.length===0;writeUrl()}
for(const k of ['query','skill','part','level','format','progress'])$(k).addEventListener(k==='query'?'input':'change',()=>{
 if(k==='skill'&&Number($('part').value)&&$('skill').value!=='all'&&((Number($('part').value)<=4)!==($('skill').value==='listening')))$('part').value='0';
 if(k==='part'&&Number($('part').value)){const p=Number($('part').value);if($('skill').value!=='all'&&(p<=4)!==($('skill').value==='listening'))$('skill').value='all';if(p!==7)$('format').value='0'}
 if(k==='format'&&$('format').value!=='0'){$('part').value='7';$('skill').value='reading'}
 if(k==='skill'&&$('skill').value==='listening')$('format').value='0';render(true)
});
$('reset').onclick=()=>{for(const k of ['query','skill','part','level','format','progress'])$(k).selectedIndex!==undefined?$(k).selectedIndex=0:$(k).value='';render(true)};
$('prev').onclick=()=>{page--;render();$('status').scrollIntoView({block:'nearest'})};$('next').onclick=()=>{page++;render();$('status').scrollIntoView({block:'nearest'})};
$('random').onclick=()=>{if(filtered.length)location.href=path(filtered[Math.floor(Math.random()*filtered.length)])};window.addEventListener('pageshow',()=>render());window.addEventListener('storage',()=>render());
(async()=>{try{const response=await fetch('practice-finder-data.json?v=__DATA__');if(!response.ok)throw Error('source');const data=await response.json();if(data.schema!==1||data.exams!==50||!Array.isArray(data.rows)||data.rows.reduce((n,r)=>n+r.count,0)!==10000)throw Error('database');
 rows=data.rows;for(const [p,label] of Object.entries(parts))opt($('part'),p,'Part '+p+' · '+label);for(const l of [...new Set(rows.map(r=>r.level).filter(Boolean))].sort())opt($('level'),l,l);
 for(const k of ['query','skill','part','level','format','progress']){const v=params.get(k);if(v!==null&&(k==='query'||[...$(k).options].some(o=>o.value===v)))$(k).value=v}page=Math.max(1,Number(params.get('page'))||1);ready=true;render();
}catch{$('status').textContent='Chưa tải được kho bài. Anh có thể tải lại hoặc mở kho đề theo Part.';$('random').disabled=true;$('prev').disabled=true;$('next').disabled=true}})();
})();