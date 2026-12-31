"""Install the unified Shadowing gallery and new player from the authorized original video library."""
from pathlib import Path
import shutil,sys,hashlib
SITE=Path(sys.argv[1]).resolve();SRC=Path(__file__).resolve().parent;V=SITE/'v700'
assert V.is_dir()
for n in ('index.html','app.js','mini-listening.html','mini-listening-data.js','vocab-enrichment.js','shadowing.html','shadowing.css','shadowing.js'):
    shutil.copyfile(SRC/n,V/n)
# Refresh the vocabulary overlay on the already-versioned legacy lesson entry points.
for name in ('v201/v700.html','v120/v700.html','speaking-toeic-v700.html','writing-v700.html'):
    p=SITE/name
    if p.is_file():
        h=p.read_text(encoding='utf-8').replace('vocab-enrichment.js?v=7003','vocab-enrichment.js?v=7004').replace('vocab-layout.css?v=7003','vocab-layout.css?v=7004')
        p.write_text(h,encoding='utf-8')
# Keep original video bank and localStorage schema, only generate a versioned UI.
raw=(SITE/'video-v28-app.js').read_text(encoding='utf-8');s=raw
def rep(old,new):
    global s
    assert s.count(old)==1,(old[:160],s.count(old))
    s=s.replace(old,new,1)
rep("let scripts=new Map()", "let manualA=null,manualB=null,manualLoop=false;\nlet scripts=new Map()")
rep("function library(){","""function manualState(){let x=$('v700-manual-range');if(x)x.textContent='A: '+(manualA===null?'—':C.format(manualA))+' · B: '+(manualB===null?'—':C.format(manualB))+(manualLoop?' · Đang lặp':'');}
function manualControls(){return '<section class="v28-card v700-manual"><h3>Luyện đoạn video theo mốc tự chọn</h3><p class="v28-muted">Nghe một đoạn ngắn, đặt A và B để lặp. Dừng video rồi ghi âm lại. Có thể luyện ngay cả khi chưa có script.</p><div class="v28-controls">'+btn('Đặt A','manual-a')+btn('Đặt B','manual-b')+btn('⟳ Lặp A–B','manual-loop','primary')+btn('Dừng lặp','manual-stop')+'</div><p id="v700-manual-range" class="v28-muted" role="status">A: — · B: —</p></section>'}
function library(){manualLoop=false;manualA=manualB=null;""")
rep("function open(x,file=null){","function open(x,file=null){manualLoop=false;manualA=manualB=null;")
rep("header('Video & Shadowing','Nghe giọng gốc, luyện phản xạ và nghe chép theo từng câu.',link('Kho video gốc','./ets-studio.html?page=video'))","header('Video & Shadowing','Nghe giọng gốc, luyện phản xạ và nghe chép theo từng câu.','<a class=\"v28-link\" href=\"./v700/shadowing.html\">← Kho Shadowing</a>')")
rep("btn('← Thư viện','back')+btn(db.fav", "'<a class=\"v28-link\" href=\"./v700/shadowing.html\">← Kho Shadowing</a>'+btn(db.fav")
rep("<div id=\"v220-inline-study\"></div><section class=\"v28-script\">","<div id=\"v220-inline-study\"></div>'+manualControls()+'<section class=\"v28-script\">")
rep("if(!c){$('v28-study-content').innerHTML='<p class=\"v28-muted\">Nhập script để luyện. Nếu nguồn video có phụ đề tiếng Anh, bật phụ đề hoặc nhập tệp có sẵn.</p>';", """if(!c){$('v28-study-content').innerHTML='<p class="v28-muted">Chưa có script sẵn. Anh vẫn có thể lặp A–B ở khung video và nói lại để đối chiếu.</p><div class="v28-controls">'+btn('🎙 Ghi âm luyện nói','record','primary')+btn('Dừng ghi','record-stop')+'</div><div id="v28-recording"></div><p class="v28-muted">Nếu nguồn có phụ đề tiếng Anh, bật trong trình phát hoặc nhập tệp SRT/VTT anh có quyền sử dụng để luyện theo từng câu.</p>';""")
rep("if(scan)scanTick(t);if(segmentEnd!==null&&t>=segmentEnd)", "if(scan)scanTick(t);if(manualLoop&&manualA!==null&&manualB!==null&&t>=manualB){await call('seek',manualA);await call('play')}if(segmentEnd!==null&&t>=segmentEnd)")
rep("async function playCue(seekOnly=false){","async function playCue(seekOnly=false){manualLoop=false;manualState();")
rep("async function startScan(){","async function startScan(){manualLoop=false;manualState();")
rep("async function record(){","async function record(){manualLoop=false;manualState();")
rep("else if(k==='play'){if(await loadPlayer()){segmentEnd=null;loop=false;await call('play')}}","""else if(k==='manual-a'||k==='manual-b'){if(!await loadPlayer())return;const pos=await call('time');if(!Number.isFinite(pos))throw Error('Chưa đọc được thời điểm video.');manualLoop=false;if(k==='manual-a'){manualA=pos;if(manualB!==null&&manualB<=manualA+.4)manualB=null}else{if(manualA===null||pos<=manualA+.4){manualState();throw Error('Đặt mốc A trước, rồi mốc B sau A ít nhất nửa giây.')}manualB=pos}manualState()}
 else if(k==='manual-loop'){if(manualA===null||manualB===null||manualB<=manualA+.4)throw Error('Cần đặt cả hai mốc A và B hợp lệ.');if(!await loadPlayer())return;segmentEnd=null;loop=false;manualLoop=false;await call('seek',manualA);await call('play');manualLoop=true;manualState()}
 else if(k==='manual-stop'){manualLoop=false;manualState()}
 else if(k==='play'){manualLoop=false;manualState();if(await loadPlayer()){segmentEnd=null;loop=false;await call('play')}}""")
