"""Install verified sentence boundaries without modifying the original LR bank/MP3."""
from pathlib import Path
import hashlib,json,re,shutil,sys
from install_ec50 import legacy_audio_ref
SRC=Path(__file__).resolve().parent
SITE=Path(sys.argv[1]).resolve()
datafile=SRC/'sentence-cues.js';raw=datafile.read_text(encoding='utf-8').strip();prefix='window.EC700SentenceCues='
assert raw.startswith(prefix) and raw.endswith(';')
rows=json.loads(raw[len(prefix):-1])
bank=json.loads((SITE/'v86/v86-toeic.json').read_text())['lessons']
sources={s['id']:(s,g) for g in bank if g.get('part') in (3,4) and g.get('exam_type')=='LR' for s in g['source']}
for key,row in rows.items():
    s,g=sources[key]
    assert row['sourceId']==s['id']==key and row['exam']==g['exam'] and row['part']==g['part'] and row['group']==g['id']
    assert row['audio']==s['plannedAudio'] and legacy_audio_ref(g['exam'],s['id'],row['audio'])
    text=re.sub(r'^[WMBFAN](?:[0-9]+)?:\s*','',s['en']).strip()
    cs=row['cues'];assert ((len(cs)==1 and row.get('single') and row['method']=='original-single') or (len(cs)>1 and not row.get('single') and row['match']>=.92 and row['method'] in ('asr+pause','asr+pause+forced'))) and ' '.join(c['en'] for c in cs)==text
    assert cs[0]['start']==0 and abs(cs[-1]['end']-row['duration'])<.005
    assert all(c['end']-c['start']>=.55 for c in cs)
    assert all(abs(a['end']-b['start'])<.005 for a,b in zip(cs,cs[1:]))
    audio=(SITE/'v86'/row['audio']).resolve()
    assert audio.is_relative_to(SITE)
    if '--verify-audio' in sys.argv or audio.exists():
        assert audio.is_file() and hashlib.sha256(audio.read_bytes()).hexdigest()==row['sha256'],audio
print('Validated',len(rows),'original MP3 references with',sum(len(r['cues']) for r in rows.values() if not r.get('single')),'sentence ranges and',sum(bool(r.get('single')) for r in rows.values()),'original single sentences')
for name in ('index.html','app.js','dictation.css','sentence-cues.js'):
    shutil.copy2(SRC/name,SITE/'v700'/name)
shutil.copy2(SRC/'lr-study.js',SITE/'v201/v700-app.js')
p=SITE/'v201/v700.html';h=p.read_text(encoding='utf-8')
assert h.count('src="v700-app.js?v=7007"')==1 and h.count('dictation.css?v=7006')==1, 'Expected current LR entry'
h=h.replace('src="v700-app.js?v=7007"','src="v700-app.js?v=7009"').replace('dictation.css?v=7006','dictation.css?v=7009')
h=h.replace('<script defer src="v700-app.js?v=7009"></script>','<script defer src="../v700/sentence-cues.js?v=7009"></script><script defer src="v700-app.js?v=7009"></script>')
p.write_text(h,encoding='utf-8')
