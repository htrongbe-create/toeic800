"""Publish only generated local vocabulary search index/UI after ordinary release assembly."""
from pathlib import Path
import argparse,json,re,tempfile,os,hashlib,string,gzip
from build_vocab_search import build,compact,hash_
SRC=Path(__file__).resolve().parent
DETAILS=tuple(f'v700/vocab-search-details-{i:02x}.json' for i in range(32))
SINGLE_FILES=tuple('v700/single-words/'+x for x in ('manifest.json','ATTRIBUTION.html','pako-inflate.min.js','PAKO-LICENSE.txt',*(c+'.bin' for c in string.ascii_lowercase)))
SINGLE_EXTRA=set(SINGLE_FILES)
EXTRA={'v700/vocab-search-index.json','v700/vocab-search.js','v700/vocab-search.css','v700/vocab-word-families.json',*DETAILS,*SINGLE_EXTRA}
MODIFIED={'v260/assist.js','v240/dictionary.js','v700/index.html','v201/v700.html','v120/v700.html','v700/vocab-study.html','v700/app.js','v700/grammar-practice.html'}
def check(ok,msg):
    if not ok:raise ValueError(msg)
def replace(s,a,b):
    check(s.count(a)==1,'Unexpected patch anchor: '+a[:90]);return s.replace(a,b)
def bytes_(x):return (compact(x)+'\n').encode()
def outputs(data):
    shards={f'{i:02x}':[] for i in range(32)};summary=[]
    for e in data['entries']:
        bucket=f'{hashlib.sha256(e["key"].encode()).digest()[0]%32:02x}'
        shards[bucket].append(e)
        senses=[{'vi':s['vi'],'pos':s['pos'],'scopes':s['scopes'],**({'viVariants':s['viVariants']} if s.get('viVariants') else {}),**({'course':True} if s.get('course') else {})} for s in e['senses']]
        summary.append({'key':e['key'],'terms':e['terms'],'senses':senses,'bucket':bucket,**{k:e[k] for k in ('seenIn','seenSkills') if e.get(k)}})
    detail_files={f'v700/vocab-search-details-{k}.json':bytes_({'schema':1,'bucket':k,'entries':rows}) for k,rows in shards.items()}
    manifest={k:hash_(detail_files[f'v700/vocab-search-details-{k}.json']) for k in shards}
    index=bytes_({'schema':1,'stats':data['stats'],'details':manifest,'entries':summary})
    css=(SRC/'vocab-search.css').read_bytes()
    single={k:(SRC/k.removeprefix('v700/')).read_bytes() for k in SINGLE_FILES}
    basic_key='v700/single-words/manifest.json';meta=json.loads(single[basic_key])
    check(meta['schema']==1 and meta['count']>100000 and meta['license']=='CC BY-SA 4.0','Single-word provenance or count missing')
    check(set(meta['shards'])==set(string.ascii_lowercase),'Incomplete single-word alphabet')
    for letter,rec in meta['shards'].items():
        b=single['v700/single-words/'+rec['file']]
        check(rec['file']==letter+'.bin' and hash_(b)==rec['sha256'] and len(b)==rec['bytes'],'Single-word shard hash mismatch')
        raw=gzip.decompress(b);check(len(raw)==rec['rawBytes'] and len(json.loads(raw))==rec['words'],'Single-word shard count mismatch')
    check(sum(rec['words'] for rec in meta['shards'].values())==meta['count'],'Single-word total mismatch')
    js=(SRC/'vocab-search.js').read_text().replace('__INDEX_HASH__',hash_(index)[:12]).replace('__CSS_HASH__',hash_(css)[:12]).replace('__SINGLE_HASH__',hash_(single[basic_key])[:12]).replace('__PAKO_HASH__',hash_(single['v700/single-words/pako-inflate.min.js'])[:12]).replace('__SINGLE_COUNT__',str(meta['count'])).encode()
    return {**detail_files,**single,'v700/vocab-search-index.json':index,'v700/vocab-search.css':css,'v700/vocab-search.js':js,'v700/vocab-word-families.json':(SRC/'vocab-word-families.json').read_bytes()}
