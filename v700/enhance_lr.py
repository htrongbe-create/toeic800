from pathlib import Path
import hashlib, sys
site=Path(sys.argv[1]);v=site/'v201'
old=(v/'app.js').read_bytes()
assert hashlib.sha256(old).hexdigest()=='e0edef102264aea69dc2b77702ab26751e6140fd6aff3dd6136d45b035f74454'
s=old.decode('utf8')
def rep(a,b):
 global s
 assert s.count(a)==1,(a[:130],s.count(a))
 s=s.replace(a,b,1)
rep("function partStats(", """const RX='ec-v700-review-v1';
let reviewBook=read(RX,{});
if(!reviewBook||typeof reviewBook!=='object'||Array.isArray(reviewBook))reviewBook={};
const reviewKey=(kind,id)=>kind+':'+id;
function reviewUpdate(kind,id,fields){const key=reviewKey(kind,id),old=reviewBook[key]||{},item={...old,kind,id,exam,part,group:gi+1,line:li+1,updated:Date.now(),...fields};
 if(item.wrong||item.marked)reviewBook[key]=item;else delete reviewBook[key];return save(RX,reviewBook)}
function inReview(kind,id){return reviewBook[reviewKey(kind,id)]||{}}
function reviewButton(kind,id){const marked=!!inReview(kind,id).marked;return '<button type="button" class="v700-review-toggle" data-v700-review="'+E(kind)+'" data-v700-id="'+E(id)+'" aria-pressed="'+marked+'">'+(marked?'✓ Đã lưu ôn':'☆ Ôn lại câu này')+'</button>'}
function bindReview(){M.querySelectorAll('[data-v700-review]').forEach(b=>b.onclick=()=>{const k=b.dataset.v700Review,id=b.dataset.v700Id,marked=!inReview(k,id).marked;if(reviewUpdate(k,id,{marked})){b.setAttribute('aria-pressed',String(marked));b.textContent=marked?'✓ Đã lưu ôn':'☆ Ôn lại câu này'}else b.textContent='Không lưu được trên thiết bị'})}
function reviewPanel(){let listening=skill==='listening',items=Object.values(reviewBook).filter(x=>x&&(listening?x.part>=1&&x.part<=4:x.part>=5&&x.part<=7)&&(x.wrong||x.marked)&&(!part||part===x.part)).sort((a,b)=>Number(!!b.wrong)-Number(!!a.wrong)||b.updated-a.updated);const valid=items.filter(x=>bank.some(t=>t.exam===x.exam&&t.part===x.part&&(x.kind==='line'?t.source.some(i=>i.id===x.id):t.questions.some(i=>i.id===x.id))));return '<details class="panel v700-review-panel" '+(params.get('review')==='1'?'open':'')+'><summary><b>Ôn câu sai & câu đã đánh dấu</b> · '+valid.length+' câu/đoạn</summary><p class="muted">Luyện lại đúng câu gốc, không tạo bản sao. Trả lời đúng không dùng gợi ý sẽ bỏ khỏi danh sách câu sai; anh có thể giữ dấu sao riêng.</p>'+(valid.length?'<ul>'+valid.map(x=>{const groups=bank.filter(t=>t.exam===x.exam&&t.part===x.part),group=groups.findIndex(t=>x.kind==='line'?t.source.some(i=>i.id===x.id):t.questions.some(i=>i.id===x.id)),line=x.kind==='line'?groups[group].source.findIndex(i=>i.id===x.id)+1:1;return '<li>'+a(url(skill,{exam:x.exam,part:x.part,mode:x.kind==='line'?'dictation':'questions',group:group+1,line}),x.exam+' · Part '+x.part+' · Nhóm '+(group+1)+(x.kind==='line'?' · Đoạn '+line:'')+(x.wrong?' · Cần ôn':' · Đã đánh dấu'))+'</li>'}).join('')+'</ul>':'<p>Chưa có câu cần ôn. Nộp một câu sai hoặc dùng nút đánh dấu trong bài luyện.</p>')+'</details>'}
function partStats(""")
rep('</span></div><div id="tests"></div><h2 class="section-title">Kho luyện bổ sung', '</span></div>\'+a(\'../v700/index.html#\'+skill,\'← Trung tâm V700\')+reviewPanel()+\'<div id="tests"></div><h2 class="section-title">Kho luyện bổ sung')
rep("hinted=false,checkResult=null,player=null", "hinted=false,hintStep=0,checkResult=null,player=null")
rep("function resetLine(){manualInput={};revealed=new Set();hinted=false;checkResult=null;showScript=false}", "function resetLine(){manualInput={};revealed=new Set();hinted=false;hintStep=0;checkResult=null;showScript=false}")
rep("return save(K,record)}\nfunction updatePosition", "if(mode==='dictation'&&checkResult){if(!perfect)reviewUpdate('line',line().id,{wrong:true});else if(!assisted)reviewUpdate('line',line().id,{wrong:false})}return save(K,record)}\nfunction updatePosition")
rep("M.innerHTML=heading+tabs+'<div class=\"study-grid\">", "M.innerHTML=heading+tabs+'<div class=\"toolbar v700-drill-nav\">'+a('../v700/index.html#'+skill,'← Trung tâm V700')+'<span class=\"muted\">Alt+R nghe lại · Alt+P tạm dừng · Alt+J/K trước/sau · Alt+H gợi ý</span></div><div class=\"study-grid\">")
rep("+(withVi&&s.vi?'<p class=\"vi\">'+E(s.vi)+'</p>':'')", "+(withVi&&s.vi?'<p class=\"vi v700-source-vi\" hidden>'+E(s.vi)+'</p>':'')")
rep("+(listening?audioUI():'')+(!listening||submitted&&isQ?sourceUI(x,submitted):'')", "+(listening?audioUI():'')+(submitted&&isQ&&x.source.some(s=>s.vi)?'<button id=\"v700-bilingual\" aria-pressed=\"false\">Hiện bản dịch bài</button>':'')+(!listening||submitted&&isQ?sourceUI(x,submitted):'')")
rep("if(listening)bindAudio();", """if(listening)bindAudio();
 if($('v700-bilingual'))$('v700-bilingual').onclick=()=>{const b=$('v700-bilingual'),show=b.getAttribute('aria-pressed')!=='true';M.querySelectorAll('.v700-source-vi').forEach(p=>p.hidden=!show);b.setAttribute('aria-pressed',String(show));b.textContent=show?'Ẩn bản dịch bài':'Hiện bản dịch bài'};""")
