(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const read=(k,f={})=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const num=n=>new Intl.NumberFormat('vi-VN').format(n);
const MODES={dictation:'Nghe chép',check:'Nghe check',full:'Nghe full',questions:'Luyện câu hỏi'};
const PARTS={1:'Mô tả tranh',2:'Hỏi đáp',3:'Hội thoại',4:'Bài nói ngắn'};
const RECORD='ec-v201-exam-drill-v1',CUES='ec-v700-sentence-progress-v1',THEME='ec-v201-theme';
const params=new URLSearchParams(location.search),validMode=m=>Object.hasOwn(MODES,m),validPart=p=>p>=0&&p<=4&&Number.isInteger(p);
const state={mode:validMode(params.get('mode'))?params.get('mode'):'dictation',part:validPart(Number(params.get('part')))?Number(params.get('part')):0,collection:params.get('collection')||'all',query:params.get('q')||'',progress:['new','active','done'].includes(params.get('progress'))?params.get('progress'):'all',page:Math.max(1,Math.trunc(Number(params.get('page'))||1))};
let exams=[],record={},cueRecord={},ready=false;
const pageSize=10;
function theme(t){document.documentElement.dataset.theme=t==='dark'?'dark':'light';$('themeButton').setAttribute('aria-pressed',String(t==='dark'))}
theme(read(THEME,matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
$('themeButton').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';theme(t);try{localStorage.setItem(THEME,JSON.stringify(t))}catch{}};
function setProgress(){record=obj(read(RECORD));record={groups:obj(record.groups),lines:obj(record.lines)};cueRecord=obj(read(CUES))}
const cueId=(l,c)=>l.id+':sentence:'+c;
function stats(groups){
  const s={groups,expected:0,recordings:0,recordingsDone:0,cues:0,cuesDone:0,questions:0,questionsDone:0,first:null,next:null,firstCue:null,nextCue:null,firstQ:null,nextQ:null};
  groups.forEach((g,i)=>{
    s.questions+=g.questions;if(record.groups[g.id]?.done===true)s.questionsDone+=g.questions;
    const questionReady=g.questions>0&&g.lines.length>0&&g.lines.every(l=>l.mp3);
    if(questionReady){const at={group:i+1,line:1};s.firstQ??=at;if(record.groups[g.id]?.done!==true)s.nextQ??=at}
    g.lines.forEach((l,j)=>{
      s.expected++;
      if(!l.mp3)return;
      s.recordings++;const at={group:i+1,line:j+1};s.first??=at;
      if(record.lines[l.id]?.done===true)s.recordingsDone++;else s.next??=at;
      for(let k=1;k<=l.cues;k++){s.cues++;const ct={...at,cue:k};s.firstCue??=ct;if(cueRecord[cueId(l,k)]?.done===true)s.cuesDone++;else s.nextCue??=ct}
    });
  });
  return s;
}
function href(exam,part,mode,at,segment='full'){
  if(!at)return '';
  return '../v201/v700.html?'+new URLSearchParams({skill:'listening',exam,part:String(part),mode,group:String(at.group),line:String(at.line),...(mode==='questions'?{}:{segment,...(at.cue?{cue:String(at.cue)}:{})})});
}
function controlsState(){
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode)));
  document.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.part===state.part)));
  $('collection').value=state.collection;$('query').value=state.query;$('progress-filter').value=state.progress;
}
function setUrl(){
  const p=new URLSearchParams();
  if(state.mode!=='dictation')p.set('mode',state.mode);
  if(state.part)p.set('part',state.part);
  if(state.collection!=='all')p.set('collection',state.collection);
  if(state.query)p.set('q',state.query);
  if(state.progress!=='all')p.set('progress',state.progress);
  if(state.page!==1)p.set('page',state.page);
  history.replaceState(null,'',location.pathname+(p.size?'?'+p:''));
}
function modeProgress(s){const questions=state.mode==='questions';return {done:questions?s.questionsDone:s.recordingsDone,total:questions?s.questions:s.recordings,extra:questions?0:s.cuesDone}}
function statusMatches(s){
  const {done,total,extra}=modeProgress(s);
  const status=total>0&&done===total?'done':done>0||extra>0?'active':'new';
  return state.progress==='all'||state.progress===status;
}
function card(exam,p,s){
  const questions=state.mode==='questions',{done,total}=modeProgress(s);
  const target=href(exam,p,state.mode,questions?s.nextQ||s.firstQ:s.next||s.first);
  const cue=href(exam,p,questions?'dictation':state.mode,s.nextCue||s.firstCue,'sentence');
  const label=questions?'câu hỏi':'đoạn MP3', action=questions?'Luyện câu hỏi':MODES[state.mode]+' đoạn';
  const progressText=total?(done===0?'Chưa bắt đầu':done===total?'Đã hoàn thành':'Đang luyện'):'Chưa có nội dung';
  return '<article class="listening-card" data-exam="'+esc(exam)+'" data-part-card="'+p+'" data-recordings="'+s.recordings+'" data-cues="'+s.cues+'" data-questions="'+s.questions+'">'
    +'<div class="listen-card-head"><span class="part-tag">Part '+p+'</span><small>'+esc(PARTS[p])+'</small></div>'
    +'<div class="listen-count"><strong>'+num(total)+'</strong> '+label+'</div>'
    +'<progress class="listen-track" aria-label="'+esc(exam+' Part '+p+' · '+label)+'" value="'+done+'" max="'+Math.max(total,1)+'"></progress><p class="listen-progress">'+esc(progressText)+' · '+num(done)+'/'+num(total)+'</p>'
    +'<p class="count-detail">'+(questions?'<strong>'+num(s.recordings)+'</strong> đoạn có MP3':'<strong>'+num(s.questions)+'</strong> câu hỏi theo đề')+'</p>'
    +'<p class="cue-detail">'+(s.cues?'<strong>'+num(s.cues)+'</strong> câu tách đã kiểm tra · '+num(s.cuesDone)+' đã luyện':p===3||p===4?'Tách câu: chưa có mốc đã kiểm tra':'Luyện theo MP3 gốc')+'</p>'
    +(s.expected>s.recordings?'<p class="missing-note">'+num(s.expected-s.recordings)+' đoạn chưa có MP3, không tính vào số đã sẵn sàng.</p>':'')
    +'<div class="listen-actions">'+(target?'<a class="primary" data-main-link href="'+esc(target)+'">'+(done&&done<total?'Tiếp tục · ':'')+esc(action)+' →</a>':'<span class="listen-disabled">'+(questions?'Chưa đủ MP3 cho nhóm câu hỏi':'Chưa có MP3')+'</span>')
    +(cue?'<a class="secondary" data-cue-link href="'+esc(cue)+'">Luyện từng câu →</a>':'')+'</div></article>';
}
function queryMatch(exam,q){
  q=q.trim().toLowerCase().replace(/\s+/g,' ');
  if(!q)return true;
  const n=Number(exam.id.slice(2)),v=exam.id.toLowerCase(), digits=q.match(/^(?:lr|test)?\s*0*(\d+)$/);
  if(digits)return n===Number(digits[1])||v.includes(q);
  return (v+' test '+n).includes(q);
}
function collectMatch(ex){
  if(state.collection==='all')return true;
  const n=Number(ex.id.slice(2)),start=Number(state.collection);
  return n>=start&&n<start+10;
}
function getVisible(){
  return exams.filter(ex=>collectMatch(ex)&&queryMatch(ex,state.query)).map(ex=>{
    const parts=(state.part?[state.part]:[1,2,3,4]).filter(p=>Array.isArray(ex.parts[p])&&ex.parts[p].length).map(p=>({p,s:stats(ex.parts[p])})).filter(({s})=>statusMatches(s));
    return {...ex,visibleParts:parts};
  }).filter(ex=>ex.visibleParts.length);
}
function overview(){
  let totals={recordings:0,recordingsDone:0,cues:0,cuesDone:0,questions:0,questionsDone:0};
  exams.forEach(ex=>Object.values(ex.parts).forEach(groups=>{const s=stats(groups);for(const k in totals)totals[k]+=s[k]}));
  $('total-exams').textContent=num(exams.length);
  $('total-recordings').textContent=num(totals.recordings);
  $('recording-progress').textContent=num(totals.recordingsDone)+' đã luyện';
  $('total-cues').textContent=num(totals.cues);
  $('cue-progress').textContent=num(totals.cuesDone)+' đã luyện riêng';
  $('total-questions').textContent=num(totals.questions);
}
function render(){
  if(!ready)return;
  setProgress();overview();const visible=getVisible(),pages=Math.max(1,Math.ceil(visible.length/pageSize));
  state.page=Math.min(pages,Math.max(1,state.page));
  const start=(state.page-1)*pageSize, slice=visible.slice(start,start+pageSize);
  $('catalog-status').textContent=visible.length?'Hiển thị '+(start+1)+'–'+Math.min(start+pageSize,visible.length)+' / '+visible.length+' đề phù hợp · '+exams.length+' đề trong kho':'Không có đề phù hợp với bộ lọc.';
  $('catalog-rows').innerHTML=slice.length?slice.map(ex=>'<section class="test-row" data-test-row="'+esc(ex.id)+'"><h2>Test '+Number(ex.id.slice(2))+' · '+esc(ex.id)+' <small>Đề tự biên soạn</small></h2><div class="listening-cards">'+ex.visibleParts.map(({p,s})=>card(ex.id,p,s)).join('')+'</div></section>').join(''):'<div class="empty"><p>Không tìm thấy đề theo bộ lọc này.</p><button id="reset-filters">Xóa bộ lọc</button></div>';
  $('reset-filters')?.addEventListener('click',()=>{Object.assign(state,{part:0,collection:'all',query:'',progress:'all',page:1});controlsState();render()});
  $('pagination').hidden=pages<=1;
  $('previous-page').disabled=state.page<=1;
  $('next-page').disabled=state.page>=pages;
  $('page-number').textContent='Trang '+state.page+' / '+pages;
  setUrl();
}
function change(k,v){state[k]=v;state.page=1;controlsState();render()}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>change('mode',b.dataset.mode));
document.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>change('part',+b.dataset.part));
$('collection').onchange=e=>change('collection',e.target.value);
$('progress-filter').onchange=e=>change('progress',e.target.value);
$('query').oninput=e=>{state.query=e.target.value;state.page=1;render()};
function turnPage(d){state.page+=d;render();$('catalog-status').scrollIntoView({block:'nearest'})}
$('previous-page').onclick=()=>turnPage(-1);$('next-page').onclick=()=>turnPage(1);
window.addEventListener('pageshow',()=>{if(ready)render()});window.addEventListener('storage',e=>{if(ready&&[RECORD,CUES,null].includes(e.key))render();if(e.key===THEME)theme(read(THEME,'light'))});
function validate(data){
  if(data?.version!==1||!Array.isArray(data.exams)||!data.exams.length)throw Error('Định dạng danh sách không hợp lệ.');
  const ids=new Set(),gids=new Set(),sids=new Set();
  for(const ex of data.exams){
    if(!/^LR\d+$/.test(ex.id)||ids.has(ex.id)||!ex.parts)throw Error('Mã đề không hợp lệ.');
    ids.add(ex.id);
    for(const [part,groups] of Object.entries(ex.parts)){
      if(!['1','2','3','4'].includes(part)||!Array.isArray(groups))throw Error('Danh sách Part không hợp lệ.');
      for(const g of groups){if(typeof g.id!=='string'||gids.has(g.id)||!Number.isInteger(g.questions)||g.questions<0||!Array.isArray(g.lines))throw Error('Nhóm câu hỏi không hợp lệ.');gids.add(g.id);
        for(const l of g.lines){if(typeof l.id!=='string'||sids.has(l.id)||typeof l.mp3!=='boolean'||!Number.isInteger(l.cues)||l.cues<0||(!l.mp3&&l.cues>0))throw Error('Danh sách MP3/câu tách không hợp lệ.');sids.add(l.id)}
      }
    }
  }
  return data.exams.sort((a,b)=>Number(a.id.slice(2))-Number(b.id.slice(2)));
}
(async()=>{try{
  const r=await fetch('listening-availability.json',{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);
  exams=validate(await r.json());
  const collections=new Map();
  exams.forEach(ex=>{const n=Number(ex.id.slice(2)),start=Math.floor((n-1)/10)*10+1,list=collections.get(start)||[];list.push(ex.id);collections.set(start,list)});
  for(const [start,list] of collections){const opt=document.createElement('option');opt.value=String(start);opt.textContent=list[0]+'–'+list[list.length-1]+' · '+list.length+' đề';$('collection').append(opt)}
  if(![...$('collection').options].some(x=>x.value===state.collection))state.collection='all';
  controlsState();ready=true;render();
}catch(e){
  $('catalog-status').textContent='Không tải được danh sách MP3 đã kiểm tra. Anh có thể tải lại trang hoặc mở thư viện nghe hiện có.';
  $('catalog-rows').innerHTML='<div class="empty"><p>Chưa thể xác nhận số lượng MP3 để hiển thị.</p><div class="actions"><button id="retry">Tải lại</button><a class="secondary" href="../v201/v700.html?skill=listening">Mở thư viện cũ →</a></div></div>';
  $('retry').onclick=()=>location.reload();
  console.error(e);
}})();
})();