STRICT="""const exam=(/^v120\\/(?:index|v700)\\.html$/.test(rel)&&query.get('tab')==='exams')||rel==='v600/strict.html'||(/^pro-v\\d+\\.html$/.test(rel)&&query.get('page')==='exam')||((rel==='program-v86.html'||rel==='v86/program-v86.html')&&query.get('skill')==='exams');"""
HELPER="""// ec700-full-vocab-search: local, lazy; legacy dialog remains fallback.
let fullPending=null;
async function lookup(w,browse=false){
 try{
  if(!window.EC700VocabSearch){
   if(!fullPending)fullPending=load('v700/vocab-search.js?v=__JS_HASH__').catch(e=>{fullPending=null;throw e});
   await fullPending;
  }
  if(!window.EC700VocabSearch)throw Error('Kho từ mới chưa sẵn sàng.');
  return window.EC700VocabSearch.open({term:w,ensure,legacyLookup,browse});
 }catch{return legacyLookup(w)}
}
"""
INLINE="""// ec700-full-vocab-inline: click or keyboard lookup uses the same complete index, with legacy fallback.
let fullLookupPending=null;
function fullLookup(w){
 const root=new URL('../',here),rel=location.pathname.startsWith(root.pathname)?location.pathname.slice(root.pathname.length):'',q=new URLSearchParams(location.search);
 const strict=rel==='v600/strict.html'||(/^v120\\/(?:index|v700)\\.html$/.test(rel)&&q.get('tab')==='exams')||(/^pro-v\\d+\\.html$/.test(rel)&&q.get('page')==='exam')||((rel==='program-v86.html'||rel==='v86/program-v86.html')&&q.get('skill')==='exams');
 if(strict)return false;
 if(window.EC260Assist?.lookup){window.EC260Assist.lookup(w);return true}
 const open=()=>{if(!window.EC700VocabSearch)throw Error();return window.EC700VocabSearch.open({term:w,ensure:async()=>window.EC240Dictionary,legacyLookup:t=>show(t,{legacy:true})})};
 if(window.EC700VocabSearch){open();return true}
 if(!fullLookupPending)fullLookupPending=new Promise((resolve,reject)=>{const el=document.createElement('script');el.src=new URL('v700/vocab-search.js?v=__JS_HASH__',root);el.onload=resolve;el.onerror=reject;document.head.append(el)}).catch(e=>{fullLookupPending=null;throw e});
 fullLookupPending.then(open).catch(()=>show(w,{legacy:true}));return true;
}
"""
SELECTION='// ec700-selection-quick: only visible, selected study text; no strict/guided exam.\nlet selectionTimer=null,selectionSerial=0,pointerActive=false,selectionSignature=\'\';\nconst blockedSelector=\'input,textarea,select,[contenteditable]:not([contenteditable=false]),button:not([data-ec240-word]),a,nav,header,footer,dialog,#ec700-quick,[aria-hidden=true],[hidden],.ec700vs-dialog\';\nfunction selectionInfo(){\n const sel=window.getSelection?.();if(!sel||sel.isCollapsed||!sel.rangeCount)return null;\n const range=sel.getRangeAt(0),el=n=>n.nodeType===1?n:n.parentElement;\n const a=el(range.startContainer),z=el(range.endContainer);if(!a||!z||a.closest(blockedSelector)||z.closest(blockedSelector))return null;\n const region=\'main,article,[data-ec240-en],[lang=en],.v28-caption,.v28-row\';\n if(!a.closest(region)||!z.closest(region)||!a.getClientRects().length||!z.getClientRects().length)return null;\n const term=sel.toString().replace(/\\s+/g,\' \').trim().replace(/^[\\s“”"\'‘’(\\[]+|[\\s.,;:!?“”"\'‘’)\\]]+$/g,\'\');\n if(!valid(term)||term.split(\' \').length>14)return null;\n const rect=range.getBoundingClientRect();if(!rect.width||!rect.height)return null;\n return {term,rect:{left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom}};\n}\nasync function quick(w,rect){\n const gen=++selectionSerial;\n try{\n  if(!window.EC700VocabSearch){\n   if(!fullPending)fullPending=load(\'v700/vocab-search.js?v=__JS_HASH__\').catch(e=>{fullPending=null;throw e});\n   await fullPending;\n  }\n  if(gen!==selectionSerial)return;\n  return window.EC700VocabSearch.quick({term:w,rect,ensure,legacyLookup});\n }catch{if(gen===selectionSerial)lookup(w)}\n}\nfunction queueSelection(){\n clearTimeout(selectionTimer);\n selectionTimer=setTimeout(()=>{\n  const info=selectionInfo();\n  if(!info){selectionSignature=\'\';return}\n  const signature=info.term+\'|\'+Math.round(info.rect.top)+\'|\'+Math.round(info.rect.left);\n  if(signature===selectionSignature)return;\n  selectionSignature=signature;quick(info.term,info.rect);\n },pointerActive?550:320);\n}\ndocument.addEventListener(\'pointerdown\',e=>{\n if(e.target.closest?.(\'#ec700-quick,.ec700vs-dialog\'))return;\n pointerActive=e.pointerType!=="touch";clearTimeout(selectionTimer);selectionSerial++;selectionSignature="";window.EC700VocabSearch?.dismissQuick?.();\n},true);\ndocument.addEventListener(\'pointerup\',()=>{pointerActive=false;queueSelection()},true);\ndocument.addEventListener(\'mouseup\',()=>{pointerActive=false;queueSelection()},true);\ndocument.addEventListener(\'pointercancel\',()=>{pointerActive=false;queueSelection()},true);\ndocument.addEventListener(\'selectionchange\',queueSelection);\ndocument.addEventListener(\'keyup\',e=>{if(e.shiftKey||e.key===\'Shift\')queueSelection()});\ndocument.addEventListener(\'click\',e=>{const b=e.target.closest?.(\'[data-full-vocab]\');if(b){e.preventDefault();lookup(\'\',true)}},true);\n'
ONE_TAP=r"""// ec700-one-tap-study: only explicit study text, always preserve normal answer/input taps.
const tapRegions='main .question h3,#practice .question,[data-vocab-tap],[data-ec240-en],[lang=en],.source-passage>p:first-of-type';
const tapBlocked=blockedSelector+',label,[data-ec240-word],[role=button],[role=radio]';
function studyTapWord(e){
 if((e.button!==undefined&&e.button!==0)||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.detail>1)return null;
 const target=e.target;if(!target?.closest||target.closest(tapBlocked))return null;
 const selected=window.getSelection?.();if(selected&&!selected.isCollapsed&&selected.toString().trim())return null;
 const x=e.clientX,y=e.clientY;
 let region=target.closest(tapRegions);
 if(!region){region=[...document.querySelectorAll(tapRegions)].find(el=>{const a=el.getBoundingClientRect();return x>=a.left&&x<=a.right&&y>=a.top&&y<=a.bottom})}
 if(!region||region.closest('label,button,a,dialog,#ec700-quick,.ec700vs-dialog'))return null;
 function find(node,offset=null){
  if(!node||node.nodeType!==3||!region.contains(node)||node.parentElement?.closest(tapBlocked))return null;
  const raw=node.textContent||'';
  for(const m of raw.matchAll(/[A-Za-z]+(?:['’\-][A-Za-z]+)*/g)){
   const start=m.index,end=start+m[0].length;
   if(offset!==null&&(offset<start||offset>end))continue;
   const range=document.createRange();range.setStart(node,start);range.setEnd(node,end);
   const rect=range.getBoundingClientRect();
   if(!rect.width||!rect.height||x<rect.left-2||x>rect.right+2||y<rect.top-2||y>rect.bottom+2)continue;
   if(!valid(m[0]))return null;
   return {term:m[0],rect:{left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom}};
  }
  return null;
 }
 let node,offset;
 if(document.caretPositionFromPoint){const pos=document.caretPositionFromPoint(x,y);node=pos?.offsetNode;offset=pos?.offset}
 if(!node&&document.caretRangeFromPoint){const r=document.caretRangeFromPoint(x,y);node=r?.startContainer;offset=r?.startOffset}
 const viaCaret=find(node,Number.isInteger(offset)?offset:null);if(viaCaret)return viaCaret;
 // Touch Chromium/Safari may expose an element rather than the text caret.
 // Search only the already visible tapped study region, not the whole page.
 const walker=document.createTreeWalker(region,NodeFilter.SHOW_TEXT);let t,n=0;
 while((t=walker.nextNode())&&n++<80){const hit=find(t);if(hit)return hit}
 return null;
}
function openStudyTap(hit){if(!hit)return;clearTimeout(selectionTimer);selectionSignature='';quick(hit.term,hit.rect)}
let touchStart=null,lastTouch=null;
document.addEventListener('touchstart',e=>{const t=e.changedTouches?.[0];touchStart=t&&e.touches.length===1?{x:t.clientX,y:t.clientY,at:Date.now(),target:e.target}:null},{capture:true,passive:true});
document.addEventListener('touchcancel',()=>{touchStart=null},{capture:true,passive:true});
document.addEventListener('touchend',e=>{
 const a=touchStart,t=e.changedTouches?.[0];touchStart=null;
 if(!a||!t||Date.now()-a.at>450||Math.hypot(a.x-t.clientX,a.y-t.clientY)>10)return;
 const target=document.elementFromPoint(t.clientX,t.clientY)||a.target;
 const hit=studyTapWord({target,clientX:t.clientX,clientY:t.clientY});
 if(hit){lastTouch={x:t.clientX,y:t.clientY,at:Date.now()};openStudyTap(hit)}
},{capture:true,passive:true});
document.addEventListener('click',e=>{
 if(lastTouch&&Date.now()-lastTouch.at<700&&Math.hypot(lastTouch.x-e.clientX,lastTouch.y-e.clientY)<12)return;
 openStudyTap(studyTapWord(e));
},true);
"""
def patch_assist(s,js,dic):
    if 'ec700-full-vocab-search' not in s:
        old="const exam=(rel==='v120/index.html'&&query.get('tab')==='exams')||(/^pro-v\\d+\\.html$/.test(rel)&&query.get('page')==='exam')||((rel==='program-v86.html'||rel==='v86/program-v86.html')&&query.get('skill')==='exams');"
        s=replace(s,old,STRICT)
        s=replace(s,'await lookup(w)};return dialog}', 'await legacyLookup(w)};return dialog}')
        s=replace(s,'async function lookup(w){','async function legacyLookup(w){')
        s=replace(s,'d.close();lib.show(w)','d.close();lib.show(w,{legacy:true})')
        s=replace(s,"let bar=document.getElementById('ec241-global');",HELPER+"let bar=document.getElementById('ec241-global')||(rel==='v700/index.html'?document.querySelector('.top-actions'):null);")
        s=replace(s,"bar.insertBefore(b,bar.querySelector('#ec241-menu'))","bar.insertBefore(b,bar.querySelector('#ec241-menu,#themeButton'))")
        s=replace(s,'window.EC260Assist={lookup,ensure};',"document.querySelectorAll('[data-full-vocab]').forEach(b=>b.onclick=()=>lookup('',true));\nwindow.EC260Assist={lookup,ensure};")
    if 'ec700-selection-quick' not in s:
        s=replace(s,"document.querySelectorAll('[data-full-vocab]').forEach(b=>b.onclick=()=>lookup('',true));",SELECTION.rstrip())
        s=replace(s,'window.EC260Assist={lookup,ensure};','window.EC260Assist={lookup,ensure,quick};')
    if 'ec700-one-tap-study' not in s:
        s=replace(s,'window.EC260Assist={lookup,ensure,quick};',ONE_TAP+'window.EC260Assist={lookup,ensure,quick};')
    s,n=re.subn(r'v700/vocab-search\.js\?v=(?:__JS_HASH__|[a-f0-9]{12})','v700/vocab-search.js?v='+js,s);check(n==2,'Bad search loader anchors')
    s,n=re.subn(r"load\('v240/dictionary\.js(?:\?v=[a-f0-9]{12})?'\)", "load('v240/dictionary.js?v="+dic+"')",s);check(n==1,'Bad dictionary loader anchor')
    return s
