"""Append independent, QA-backed audio revisions without altering previous registry or media."""
from pathlib import Path
import hashlib,json,re,zipfile,subprocess,sys
from collections import Counter
ROOT=Path(__file__).resolve().parent
PRIOR_SHA='caa8314e867e9aa549995484aa72cc7d3ee59d59a62fbb5ba5646039bb2f0832'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
REG='v700/revision-data.js'
REPORT='v700/quality-lr06-part2-report.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def canonical(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'),sort_keys=True).encode()
def read(p):return json.loads(p.read_bytes())
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def duration(p):
    return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',str(p)]))
def public_paths(root):
    m=read(root/'manifest.json')
    return {REPORT}|{'v86/'+p for p in m['media']}
def install(site,src,strict=True):
    site=Path(site).resolve();src=Path(src).resolve();root=src/'lr06-part2-quality';m=read(root/'manifest.json')
    assert m['version']==1 and m['priorRegistrySha256']==PRIOR_SHA
    raw=(site/REG).read_bytes();reg=parse_js(raw)
    # A release can be installed twice but may never overwrite the baseline or an archive.
    if 'part2LR06QualityRevisions' in reg:
        previous=reg.copy();previous.pop('part2LR06QualityRevisions')
        assert reg['revisions'][-len(m['revisions']):]==m['revisions']
        previous['revisions']=reg['revisions'][:-len(m['revisions'])]
        assert sha(js(previous))==PRIOR_SHA
    else:
        assert sha(raw)==PRIOR_SHA
        previous=reg
    assert sha((site/'v86/v86-toeic.json').read_bytes())==BANK_SHA
    bank=read(site/'v86/v86-toeic.json')['lessons']
    assert len(m['revisions'])==1 and m['revisions'][0]['exam']=='LR06' and m['revisions'][0]['id']=='r2' and m['revisions'][0]['parent']=='r1' and len(m['revisions'][0]['replacements'])==25
    for v in m['revisions']:
        for p in v['replacements']:
            g=p['group'];assert g['releaseApproved'] is True and g['contentReview']=='passed'
            assert len(g['source'])==4 and len(g['questions'])==1 and g['part']==2
    # Old registry validation remains unmodified.
    sys.path.insert(0,str(src/'revisions'))
    from install_revisions import registry
    combined={**previous,'revisions':previous['revisions']+m['revisions']}
    effective,paths=registry(bank,combined)
    oldgroups=[g for v in previous['revisions'] for p in v['replacements'] for g in [p['group']]]
    oldpaths={s['plannedAudio'] for g in oldgroups if g['part']==2 for s in g['source']}
    new=set(paths)-oldpaths;assert new==set(m['media']) and len(new)==100
    # All source speech strings and QA result manifest are hash-bound, one row per audio.
    for filename,expected in m['proofs'].items():
        assert re.fullmatch(r'[A-Za-z0-9_-]+\.json',filename)
        assert sha((root/filename).read_bytes())==expected
    speech=read(root/'audio-manifest.json');asr=read(root/'asr-final.json');qa=read(root/'qa-final.json')
    assert speech['count']==len(new)==asr['sampleCount']==len(asr['results'])==qa['count']
    assert qa['contentReview']=='independent-25-of-25' and qa['contentVerified']==len(new)
    assert sha((root/'audio-manifest.json').read_bytes())==qa['audioManifestSha256']
    assert sha((root/'asr-final.json').read_bytes())==qa['asrSha256']
    assert sha((root/'asr-raw.json').read_bytes())==qa['asrRawSha256']
    assert sha((root/'asr-second-pass.json').read_bytes())==qa['asrSecondPassSha256']
    assert sha((root/'asr-content-pass.json').read_bytes())==qa['asrContentPassSha256']
    assert sha((root/'candidate-audio-groups.json').read_bytes())==speech['sourceSha256']
    authored={g['id']:g for g in read(root/'candidate-audio-groups.json')}
    approved={p['group']['id']:p['group'] for v in m['revisions'] for p in v['replacements']}
    assert set(authored)==set(approved)
    for k,g in approved.items():
        assert {a:b for a,b in g.items() if a not in ('contentReview','releaseApproved')}=={a:b for a,b in authored[k].items() if a not in ('contentReview','releaseApproved')}
    entries={e['path']:e for e in speech['entries']};asr_rows={e['id']:e for e in asr['results']}
    assert set(entries)==new and len(asr_rows)==100
    assets={}
    for a in m['archives']:
        name=a['file'];assert re.fullmatch(r'lr06-audio-\d{2}\.zip',name)
        raw=(root/name).read_bytes();assert sha(raw)==a['sha256']
        with zipfile.ZipFile(root/name) as z:
            for member in z.infolist():
                p=member.filename;assert p in new and p not in assets and not member.is_dir()
                blob=z.read(member);r=m['media'][p];assert len(blob)==r['bytes'] and sha(blob)==r['sha256']
                assets[p]=blob
    assert set(assets)==new
    for p in sorted(new):
        source,index=paths[p];ent=entries[p];a=asr_rows[source['id']];r=m['media'][p];spoken=(chr(64+index)+'. ' if index else '')+source['en']
        assert ent['id']==source['id'] and ent['spoken']==spoken and ent['sha256']==r['sha256'] and ent['bytes']==r['bytes']
        assert a['sha256']==r['sha256'] and a['expected']==spoken and a['status'] in ('match','normalized-content-match')
        assert a['voice']==ent['voice'] and .45<ent['duration']<30
        if a['status']=='normalized-content-match':
            assert a.get('normalizationRationale') and a.get('contentRecognition')
        assert ent['voice'] in {'en-US-GuyNeural','en-US-AriaNeural','en-GB-RyanNeural','en-GB-SoniaNeural','en-AU-WilliamNeural','en-AU-NatashaNeural','en-CA-LiamNeural','en-CA-ClaraNeural'}
        target=(site/'v86'/p).resolve();assert target.is_relative_to(site/'v86')
        if target.exists():assert target.read_bytes()==assets[p]
        else:target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(assets[p])
        assert abs(duration(target)-ent['duration'])<.005
    # Confirm every actual clip of each whole affected exam fits the official 45-minute listening timing.
    # This is intentionally mandatory on full release runners, optional only on sparse fixtures.
    old_proof=read(root/'prior-media-proof.json');assert old_proof['exam']=='LR06' and old_proof['priorClips']==151
    original_assets={x['path']:x for x in old_proof['assets']}
    assert len(original_assets)==151
    for g in effective:
        if g.get('exam')!='LR06' or g['part'] not in (1,3,4):continue
        for c in g['source']+(g['questions'] if g['part']>=3 else []):
            ref=c.get('plannedAudio') or c.get('audio');record=original_assets.pop(ref)
            f=(site/'v86'/ref).resolve();assert f.is_relative_to(site)
            if f.exists():assert sha(f.read_bytes())==record['sha256'] and f.stat().st_size==record['bytes']
            else:assert not strict
    assert not original_assets
    stats={};missing=[]
    for e in ['LR06']:
        seconds=0;clip_count=0
        for g in effective:
            if g.get('exam')!=e or g.get('exam_type')!='LR' or g['part']>4:continue
            clips=g['source']+(g['questions'] if g['part']>=3 else [])
            for i,c in enumerate(clips):
                ref=c.get('plannedAudio') or c.get('audio');target=(site/'v86'/ref).resolve();assert target.is_relative_to(site)
                if not target.exists():missing.append(ref);continue
                wait=(6500 if i==len(g['source'])-1 else 1200) if g['part']<=2 else (8000 if i>=len(g['source']) else 650)
                seconds+=duration(target)+wait/1000;clip_count+=1
        stats[e]={'actualFiles':clip_count,'scheduledSeconds':round(seconds,3)}
        assert seconds<2700,(e,seconds)
    assert not strict or not missing, f'Missing {len(missing)} original timing audio files'
    combined['part2LR06QualityRevisions']={'manifestSha256':sha((root/'manifest.json').read_bytes()),'priorRegistrySha256':PRIOR_SHA,'newAudioCount':len(new),'newGroups':25}
    (site/REG).write_bytes(js(combined))
    (site/REPORT).write_text(compact({'schema':1,'groups':25,'audioClips':100,'strictTiming':stats,'fullTimingVerified':not missing,'source':'Microsoft neural speech; original self-authored simulations, not ETS recordings'})+'\n')
    print('PASS immutable prior registry and 25 new groups; 100 audio checksums, independent ASR and whole-form timing:',stats,'missing',len(missing))
    return stats
