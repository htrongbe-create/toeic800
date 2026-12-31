"""Assemble the unified English Compass site without changing existing lesson data.
Requires a fully assembled legacy Pages tree. Only public allowlisted files are installed.
"""
from pathlib import Path
import hashlib, json, re, shutil, subprocess, sys, zipfile
from pathlib import PurePosixPath

SRC=Path(__file__).resolve().parent
SITE=Path(sys.argv[1]).resolve()
V700=SITE/'v700'
DIRECT=('index.html','style.css','app.js','vocab-enrichment.js','vocab-layout.css','mini-reading.html','mini-listening.html','mini-listening.js','mini-listening.css','mini-listening-data.js')
SW=('sw-guide.js','sw-guide.css','course.html','course.js','course.css')
GENERATED=('v201/v700.html','v201/v700-app.js','v201/v700-lr.css','v201/v700-global.js','v120/v700.html','speaking-toeic-v700.html','writing-v700.html')
UPDATED=('v700/index.html','v700/style.css','v700/app.js','index.html','v600/index.html')
def insert(s, anchor, addition):
    assert s.count(anchor)==1, (anchor,s.count(anchor))
    return s.replace(anchor,addition+anchor,1)
def inject_vocab(path,prefix,globalpath):
    p=SITE/path
    h=p.read_text(encoding='utf-8')
    h=h.replace('src="../v241/global.js"',f'src="{globalpath}"').replace('src="./v241/global.js"',f'src="{globalpath}"')
    h=insert(h,'</head>',f'<link rel="stylesheet" href="{prefix}v700/vocab-layout.css?v=7003"><script defer src="{prefix}v700/vocab-enrichment.js?v=7003"></script>')
    p.write_text(h,encoding='utf-8')
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
assert (SITE/'v600/catalog.js').is_file()
V700.mkdir(exist_ok=True)
for name in DIRECT:
    assert (SRC/name).is_file(), 'Missing V700 asset '+name
    dest=V700/name
    if name not in ('index.html','style.css','app.js'):
        assert not dest.exists(), 'Unplanned overwrite '+str(dest)
    shutil.copyfile(SRC/name,dest)
for target in GENERATED:
    assert not (SITE/target).exists(), 'Unplanned overwrite '+target
subprocess.run([sys.executable,str(SRC/'enhance_lr.py'),str(SITE)],check=True)
subprocess.run([sys.executable,str(SRC/'sw-course-build.py'),str(SITE),str(SRC)],check=True)
# A versioned entry to the existing full exams and vocabulary bank, using original app/storage.
p=SITE/'v120/index.html';raw=p.read_text(encoding='utf-8')
html=raw.replace('../v600/index.html','../v700/index.html').replace('TOEIC 990 · V600','TOEIC 990 · Tự học')
(SITE/'v120/v700.html').write_text(html,encoding='utf-8')
for path,prefix,gpath in [('v201/v700.html','../','v700-global.js'),('v120/v700.html','../','../v201/v700-global.js'),('speaking-toeic-v700.html','./','./v201/v700-global.js'),('writing-v700.html','./','./v201/v700-global.js')]:
    inject_vocab(path,prefix,gpath)
# New verified original neural MP3 assets; only listed regular files are admitted.
manifest=json.loads((SRC/'mini-audio-manifest.json').read_text(encoding='utf-8'))
expected={row['file']:row for row in manifest}
names={f'mini-audio/l{i:02d}-{suffix}.mp3' for i in range(1,11) for suffix in ('q','a','b','c','all')}
assert len(expected)==len(manifest)==50 and set(expected)==names
audio=V700/'mini-audio';assert not audio.exists();audio.mkdir()
seen=set()
for i in range(1,6):
    with zipfile.ZipFile(SRC/f'mini-audio-{i:02d}.zip') as z:
        for m in z.infolist():
            q=PurePosixPath(m.filename)
            assert m.filename in expected and m.filename not in seen and len(q.parts)==2 and q.parts[0]=='mini-audio' and q.suffix=='.mp3' and not m.is_dir()
            row=expected[m.filename]
            assert m.file_size==row['bytes'] and m.file_size>500 and row['duration']>0.2
            b=z.read(m.filename);assert hashlib.sha256(b).hexdigest()==row['sha256'],m.filename
            (V700/q).write_bytes(b);seen.add(m.filename)
assert seen==names
# Canonical homepage: redirect existing entry links to the matching unified route.
p=SITE/'v600/index.html';raw=p.read_text(encoding='utf-8')
redirect="""<script id="ec700-canonical">{const q=new URLSearchParams(location.search),s=q.get('section'),map={home:'home',plan:'course',listening:'listening',reading:'reading',speaking:'speaking',writing:'writing',exam:'exam',vocab:'vocab'},groups=['communicate','technical','media','settings'];if(!s||Object.hasOwn(map,s)||groups.includes(s)){const dst=new URL('../v700/index.html',location.href);if(groups.includes(s))dst.searchParams.set('group',s);dst.hash=map[s]||(s?'library':'home');location.replace(dst.href)}}</script>"""
assert 'ec700-canonical' not in raw
p.write_text(insert(raw,'</head>',redirect),encoding='utf-8')
p=SITE/'index.html';raw=p.read_text(encoding='utf-8');assert 'location.replace(p+s);' in raw
raw=raw.replace('href="./v600/index.html"','href="./v700/index.html"').replace('Mở English Compass 990 · V600','Mở English Compass 990').replace('English Compass 990 · V600','English Compass 990').replace('q.has("tab")?"./v120/index.html"','q.has("tab")?"./v120/v700.html"').replace('q.has("skill")?"./v201/index.html":"./v600/index.html"','q.has("skill")?"./v201/v700.html":"./v700/index.html"')
p.write_text(raw,encoding='utf-8')
print('Installed V700 canonical entry, original learning modules and verified supplementary MP3s.')

subprocess.run([sys.executable,str(SRC/'install_shadowing.py'),str(SITE)],check=True)


subprocess.run([sys.executable,str(SRC/'install_captions.py'),str(SITE)],check=True)

subprocess.run([sys.executable,str(SRC/'install_dictation.py'),str(SITE)],check=True)

subprocess.run([sys.executable,str(SRC/'install_study_upgrade.py'),str(SITE)],check=True)


subprocess.run([sys.executable,str(SRC/'install_sentence_cues.py'),str(SITE)],check=True)


# Verified append-only expansion; installs media independently of legacy synthesis.
if '--defer-expansion' not in sys.argv:
    subprocess.run([sys.executable,str(SRC/'install_ec50.py'),str(SITE)],check=True)