QUICK_INLINE="// ec700-quick-inline\nfunction quickInline(x){const b=x.getBoundingClientRect();if(window.EC260Assist?.quick){window.EC260Assist.quick(x.dataset.ec240Word,{left:b.left,right:b.right,top:b.top,bottom:b.bottom});return}show(x.dataset.ec240Word)}\ndocument.addEventListener('click',e=>{let x=e.target.closest?.('[data-ec240-word]');if(!x)return;e.preventDefault();e.stopPropagation();const sel=window.getSelection?.();if(sel&&!sel.isCollapsed&&sel.toString().trim())return;quickInline(x)},true);\ndocument.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('[data-ec240-word]')){e.preventDefault();quickInline(e.target)}});\n"
def patch_dictionary(s,js):
    if 'ec700-full-vocab-inline' not in s:
        s=replace(s,'function show(w){',INLINE+'function show(w,options={}){if(!options.legacy&&fullLookup(w))return;')
        s=replace(s,"el.closest('#ec240-dictionary,button,input,textarea,select,[contenteditable=true]')","el.closest('#ec240-dictionary,#ec700-vocab-search,button,input,textarea,select,[contenteditable=true]')")
    if 'ec700-quick-inline' not in s:
        s=replace(s,'#ec240-dictionary,#ec700-vocab-search,button','#ec240-dictionary,#ec700-vocab-search,#ec700-quick,button')
        start=s.index("document.addEventListener('click',e=>{let x=e.target.closest('[data-ec240-word]');")
        end=s.index('window.EC240Dictionary=',start)
        s=s[:start]+QUICK_INLINE+s[end:]
    # Real desktop Chrome drags initiated on a tabindex=0 span focus the
    # inline "button" and collapse selection. Keep normal text spans (click
    # lookup still delegated); the separate Tra từ control retains keyboard
    # access, without hundreds of tab stops inside each passage.
    old_word="if(lookup(m[0])){span.classList.add('known');span.tabIndex=0;span.setAttribute('role','button');span.setAttribute('aria-label','Tra '+m[0])}"
    new_word="span.style.userSelect='text';span.style.webkitUserSelect='text';if(lookup(m[0])){span.classList.add('known')}"
    if old_word in s:s=replace(s,old_word,new_word)
    check(s.count(new_word)==1,'Inline words must be selectable text')
    if 'window.EC240Dictionary={lookup,show,say,save};' in s:s=replace(s,'window.EC240Dictionary={lookup,show,say,save};','window.EC240Dictionary={lookup,show,say,save,stop:stopOwn};')
    s,n=re.subn(r'v700/vocab-search\.js\?v=(?:__JS_HASH__|[a-f0-9]{12})','v700/vocab-search.js?v='+js,s);check(n==1,'Bad inline module anchor')
    return s