rep("return '<section class=\"question\"><h3>'", "return '<section class=\"question\">'+reviewButton('question',q.id)+'<h3>'")
rep("+(submitted?'<p class=\"vi\">'+E(q.vi||'')+'</p>':'')", "+''")
rep("+(submitted?'<div class=\"vi\">'+E(o.vi||'')+'</div>'+(o.why?'<div>'+E(o.why)+'</div>':''):'')", "+''")
rep("+(submitted?'<div class=\"answer-note\"><b>Giải thích</b><p>'+E(q.why||q.focus||'Đáp án đã đánh dấu.')+'</p>'+evidence(q,x)+'</div>':'')", """+(submitted?'<details class="answer-note" open><summary><b>Giải thích & dẫn chứng</b></summary><p>'+E(q.why||q.focus||'Đáp án đã đánh dấu.')+'</p>'+evidence(q,x)+q.options.map((o,j)=>o.why?'<p><b>'+String.fromCharCode(65+j)+'.</b> '+E(o.why)+'</p>':'').join('')+'</details><details class="v700-translation"><summary>Dịch câu hỏi & các lựa chọn</summary><p class="vi">'+E(q.vi||'Chưa có bản dịch riêng.')+'</p>'+q.options.map((o,j)=>'<p class="vi"><b>'+String.fromCharCode(65+j)+'.</b> '+E(o.vi||'Chưa có bản dịch riêng.')+'</p>').join('')+'</details>':'')""")
rep("submitted=true;record.groups[x.id]=", "submitted=true;x.questions.forEach(q=>reviewUpdate('question',q.id,{wrong:answers[q.id]!==q.correct}));record.groups[x.id]=")
rep("if(isQ){M.querySelectorAll('[data-q]')", "bindReview();if(isQ){M.querySelectorAll('[data-q]')")
rep("body+=(checkResult?", """body+=reviewButton('line',s.id);if(!checkResult)body+='<div class="toolbar v700-hint-actions"><button id="hint-initial" type="button">Gợi ý chữ đầu</button><button id="hint-one" type="button">Lật 1 từ</button><button id="hint-three" type="button">Lật 3 từ</button><span class="muted">Chỉ hiện khi chủ động yêu cầu.</span></div><p id="v700-hint-result" role="status"></p>';body+=(checkResult?""")
rep("<button id=\"reveal-all\">Hiện tất cả</button>", "<button id=\"reveal-one\">Lật 1 từ</button><button id=\"reveal-three\">Lật 3 từ</button><button id=\"reveal-all\">Hiện tất cả</button>")
rep("$('reveal-all').onclick=()=>{revealed=new Set(mask.indices);renderDrill()};", "const revealNext=n=>{mask.indices.filter(i=>!revealed.has(i)).slice(0,n).forEach(i=>revealed.add(i));renderDrill()};$('reveal-one').onclick=()=>revealNext(1);$('reveal-three').onclick=()=>revealNext(3);$('reveal-all').onclick=()=>{revealed=new Set(mask.indices);renderDrill()};")
rep("EC201.bindBlanks(M,'[data-blank]',i=>{let w=mask.tokens[+i.dataset.blank],v=(x.vocab||[]).find(v=>C.clean(v.en)===C.clean(w));return {word:w,vi:v?.vi||EC201.hintMeaning(w)}},{onReveal:()=>hinted=true});", """const hint=(count,initial)=>{const area=$('v700-hint-result');if(!area)return;hinted=true;const tokens=percent===100?C.words(plain(s)):mask.indices.map(i=>mask.tokens[i]);if(!tokens.length)return;if(initial){const w=tokens[Math.min(hintStep,tokens.length-1)];area.textContent='Gợi ý từ '+(Math.min(hintStep,tokens.length-1)+1)+': '+w[0]+'·'.repeat(Math.max(0,w.length-1));return}hintStep=Math.min(tokens.length,hintStep+count);area.textContent='Từ đã lật ('+hintStep+'/'+tokens.length+'): '+tokens.slice(0,hintStep).join(' · ')};
 if($('hint-initial'))$('hint-initial').onclick=()=>hint(0,true);if($('hint-one'))$('hint-one').onclick=()=>hint(1,false);if($('hint-three'))$('hint-three').onclick=()=>hint(3,false);""")
