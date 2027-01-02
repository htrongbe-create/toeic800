"""Append-only LR expansion. An exam is advertised only after validated complete assets.

Source v700/ec50/manifest.json tracks contiguous exams past LR24. All data/archive
hashes and original LR/legacy lessons are checked before publishing. The normal
source build and artifact upgrade use the same implementation.
"""
from pathlib import Path, PurePosixPath
import argparse, collections, hashlib, json, math, re, shutil, subprocess, sys, unicodedata, zipfile

SRC=Path(__file__).resolve().parent
EXPECTED={1:6,2:25,3:39,4:30,5:30,6:16,7:54}
GROUPS={1:(6,1),2:(25,1),3:(13,3),4:(10,3),5:(30,1),6:(4,4)}
LEGACY=24
LEGACY_RECORDS=2563
LEGACY_CANON_SHA='1b2398ce98297818d4764c07e18311f7ca1dd85d880fb7c61505e1c9c89af31a'
BASE_IDS=[f'LR{i:02d}' for i in range(1,LEGACY+1)]
MANIFEST='ec50/manifest.json'
UI_FILES=('index.html','app.js','grammar-practice.html','dictation.css')
BANK='v86/v86-toeic.json'
PUBLIC_EXTRA={'v700/exam-bank.js','v120/v700-app.js','v700/listening-library.html','v700/listening-library.js','v700/listening-library.css','v700/listening-availability.json'}
PUBLIC_MODIFIED={BANK,*('v700/'+f for f in UI_FILES),'v120/v700.html','v700/sentence-cues.js','v201/v700-app.js','v201/v700.html'}
MAX_ARCHIVE=1_000_000

# Exact original source path namespaces observed in the immutable LR01–24 bank.
# A legacy cue may reference only its own source ID + .mp3 under this prefix.
LEGACY_AUDIO_PREFIX={
    **{f'LR{i:02d}':'v86-audio/' for i in range(1,6)},
    'LR06':'../v88/v88-audio/', 'LR07':'../v89/v89-audio/',
    **{f'LR{i:02d}':'../v90/v90-audio/' for i in range(8,11)},
    'LR11':'../v120/v120-audio/', 'LR12':'../v150/v150-audio/',
    'LR13':'../v180/v180-audio/', 'LR14':'../v200/v200-audio/',
    **{f'LR{i:02d}':f'../v{v}/audio/' for i,v in enumerate((280,300,320,340,360,400,450,500,550,600),15)}
}
def legacy_audio_ref(exam,source_id,ref):
    return (exam in LEGACY_AUDIO_PREFIX and isinstance(source_id,str)
            and bool(re.fullmatch(r'[A-Za-z0-9_-]+',source_id))
            and ref==LEGACY_AUDIO_PREFIX[exam]+source_id+'.mp3')


def check(ok,msg):
    if not ok: raise ValueError(msg)