def pin_script(s,name,h,append=False):
    pattern=r'(<script defer src="\.\./'+re.escape(name)+r')(?:\?v=[A-Za-z0-9-]+)?("></script>)'
    s,n=re.subn(pattern,lambda m:m.group(1)+'?v='+h+m.group(2),s)
    if n==0 and append:
        s=replace(s,'</head>','<script defer src="../'+name+'?v='+h+'"></script></head>');n=1
    check(n==1,'Missing/duplicate entry '+name)
    return s
def patch_html(rel,s,assist,dic):
    s=pin_script(s,'v260/assist.js',assist,append=rel in ('v700/index.html','v700/vocab-study.html','v700/grammar-practice.html'))
    if rel in ('v201/v700.html','v700/vocab-study.html'):s=pin_script(s,'v240/dictionary.js',dic)
    if rel=='v700/vocab-study.html' and 'data-full-vocab' not in s:
        s=replace(s,'<span>Mục từ có nghĩa</span>','<span>Mục trong bộ thẻ hiện tại</span>')
        s=replace(s,'không cần tài khoản.</p></div>','không cần tài khoản.</p><button type="button" data-full-vocab>Mở Tra từ · toàn bộ kho từ vựng</button></div>')
    if rel=='v700/grammar-practice.html':
        if 'data-full-vocab' not in s:
            s=replace(s,'<button id="start-round" class="primary">Bắt đầu lượt luyện</button>','<button id="start-round" class="primary">Bắt đầu lượt luyện</button><button type="button" data-full-vocab>Tra toàn bộ từ vựng</button>')
        # The answer/explanation still appear only after answering, separate optional lookup.
    if rel=='v700/index.html':
        # The adaptive/topics overlays run after vocabulary and pin the actual patched
        # app digest; do not reset that verified cache key during idempotence tests.
        if not re.search(r'<script defer src="app\.js\?v=(?:adaptive|topics)-[0-9a-f]{12}"></script>',s):
            s,n=re.subn(r'(<script defer src="app\.js)(?:\?v=[A-Za-z0-9-]+)?("></script>)',r'\g<1>?v=wordforms-1\2',s);check(n==1,'Missing app script')
    if rel=='v700/vocab-study.html':
        s,n=re.subn(r'(<script defer src="vocab-study\.js)(?:\?v=[A-Za-z0-9-]+)?("></script>)',r'\g<1>?v=wordforms-sense-2\2',s);check(n==1,'Missing practice script')
        s=s.replace('Tìm từ hoặc nghĩa<input','Tìm trong kho đang học<input')
    return s