rep("function startDrill(){", """document.addEventListener('keydown',e=>{if(!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented||e.repeat||e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;const key=e.key.toLowerCase(),id={r:'replay',p:'pause',j:'previous',k:'next',h:mode==='check'?'reveal-one':'hint-one'}[key],btn=id&&$(id);if(!btn||btn.disabled)return;e.preventDefault();btn.click()});
function startDrill(){""")
(v/'v700-app.js').write_text(s,encoding='utf8')
html=(v/'index.html').read_bytes()
assert hashlib.sha256(html).hexdigest()=='ee3be3b99563a365bd6f0bba4bf83edb84d49505937aa5183ad2d8eb8b4505f6'
h=html.decode('utf8').replace('src="app.js"','src="v700-app.js"').replace('location.replace("../v600/index.html")','location.replace("../v700/index.html")').replace('<title>English Compass 990 · V240</title>','<title>English Compass 990 · V700 luyện tập</title>').replace('</head>','<link rel="stylesheet" href="v700-lr.css"></head>')
(v/'v700.html').write_text(h,encoding='utf8')
(v/'v700-lr.css').write_text('''/* Scoped V700 Listening & Reading practice additions. */
.v700-source-vi[hidden]{display:none!important}.v700-review-toggle{float:right;margin:0 0 .5rem .8rem;background:transparent;font-size:.95rem;max-width:100%}.v700-review-toggle[aria-pressed=true]{font-weight:750;border-color:currentColor}.v700-review-panel summary,.v700-translation summary,.answer-note summary{cursor:pointer;padding:.35rem .1rem}.v700-review-panel ul{padding-left:1.1rem}.v700-review-panel li{margin:.35rem 0}.v700-review-panel li .btn{white-space:normal;text-align:left}.v700-drill-nav,.v700-hint-actions{gap:.5rem;flex-wrap:wrap}.v700-translation{margin:.5rem 0}.v700-translation p{margin:.5rem 0}.v700-hint-actions button{min-height:42px}
@media(max-width:520px){.v700-review-toggle{float:none;margin:0 0 .5rem}.v700-drill-nav .muted{display:none}.v700-review-panel li .btn{width:100%}}''',encoding='utf8')
old_global=(site/'v241/global.js').read_bytes()
assert hashlib.sha256(old_global).hexdigest()=='ec8b3d274cd9bd5952b5d6f70c880edaa1599a539eaf30a9da81dbe24c444eba'
n=old_global.decode('utf8')
n=n.replace("home=new URL('v600/index.html',root).href;", "home=new URL('v700/index.html',root).href;\nconst groupHref=id=>home+'#'+({plan:'course',listening:'listening',reading:'reading',speaking:'speaking',writing:'writing',exam:'exam',vocab:'vocab'}[id]||'library');")
n=n.replace("if(rel==='v201/index.html')", "if(rel==='v201/v700.html'||rel==='v201/index.html')")
n=n.replace(" English Compass 990 V600", " English Compass 990 V700").replace("Trang chủ V600", "Trang chủ V700")
n=n.replace("['v201/index.html','v240/index.html','video-v28.html']", "['v201/v700.html','v240/index.html','video-v28.html']")
n=n.replace("home+'?section='+group.id", "groupHref(group.id)").replace("home+'?section='+g.id", "groupHref(g.id)").replace("home+'?section='+id", "groupHref(id)")
n=n.replace("new URL(i.path,root).href", "new URL(i.path.replace(/^v201\\/index\\.html(?=\\?)/,'v201/v700.html'),root).href")
assert "home=new URL('v700/index.html',root)" in n and 'groupHref(group.id)' in n
(v/'v700-global.js').write_text(n,encoding='utf8')
p=v/'v700.html';h=p.read_text(encoding='utf8').replace('src="../v241/global.js"','src="v700-global.js"').replace('<header class="topbar"><a href="../v600/index.html"','<header class="topbar"><a href="../v700/index.html"').replace('TOEIC 990 · V600','TOEIC 990 · V700')
p.write_text(h,encoding='utf8')