rep("else if(k==='pause'){if(playing)", "else if(k==='pause'){manualLoop=false;manualState();if(playing)")
rep("else if(k==='rewind'||k==='forward'){if(playing)", "else if(k==='rewind'||k==='forward'){manualLoop=false;manualState();if(playing)")
rep("if(id==='v28-seek'){seekDrag=false;if(playing)", "if(id==='v28-seek'){manualLoop=false;manualState();seekDrag=false;if(playing)")
rep("else{if(['learning','media','music','custom'].includes(params.get('mode')))collection=params.get('mode');library()}","else{if(['learning','media','music','custom'].includes(params.get('mode')))collection=params.get('mode');library();const u=params.get('url');if(collection==='custom'&&u&&C.source(u)){const box=$('v28-url');if(box){box.value=u;const det=box.closest('details');if(det)det.open=true;box.focus();status('Đã điền link. Bấm Thêm link để mở trong trình luyện.')}}}")
(SITE/'video-v700-app.js').write_text(s,encoding='utf-8')
h=(SITE/'video-v28.html').read_text(encoding='utf-8')
assert 'src="./video-v28-app.js"' in h and '</head>' in h
player=h.replace('src="./video-v28-app.js"','src="./video-v700-app.js"').replace('src="./v241/global.js"','src="./v201/v700-global.js"').replace('./v600/index.html','./v700/index.html').replace('TOEIC 990 · V600','TOEIC 990 · Tự học')
player=player.replace('</head>','<link rel="stylesheet" href="./v700/vocab-layout.css?v=7004"><script defer src="./v700/vocab-enrichment.js?v=7004"></script><style>.v700-manual{margin:12px 0;box-shadow:none}.v700-manual h3{font-size:15px}.v700-manual .v28-controls{flex-wrap:wrap}</style></head>',1)
(SITE/'video-v700.html').write_text(player,encoding='utf-8')
# Redirect old video entrance into the common interface. Existing music page and its source links stay untouched.
redirect="""<script id="ec700-shadowing-redirect">{const q=new URLSearchParams(location.search),m=q.get('mode'),v=q.get('video');if(m!=='music'){const dst=new URL(v||m==='custom'?'./video-v700.html':'./v700/shadowing.html',location.href);if(v||m==='custom')dst.search=location.search;else dst.searchParams.set('collection',m==='learning'?'learning':'media');location.replace(dst.href)}}</script>"""
assert 'ec700-shadowing-redirect' not in h
(SITE/'video-v28.html').write_text(h.replace('</head>',redirect+'</head>',1),encoding='utf-8')
print('Unified Shadowing gallery and manual A–B practice installed; original video data and progress keys unchanged.')