def patch_hub(s):
    old='Mở phòng học từ →</a><a class="secondary" href="vocab-study.html?scope=due">'
    new='Mở phòng học từ →</a><button type="button" class="secondary" data-full-vocab>Tra toàn bộ từ vựng →</button><a class="secondary" href="vocab-study.html?scope=due">'
    if new in s:check(s.count(new)==1,'Duplicate glossary entry');return s
    return replace(s,old,new)
def atomic(p,raw):
    with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as f:f.write(raw);f.flush();tmp=f.name
    os.chmod(tmp,0o644);os.replace(tmp,p)
def install(site):
    # Parse+validate sources and generate all payloads before writing anything.
    d=build(site);out=outputs(d);js=hash_(out['v700/vocab-search.js'])[:12]
    dic=patch_dictionary((site/'v240/dictionary.js').read_text(),js).encode();dh=hash_(dic)[:12]
    assist=patch_assist((site/'v260/assist.js').read_text(),js,dh).encode();ah=hash_(assist)[:12]
    out.update({'v240/dictionary.js':dic,'v260/assist.js':assist})
    for rel in ('v700/index.html','v201/v700.html','v120/v700.html','v700/vocab-study.html','v700/grammar-practice.html'):
        out[rel]=patch_html(rel,(site/rel).read_text(),ah,dh).encode()
    out['v700/app.js']=patch_hub((site/'v700/app.js').read_text()).encode()
    check(set(out)==EXTRA|MODIFIED,'Unexpected vocabulary output paths')
    for k,data in out.items():
        (site/k).parent.mkdir(parents=True,exist_ok=True)
        atomic(site/k,data)
    stats=d['stats'];print('Vocabulary search:',stats['headwords'],'terms/phrases,',stats['senses'],'meaning/POS pairs;',stats['releasedExams'],'released exams;',stats['courseDays'],'course days; summary bytes',len(out['v700/vocab-search-index.json']),'total bytes',sum(len(out[k]) for k in EXTRA))
    print('Summary SHA',hash_(out['v700/vocab-search-index.json']))
    return stats
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('site',type=Path);install(a.parse_args().site)