def digest(raw): return hashlib.sha256(raw).hexdigest()
def canonical(d): return json.dumps(d,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def pretty(d): return (json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def norm(x): return re.sub(r'\s+',' ',re.sub(r"[^a-z0-9]+",' ',unicodedata.normalize('NFKC',x).casefold())).strip()
def field(o,k): return isinstance(o.get(k),str) and bool(o[k].strip())
def read(path): return json.loads(path.read_text(encoding='utf-8'))
def source_path(root,name):
    check(isinstance(name,str) and re.fullmatch(r'ec50/(?:manifest\.json|LR(?:2[5-9]|[34]\d|50)(?:-media(?:-\d\d)?|-cues|)\.(?:json|zip))',name),f'Unsafe source path {name!r}')
    p=root/name
    check(p.is_file() and not p.is_symlink(),f'Missing/unsafe source {name}')
    return p
def load_hashed(root,name,sha):
    p=source_path(root,name);raw=p.read_bytes()
    check(re.fullmatch('[0-9a-f]{64}',sha or '') and digest(raw)==sha,'Source hash mismatch: '+name)
    return raw
def get_manifest(root=SRC):
    p=root/MANIFEST
    check(p.is_file(),'Missing expansion manifest: '+str(p))
    m=read(p)
    check(isinstance(m,dict) and m.get('version')==1 and isinstance(m.get('exams'),list),'Wrong manifest schema')
    rows=m['exams'];check(len(rows)<=26,'Too many expansion exams')
    check([r.get('id') for r in rows]==[f'LR{i:02d}' for i in range(25,25+len(rows))],'Expansion IDs must be contiguous LR25–LR50')
    return m
def catalog(root=SRC):
    entries=get_manifest(root)['exams']
    return 'window.EC700ExamBank='+json.dumps({'version':1,'ids':BASE_IDS+[x['id'] for x in entries],'target':50},separators=(',',':'))+';\n'
def asset_path(path,eid,kind):
    if kind=='audio':
        p=r'v86-audio/ec50/[A-Za-z0-9_-]+\.mp3'
    else:
        p=r'v86-photos/ec50/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)'
    check(isinstance(path,str) and re.fullmatch(p,path),'Unsafe '+kind+' path '+repr(path))
    check(eid.casefold() in PurePosixPath(path).name.casefold(),f'{eid}: media filename must identify exam: {path}')
    return path
def context(g):
    return norm(' '.join(s.get('en','') for s in g.get('source',[])))
def signature(g,q):
    opts=tuple(sorted(norm(o.get('en','')) for o in q.get('options',[])))
    ctx=context(g) if g.get('part') in (3,4,6,7) else norm(g.get('image','')) if g.get('part')==1 else ''
    return (g.get('part'),ctx,norm(q.get('en','')),opts)
def signature_sets(lessons):
    ids=set();contexts=set();questions=set();plain_stems=set()
    for g in lessons:
        for x in [g,*g.get('questions',[]),*g.get('source',[])]:
            if x.get('id'):
                check(x['id'] not in ids,'Duplicate legacy ID '+x['id']);ids.add(x['id'])
        if g.get('exam_type')!='LR': continue
        if g.get('part') in (3,4,6,7): contexts.add(context(g))
        for q in g.get('questions',[]):
            questions.add(signature(g,q))
            if g.get('part') in (2,5): plain_stems.add(norm(q['en']))
    return ids,contexts,questions,plain_stems
def validate_groups(eid,groups,seen):
    ids,contexts,questions,plain_stems=seen
    check(isinstance(groups,list) and len(groups)==103,eid+': incorrect group count')
    counts=collections.Counter();assigned=[];required={}
    previous=0
    def ident(o):
        i=o.get('id');check(isinstance(i,str) and re.fullmatch(r'v700-'+eid.lower()+r'-[a-z0-9-]+',i or ''),'Invalid new ID '+repr(i))
        check(i not in ids,'Duplicate ID '+i);ids.add(i)
    def bilingual(o,label):
        check(field(o,'en') and field(o,'vi'),label+': English/Vietnamese text missing')
    def require(path,kind):
        path=asset_path(path,eid,kind)
        check(path not in required,'Duplicate media reference '+path)
        required[path]=kind
    for g in groups:
        ident(g);p=g.get('part')
        check(g.get('track')=='toeic' and g.get('exam_type')=='LR' and g.get('skill')=='section' and g.get('exam')==eid and g.get('examDuration')=={'listening':45,'reading':75},g['id']+': wrong exam/skill/duration')
        check(p in EXPECTED and p>=previous,g['id']+': bad Part ordering');previous=p
        check(field(g,'title') and field(g,'topic'),g['id']+': title/topic missing')
        src=g.get('source');qs=g.get('questions');check(isinstance(src,list) and isinstance(qs,list) and qs,g['id']+': source/questions schema')
        check(isinstance(g.get('vocab'),list) and bool(g['vocab']),g['id']+': vocabulary is empty')
        for s in src:
            ident(s);bilingual(s,s['id'])
            if p<=4: require(s.get('plannedAudio'),'audio')
        if p==1:
            check(len(src)==4,g['id']+': Part 1 requires four statements');require(g.get('image'),'photo')
        elif p==2:
            check(len(src)==4,g['id']+': Part 2 requires a prompt and three choices')
        elif p==3: check(len(src)>=2,g['id']+': Part 3 requires conversation')
        elif p==4: check(len(src)>0,g['id']+': Part 4 requires talk')
        elif p==5: check(not src,g['id']+': Part 5 should be a standalone sentence')
        else: check(bool(src),g['id']+': missing passage')
        if p in (3,4,6,7):
            c=context(g);check(c and c not in contexts,g['id']+': repeated passage/dialogue');contexts.add(c)
        if p in (3,4) and g.get('graphic'):
            gr=g['graphic'];check(field(gr,'title') and isinstance(gr.get('columns'),list) and gr['columns'] and isinstance(gr.get('rows'),list) and gr['rows'] and all(isinstance(row,list) and len(row)==len(gr['columns']) for row in gr['rows']),g['id']+': invalid graphic')
        for q in qs:
            ident(q);bilingual(q,q['id'])
            opts=q.get('options');correct=q.get('correct')
            check(q.get('part')==p and isinstance(opts,list) and len(opts)==(3 if p==2 else 4) and type(correct) is int and 0<=correct<len(opts) and field(q,'why'),q['id']+': bad answer schema')
            for opt in opts: bilingual(opt,q['id']+' choice')
            check(len({norm(x['en']) for x in opts})==len(opts),q['id']+': duplicate answer choices')
            sig=signature(g,q);check(sig not in questions,q['id']+': duplicate full question');questions.add(sig)
            if p in (2,5):
                stem=norm(q['en']);check(stem not in plain_stems,q['id']+': repeated Part 2/5 stem');plain_stems.add(stem)
            if p==1:
                check([norm(s['en']) for s in src]==[norm(o['en']) for o in opts],q['id']+': spoken statements and choices disagree')
            elif p==2:
                check(norm(src[0]['en'])==norm(q['en']) and [norm(s['en']) for s in src[1:]]==[norm(o['en']) for o in opts],q['id']+': spoken question or choices disagree')
            elif p in (3,4):
                require(q.get('plannedAudio'),'audio')
            counts[p]+=1
        assigned.append(g)
    check(dict(counts)==EXPECTED,eid+': incorrect question counts '+repr(counts))
    for p,(count,per) in GROUPS.items():
        gs=[g for g in assigned if g['part']==p];check(len(gs)==count and all(len(g['questions'])==per for g in gs),eid+': invalid groups Part '+str(p))
    single=[g for g in assigned if g['part']==7 and g.get('documentCount')==1];multi=[g for g in assigned if g['part']==7 and g.get('documentCount',0)>1]
    check(len(single)==10 and sum(len(g['questions']) for g in single)==29 and all(2<=len(g['questions'])<=4 for g in single) and len(multi)==5 and all(len(g['questions'])==5 for g in multi) and sorted(g['documentCount'] for g in multi)==[2,2,3,3,3],eid+': invalid Part 7 single/multiple passages')
    return required

def file_sanity(raw,kind,path):
    check(len(raw)>500,'Media too short: '+path)
    if kind=='audio':
        check(raw[:3]==b'ID3' or len(raw)>2 and raw[0]==0xff and raw[1]&0xe0==0xe0,'Not MP3: '+path)
    elif path.lower().endswith(('.jpg','.jpeg')): check(raw[:3]==b'\xff\xd8\xff' and raw[-2:]==b'\xff\xd9','Not JPEG: '+path)
    elif path.lower().endswith('.png'): check(raw[:8]==b'\x89PNG\r\n\x1a\n','Not PNG: '+path)
    elif path.lower().endswith('.webp'): check(raw[:4]==b'RIFF' and raw[8:12]==b'WEBP','Not WEBP: '+path)

def entries_for(root,entry,seen):
    eid=entry['id'];check(entry['lessons']==f'ec50/{eid}.json' and entry['media']==f'ec50/{eid}-media.json',eid+': wrong per-exam filenames')
    groups=json.loads(load_hashed(root,entry['lessons'],entry['lessonsSha256']))
    required=validate_groups(eid,groups,seen)
    meta=json.loads(load_hashed(root,entry['media'],entry['mediaSha256']))
    check(set(meta)==set(required),eid+': asset manifest does not exactly match required media')
    for path,row in meta.items():
        check(type(row.get('bytes')) is int and row['bytes']>500 and re.fullmatch('[0-9a-f]{64}',row.get('sha256','')),'Invalid asset manifest '+path)
        if required[path]=='audio':
            dur=row.get('duration')
            check(isinstance(dur,(int,float)) and math.isfinite(dur) and .2<=dur<180,'Invalid audio duration '+path)
    # Strict core adds exactly these waits. Confirm the complete playback fits a 45-minute section.
    secs=0
    for g in groups:
        p=g['part']
        if p>=5: continue
        sources=g['source'];clips=sources+(g['questions'] if p>=3 else [])
        for i,c in enumerate(clips):
            secs+=meta[c['plannedAudio']]['duration']+((6.5 if i==len(sources)-1 else 1.2) if p<=2 else (8 if i>=len(sources) else .65))
    check(secs<=2700,eid+f': strict section audio + pauses exceeds 45 min: {secs:.1f}s')
    files={}
    archives=entry.get('archives')
    check(isinstance(archives,list) and archives,eid+': no media archives')
    for i,a in enumerate(archives,1):
        expected=f'ec50/{eid}-media-{i:02d}.zip'
        check(a['file']==expected,'Incorrect archive order '+repr(a))
        p=source_path(root,a['file'])
        check(p.stat().st_size<=MAX_ARCHIVE,'Oversize media archive '+a['file'])
        load_hashed(root,a['file'],a['sha256'])
        with zipfile.ZipFile(p) as z:
            for zi in z.infolist():
                path=zi.filename
                check(path in required and path not in files and not zi.is_dir() and (zi.external_attr>>16)&0o170000 in (0,0o100000),'Unexpected/nonregular ZIP member '+path)
                row=meta[path]
                check(zi.file_size==row['bytes'] and zi.file_size<=MAX_ARCHIVE,'Asset size mismatch '+path)
                raw=z.read(zi)
                check(digest(raw)==row['sha256'],'Asset hash mismatch '+path)
                file_sanity(raw,required[path],path)
                files[path]=raw
    check(set(files)==set(required),eid+': missing media in archives')
    check(entry.get('cues')==f'ec50/{eid}-cues.json',eid+': missing sentence cues')
    cues=json.loads(load_hashed(root,entry['cues'],entry['cuesSha256']))
    expected={s['id']:(s,g) for g in groups if g['part'] in (3,4) for s in g['source']}
    check(set(cues)==set(expected),eid+': sentence cues do not cover every Part 3/4 source')
    for sid,row in cues.items():
        source,g=expected[sid];ref=source['plannedAudio'];duration=meta[ref]['duration']
        check(row['sourceId']==sid and row['exam']==eid and row['part']==g['part'] and row['group']==g['id'] and row['audio']==ref and row['sha256']==meta[ref]['sha256'] and abs(row['duration']-duration)<.03,sid+': cue identity/audio hash/duration mismatch')
        cs=row['cues'];plain=re.sub(r'^[WMBFAN](?:[0-9]+)?:\s*','',source['en']).strip()
        check(isinstance(cs,list) and cs and ' '.join(c['en'] for c in cs)==plain and abs(cs[0]['start'])<.005 and abs(cs[-1]['end']-row['duration'])<.005,sid+': cue text/endpoints mismatch')
        check(all(c['end']>c['start'] and c['end']-c['start']>=.2 for c in cs) and all(abs(a['end']-b['start'])<.005 for a,b in zip(cs,cs[1:])),sid+': invalid cue timing')
        check((len(cs)==1 and row.get('single') and row['method']=='tts-single') or (len(cs)>1 and not row.get('single') and row['method'] in ('tts-boundary+pause','tts-concat')),sid+': unsupported cue timing method')
    return groups,files,{'id':eid,'questions':200,'groups':103,'media':len(files),'strictSeconds':round(secs,1)}

def validate_source(root,legacy):
    m=get_manifest(root);seen=signature_sets(legacy);groups=[];files={};stats=[]
    for entry in m['exams']:
        gs,fs,s=entries_for(root,entry,seen)
        check(not set(fs)&set(files),'Repeated media across exams')
        groups+=gs;files.update(fs);stats.append(s)
    return groups,files,stats

def verify_legacy_sentence_rows(site, rows, lessons):
    # Keep the original ASR/pause/forced validation independent of the
    # expansion TTS methods. Permit only known safe legacy audio path shapes.
    expected={s['id']:(s,g) for g in lessons if g.get('exam_type')=='LR' and g.get('part') in (3,4) for s in g['source']}
    for sid,row in rows.items():
        check(sid in expected,'Unknown legacy sentence source '+sid)
        source,g=expected[sid]
        ref=row.get('audio','')
        check(row.get('sourceId')==sid and row.get('exam')==g['exam'] and row.get('group')==g['id'] and row.get('part')==g['part'] and ref==source['plannedAudio'],'Legacy cue source identity mismatch '+sid)
        check(legacy_audio_ref(g['exam'],sid,ref),'Unsafe/unexpected legacy cue audio path '+ref)
        audio=(site/'v86'/ref).resolve()
        check(audio.is_relative_to(site),'Legacy cue outside public site')
        if audio.exists(): check(audio.is_file() and digest(audio.read_bytes())==row['sha256'],'Legacy cue audio mismatch '+sid)
        text=re.sub(r'^[WMBFAN](?:[0-9]+)?:\s*','',source['en']).strip();cs=row['cues']
        check(((len(cs)==1 and row.get('single') and row['method']=='original-single') or (len(cs)>1 and not row.get('single') and row['match']>=.92 and row['method'] in ('asr+pause','asr+pause+forced'))) and ' '.join(c['en'] for c in cs)==text,'Legacy cue text or method mismatch '+sid)
        check(cs[0]['start']==0 and abs(cs[-1]['end']-row['duration'])<.005 and all(c['end']-c['start']>=.55 for c in cs) and all(abs(a['end']-b['start'])<.005 for a,b in zip(cs,cs[1:])),'Legacy cue timing mismatch '+sid)

def patch_v120(site):
    old=(site/'v120/app.js').read_text(encoding='utf-8')
    # Preserve original file and local storage. The dedicated V700 entry gets
    # dynamic labels and keeps its own URLs after a navigation or refresh.
    replacements={
      "url=(tab,extra='')=>'index.html?tab='":"url=(tab,extra='')=>'v700.html?tab='",
      "'24 đề độc lập theo cấu trúc 7 Part.":"ids.length+' đề độc lập theo cấu trúc 7 Part.",
      "'/25 đề mục tiêu gần · '":"'/50 đề mục tiêu · '",
      '<progress max="25" value=':'<progress max="50" value=',
      '24 đề soạn độc lập':'Đề soạn độc lập',
    }
    for a,b in replacements.items():
        check(old.count(a)==1,'Legacy V120 source anchor not found: '+a);old=old.replace(a,b)
    p=site/'v120/v700-app.js'
    p.write_text(old,encoding='utf-8')
    page=site/'v120/v700.html';s=page.read_text(encoding='utf-8')
    if 'src="app.js"' in s:
        check(s.count('src="app.js"')==1,'Legacy V120 entry anchor changed')
        s=s.replace('src="app.js"','src="v700-app.js?v=ec50"')
    else: check('src="v700-app.js?v=ec50"' in s or ('src="../v700/revision-core.js?v=' in s and bool(re.search(r'src="v700-app\.js\?v=[a-f0-9]{12}"',s))),'Legacy V120 entry does not match')
    page.write_text(s,encoding='utf-8')

def install(site,root=SRC):
    site=Path(site).resolve();p=site/BANK
    b=read(p);legacy=b['lessons'][:LEGACY_RECORDS]
    check(len(legacy)==LEGACY_RECORDS and digest(canonical(legacy))==LEGACY_CANON_SHA,'Original 24-exam and non-LR lesson records changed')
    allnew,media,stats=validate_source(root,legacy)
    existing=b['lessons'][LEGACY_RECORDS:]
    check(len(existing)<=len(allnew) and existing==allnew[:len(existing)] and len(existing)%103==0,'Existing expansion records changed, truncated or unrecognized')
    check(not set(media)&{str(x.relative_to(site/'v86')) for x in (site/'v86').rglob('*') if x.is_file() and ('/ec50/' not in str(x))},'Expansion media overlaps legacy files')
    # Preflight all collisions before making writes. Existing expansion files
    # must match byte-for-byte; no in-place changed audio/photos.
    for rel,raw in media.items():
        dst=site/'v86'/rel
        check(not dst.is_symlink() and dst.resolve().is_relative_to(site/'v86'),'Unsafe target '+rel)
        if dst.exists(): check(dst.is_file() and digest(dst.read_bytes())==digest(raw),'Existing expansion media changed: '+rel)
    known=set(media)
    for d in ('v86-audio','v86-photos'):
        folder=site/'v86'/d/'ec50'
        if folder.exists():
            check(not folder.is_symlink(),'Unsafe expansion directory')
            for f in folder.rglob('*'):
                check(f.is_file() and not f.is_symlink() and str(f.relative_to(site/'v86')) in known,'Unexpected existing expansion file '+str(f))
    # Install validated files without touching previous files or local progress keys.
    for rel,raw in media.items():
        dst=site/'v86'/rel
        if not dst.exists():
            dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(raw)
    if len(existing)!=len(allnew):
        b['lessons']=legacy+allnew
        tmp=p.with_suffix('.ec50-tmp');tmp.write_bytes(pretty(b));tmp.replace(p)
    v=site/'v700';v.mkdir(exist_ok=True)
    for name in (*UI_FILES,'listening-library.html','listening-library.js','listening-library.css'): shutil.copyfile(root/name,v/name)
    cat=catalog(root);(v/'exam-bank.js').write_text(cat,encoding='utf-8')
    h=v/'index.html';raw=h.read_text(encoding='utf-8').replace('exam-bank.js?v=ec50','exam-bank.js?v='+digest(cat.encode())[:12]);h.write_text(raw,encoding='utf-8')
    patch_v120(site)
    # Each previous cue is preserved; expansion cues are hash-bound to verified new media.
    original=(root/'sentence-cues.js').read_text(encoding='utf-8').strip()
    prefix='window.EC700SentenceCues='
    check(original.startswith(prefix) and original.endswith(';'),'Original sentence cues missing')
    rows=json.loads(original[len(prefix):-1]);verify_legacy_sentence_rows(site,rows,legacy);previous=(site/'v700/sentence-cues.js').read_text(encoding='utf-8').strip()
    check(previous.startswith(prefix) and previous.endswith(';'),'Malformed existing sentence cues');prev=json.loads(previous[len(prefix):-1])
    for entry in get_manifest(root)['exams']:
        rows.update(json.loads(load_hashed(root,entry['cues'],entry['cuesSha256'])))
    check(all(rows.get(k)==r for k,r in prev.items()),'Existing sentence cues changed')
    (v/'sentence-cues.js').write_text(prefix+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    shutil.copyfile(root/'lr-study.js',site/'v201/v700-app.js')
    html=site/'v201/v700.html';h=html.read_text(encoding='utf-8')
    h,n=re.subn(r'src="v700-app.js\?v=[A-Za-z0-9-]+"','src="v700-app.js?v='+digest((root/'lr-study.js').read_bytes())[:12]+'"',h);check(n==1,'Unexpected V201 player entry anchor')
    h,n=re.subn(r'src="../v700/sentence-cues.js\?v=[A-Za-z0-9-]+"','src="../v700/sentence-cues.js?v='+digest((v/'sentence-cues.js').read_bytes())[:12]+'"',h);check(n==1,'Unexpected V201 cue entry anchor')
    h,n=re.subn(r'\.\./v700/dictation.css\?v=[A-Za-z0-9-]+','../v700/dictation.css?v='+digest((root/'dictation.css').read_bytes())[:12],h);check(n==1,'Unexpected V201 CSS anchor')
    html.write_text(h,encoding='utf-8')
    revision_root=root/'revisions'
    if (revision_root/'manifest.json').exists():
        sys.path.insert(0,str(revision_root));from install_revisions import install as install_revision
        install_revision(site,revision_root)
    if (root/'option-reasons/manifest.json').is_file():
        from install_option_reasons import install as install_reasons
        install_reasons(site,root)
    if (root/'install_quality_revisions.py').is_file():
        from install_quality_revisions import install as install_pilot_revisions
        install_pilot_revisions(site,root)
    if (root/'install_reading_quality_revisions.py').is_file():
        from install_reading_quality_revisions import install as install_reading_quality
        install_reading_quality(site,root)
    if (root/'install_part7_quality_revisions.py').is_file():
        from install_part7_quality_revisions import install as install_part7_quality
        install_part7_quality(site,root)
    if (root/'install_part6_quality_revisions.py').is_file():
        from install_part6_quality_revisions import install as install_part6_quality
        install_part6_quality(site,root)
    if (root/'install_lr06_part2_quality.py').is_file():
        from install_lr06_part2_quality import install as install_lr06_part2_quality
        install_lr06_part2_quality(site,root)
    if (root/'install_lr01_part7_quality_revisions.py').is_file():
        from install_lr01_part7_quality_revisions import install as install_lr01_part7_quality
        install_lr01_part7_quality(site,root)
    if (root/'install_lr06_part7_quality_revisions.py').is_file():
        from install_lr06_part7_quality_revisions import install as install_lr06_part7_quality
        install_lr06_part7_quality(site,root)
    if (root/'install_lr07_part7_quality_revisions.py').is_file():
        from install_lr07_part7_quality_revisions import install as install_lr07_part7_quality
        install_lr07_part7_quality(site,root)
    if (root/'install_lr08_part7_quality_revisions.py').is_file():
        from install_lr08_part7_quality_revisions import install as install_lr08_part7_quality
        install_lr08_part7_quality(site,root)
    if (root/'install_lr09_part7_quality_revisions.py').is_file():
        from install_lr09_part7_quality_revisions import install as install_lr09_part7_quality
        install_lr09_part7_quality(site,root)
    if (root/'install_lr10_part7_quality_revisions.py').is_file():
        from install_lr10_part7_quality_revisions import install as install_lr10_part7_quality
        install_lr10_part7_quality(site,root)
    if (root/'install_lr11_part7_quality_revisions.py').is_file():
        from install_lr11_part7_quality_revisions import install as install_lr11_part7_quality
        install_lr11_part7_quality(site,root)
    if (root/'install_lr12_part7_quality_revisions.py').is_file():
        from install_lr12_part7_quality_revisions import install as install_lr12_part7_quality
        install_lr12_part7_quality(site,root)
    if (root/'install_lr13_part7_quality_revisions.py').is_file():
        from install_lr13_part7_quality_revisions import install as install_lr13_part7_quality
        install_lr13_part7_quality(site,root)
    if (root/'install_lr14_part7_quality_revisions.py').is_file():
        from install_lr14_part7_quality_revisions import install as install_lr14_part7_quality
        install_lr14_part7_quality(site,root)
    if (root/'install_reading_clarity.py').is_file():
        from install_reading_clarity import install as install_reading_clarity
        install_reading_clarity(site,root)
    if (root/'install_reading_bounded.py').is_file():
        from install_reading_bounded import install as install_reading_bounded
        install_reading_bounded(site,root)
    if (root/'install_reading_p5p6_next.py').is_file():
        from install_reading_p5p6_next import install as install_reading_p5p6_next
        install_reading_p5p6_next(site,root)
    if (root/'install_reading_followup.py').is_file():
        from install_reading_followup import install as install_reading_followup
        install_reading_followup(site,root)
    if (root/'install_reading_p7_completion.py').is_file():
        from install_reading_p7_completion import install as install_reading_p7_completion
        install_reading_p7_completion(site,root)
    if (root/'install_reading_grammar_completion.py').is_file():
        from install_reading_grammar_completion import install as install_reading_grammar_completion
        install_reading_grammar_completion(site,root)
    if (root/'install_vocab_search.py').is_file():
        from install_vocab_search import install as install_vocab_lookup
        install_vocab_lookup(site)
    if (root/'install_adaptive.py').is_file():
        from install_adaptive import install as install_adaptive_ui
        install_adaptive_ui(site)
    if (root/'install_backup.py').is_file():
        from install_backup import install as install_backup_ui
        install_backup_ui(site)
    if (root/'install_quality.py').is_file():
        from install_quality import install as install_quality_review
        install_quality_review(site,root)
    if (root/'install_vocab_topics.py').is_file():
        from install_vocab_topics import install as install_topic_vocab
        install_topic_vocab(site)
    size=sum(f.stat().st_size for f in site.rglob('*') if f.is_file());check(size<970_000_000,'Assembled site exceeds 970 MB conservative Pages limit');print('Current assembled bytes:',size,'headroom before 970 MB limit:',970_000_000-size)
    print('Preserved',len(legacy),'original lessons; publication includes',len(BASE_IDS)+len(stats),'LR exams.',json.dumps(stats,ensure_ascii=False))
    return stats

def vocabulary_publication_paths(root=SRC):
    if (root/'install_vocab_search.py').is_file():
        from install_vocab_search import EXTRA, MODIFIED
        return set(EXTRA),set(MODIFIED)
    return set(),set()

def publication_paths(root=SRC):
    # Used by release CI to enforce precise allowlisting. Data/media contents
    # are verified separately by install().
    result=set(PUBLIC_EXTRA)
    result.update(vocabulary_publication_paths(root)[0])
    if (root/'install_adaptive.py').is_file():
        from install_adaptive import PUBLIC_ADDED as adaptive_added
        result.update(adaptive_added)
    if (root/'install_backup.py').is_file():
        from install_backup import ASSETS as backup_assets
        result.update(f'v700/{x}' for x in backup_assets)

    for e in get_manifest(root)['exams']:
        meta=json.loads(load_hashed(root,e['media'],e['mediaSha256']))
        result.update('v86/'+asset_path(path,e['id'],'audio' if path.endswith('.mp3') else 'photo') for path in meta)
    revision_root=root/'revisions'
    if (revision_root/'manifest.json').exists():
        result.update(('v700/revision-data.js','v700/revision-core.js'))
        result.update('v86/'+x for x in read(revision_root/'media.json'))
    if (root/'option-reasons/manifest.json').is_file():
        result.add('v700/part2-option-reasons.js')
    if (root/'install_quality.py').is_file():
        from install_quality import PUBLIC_ADDED as quality_added
        result.update(quality_added)
    if (root/'install_vocab_topics.py').is_file():
        from install_vocab_topics import PUBLIC_ADDED as topic_public
        result.update(topic_public)
    if (root/'install_quality_revisions.py').is_file():
        from install_quality_revisions import public_paths as pilot_paths
        result.update(pilot_paths(root/'quality-revisions'))
    if (root/'install_reading_quality_revisions.py').is_file():
        from install_reading_quality_revisions import REPORT as reading_report
        result.add(reading_report)
    if (root/'install_part7_quality_revisions.py').is_file():
        from install_part7_quality_revisions import REPORT as part7_report
        result.add(part7_report)
    if (root/'install_part6_quality_revisions.py').is_file():
        from install_part6_quality_revisions import REPORT as part6_report
        result.add(part6_report)
    if (root/'install_lr06_part2_quality.py').is_file():
        from install_lr06_part2_quality import public_paths as lr06_paths
        result.update(lr06_paths(root/'lr06-part2-quality'))
    if (root/'install_lr01_part7_quality_revisions.py').is_file():
        from install_lr01_part7_quality_revisions import REPORT as lr01_part7_report
        result.add(lr01_part7_report)
    if (root/'install_lr06_part7_quality_revisions.py').is_file():
        from install_lr06_part7_quality_revisions import REPORT as lr06_part7_report
        result.add(lr06_part7_report)
    if (root/'install_lr07_part7_quality_revisions.py').is_file():
        from install_lr07_part7_quality_revisions import REPORT as lr07_part7_report
        result.add(lr07_part7_report)
    if (root/'install_lr08_part7_quality_revisions.py').is_file():
        from install_lr08_part7_quality_revisions import REPORT as lr08_part7_report
        result.add(lr08_part7_report)
    if (root/'install_lr09_part7_quality_revisions.py').is_file():
        from install_lr09_part7_quality_revisions import REPORT as lr09_part7_report
        result.add(lr09_part7_report)
    if (root/'install_lr10_part7_quality_revisions.py').is_file():
        from install_lr10_part7_quality_revisions import REPORT as lr10_part7_report
        result.add(lr10_part7_report)
    if (root/'install_lr11_part7_quality_revisions.py').is_file():
        from install_lr11_part7_quality_revisions import REPORT as lr11_part7_report
        result.add(lr11_part7_report)
    if (root/'install_lr12_part7_quality_revisions.py').is_file():
        from install_lr12_part7_quality_revisions import REPORT as lr12_part7_report
        result.add(lr12_part7_report)
    if (root/'install_lr13_part7_quality_revisions.py').is_file():
        from install_lr13_part7_quality_revisions import REPORT as lr13_part7_report
        result.add(lr13_part7_report)
    if (root/'install_lr14_part7_quality_revisions.py').is_file():
        from install_lr14_part7_quality_revisions import REPORT as lr14_part7_report
        result.add(lr14_part7_report)
    if (root/'install_reading_clarity.py').is_file():
        from install_reading_clarity import REPORT as clarity_report
        result.add(clarity_report)
    if (root/'install_reading_bounded.py').is_file():
        from install_reading_bounded import REPORT as bounded_report
        result.add(bounded_report)
    if (root/'install_reading_p5p6_next.py').is_file():
        from install_reading_p5p6_next import REPORT as next_p5p6_report
        result.add(next_p5p6_report)
    if (root/'install_reading_followup.py').is_file():
        from install_reading_followup import REPORT as followup_report
        result.add(followup_report)
    if (root/'install_reading_p7_completion.py').is_file():
        from install_reading_p7_completion import REPORT as p7_completion_report
        result.add(p7_completion_report)
    if (root/'install_reading_grammar_completion.py').is_file():
        from install_reading_grammar_completion import REPORT as grammar_completion_report
        result.add(grammar_completion_report)
    return result

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('site',type=Path);ap.add_argument('--catalog-only',action='store_true')
    args=ap.parse_args()
    if args.catalog_only:
        p=args.site/'v700';p.mkdir(parents=True,exist_ok=True);(p/'exam-bank.js').write_text(catalog(),encoding='utf-8')
    else: install(args.site)
