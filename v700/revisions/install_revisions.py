"""Install an independently approved immutable replacement registry; no old source changes."""
from pathlib import Path
import json,hashlib,re,zipfile,subprocess,shutil,sys,math
from patch_routes import apply,ROUTES
SRC=Path(__file__).resolve().parent
def digest(data):return hashlib.sha256(data).hexdigest()
def canonical(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'),sort_keys=True).encode()
def sha_obj(x):return digest(canonical(x))
def read(p):return json.loads(Path(p).read_text())
def check(ok,msg):
 if not ok:raise ValueError(msg)
def identities(g):return [g['id']]+[x['id'] for x in g['source']+g['questions']]
def revision_audio_ref(exam,sid,raw):
 return isinstance(sid,str) and re.fullmatch('v700-repair-(r[1-9][0-9]*)-'+exam.lower()+r'-p2-[0-9]{2}-s[1-4]',sid) is not None and raw=='v86-audio/revisions/'+sid.split('-')[2]+'/'+sid+'.mp3'
def registry(base,m,draft=False):
 check(m['schema']==1 and isinstance(m['revisions'],list),'Unknown revision schema')
 groups={g['id']:g for g in base};check(len(groups)==len(base),'Duplicate base group')
 lr=[g for g in base if g.get('track')=='toeic' and g.get('exam_type')=='LR'];ids={i for g in lr for i in identities(g)};active={g['exam']:'base' for g in lr};versions={(e,'base'):{} for e in active};audio={}
 for v in m['revisions']:
  e,r,parent=v['exam'],v['id'],v['parent'];check(e in active and active[e]==parent and re.fullmatch(r'r[1-9][0-9]*',r) and (e,r) not in versions,'Invalid revision chain')
  old=versions[e,parent];new=dict(old);seen=set()
  for p in v['replacements']:
   k=p['baseGroupId'];g=p['group'];prior=old.get(k,groups.get(k));anchor=groups.get(k);check(anchor and anchor['exam']==e and prior['id']==p['replacesId'] and k not in seen,'Wrong replacement anchor');seen.add(k)
   check(sha_obj(prior)==p['oldGroupSha256'] and sha_obj(g)==p['newGroupSha256'],'Changed revision group hash: '+k)
   part=g['part']
   check(all(g[x]==anchor[x] for x in ('exam','part','exam_type','track','examDuration')) and part in (2,5,6,7),'Wrong exam structure')
   check(len(g['questions'])==len(anchor['questions']) and len(g['source'])==len(anchor['source']),'Wrong group shape')
   if part in (2,5):
    check(len(g['questions'])==1 and len(g['source'])==(4 if part==2 else 0),'Wrong single-question group shape')
   elif part==6:
    check(len(g['questions'])==4 and len(g['source'])>0,'Wrong Part 6 group shape')
    check(g.get('documentCount')==anchor.get('documentCount'),'Changed Part 6 document count')
   else:
    check(2<=len(g['questions'])<=5 and g['documentCount']==anchor['documentCount'] and g.get('multiple')==anchor.get('multiple'),'Wrong Part 7 group shape')
   check(draft or g['contentReview']=='passed' and g['releaseApproved'] is True,'Unapproved revision group '+g['id'])
   code=anchor['id'].rsplit('-',1)[-1];prefix=f'v700-repair-{r}-{e.lower()}-p{part}-{code}';check(g['id']==prefix,'Invalid revision stable ID')
   for j,(q,aq) in enumerate(zip(g['questions'],anchor['questions'])):
    check(q['id']==prefix+f'-q{j+1}','Invalid revised question stable ID')
    check(q['part']==part and len(q['options'])==(3 if part==2 else 4) and q['correct']==aq['correct'] and 0<=q['correct']<len(q['options']),'Wrong answer structure')
    check(all(q.get(x) for x in ('en','vi','why','evidence','evidenceVi')) and all(o.get('en') and o.get('vi') and o.get('why') for o in q['options']),'Missing bilingual explanations')
    check(len(set(o['en'].casefold() for o in q['options']))==len(q['options']),'Repeated answer options')
    if part==7:
     fragments=[v.strip() for v in re.split(r'…|\.{3}',q['evidence']) if v.strip()]
     check(bool(fragments) and all(any(v in src['en'] for src in g['source']) for v in fragments),'Part 7 evidence not verbatim in source')
   for i in identities(g):
    check(i not in ids,'Duplicate revision identity '+i);ids.add(i)
   for j,src in enumerate(g['source']):
    check(src['id']==prefix+f'-s{j+1}','Wrong source stable ID')
    if part==2:
     check(revision_audio_ref(e,src['id'],src['plannedAudio']),'Wrong revision audio namespace')
     q=g['questions'][0];text=q if j==0 else q['options'][j-1]
     check(src['en']==text['en'] and src['vi']==text['vi'],'Actual source/option inconsistency')
     check(src['plannedAudio'] not in audio,'Duplicate audio reference');audio[src['plannedAudio']]=(src,j)
    else:
     check(src.get('en') and src.get('vi'),'Missing bilingual reading source')
     check({k:v for k,v in src.items() if k not in ('id','en','vi')}=={k:v for k,v in anchor['source'][j].items() if k not in ('id','en','vi')},'Reading source assets changed')
   new[k]=g
  check(bool(seen),'Empty revision');active[e]=r;versions[e,r]=new
 effective=[versions[g['exam'],active[g['exam']]].get(g['id'],g) if g.get('exam_type')=='LR' and g.get('track')=='toeic' else g for g in base]
 for e in active:
  for version in [r for (ex,r) in versions if ex==e]:
   gs=[versions[e,version].get(g['id'],g) for g in lr if g['exam']==e]
   counts={p:sum(len(g['questions']) for g in gs if g['part']==p) for p in range(1,8)}
   check(len(gs)==103 and list(counts.values())==[6,25,39,30,30,16,54],'Wrong exam structure after revision')
 return effective,audio
def read_published(site):
 p=site/'v700/revision-data.js'
 if not p.exists():return None
 s=p.read_text().strip();pre='window.EC700Revisions=';check(s.startswith(pre) and s.endswith(';'),'Invalid published revision registry');return json.loads(s[len(pre):-1])
def active_bank(site,base):
 m=read_published(site)
 return registry(base,m)[0] if m else base
def archive_assets(root,m,expected):
 # Exact manifest hash, every source actual asset, member and archive SHA.
 media=read(root/'media.json');check(sha_obj(media)==m['mediaSha256'],'Unbound revision media manifest')
 check(set(media)==set(expected),'Expected revision audio asset mismatch')
 out={}
 for a in m['archives']:
  path=root/a['file'];check(path.is_file() and not path.is_symlink() and re.fullmatch(r'media-r[0-9]+-[0-9]+\.zip',a['file']) and digest(path.read_bytes())==a['sha256'],'Archive hash mismatch')
  with zipfile.ZipFile(path) as z:
   for member in z.infolist():
    k=member.filename;check(not member.is_dir() and k in expected and k not in out and member.file_size==media[k]['bytes'],'Unexpected archive member '+k)
    raw=z.read(member);check(digest(raw)==media[k]['sha256'] and len(raw)>500,'Invalid revision MP3 '+k);out[k]=raw
 check(set(out)==set(expected),'Missing revised audio file')
 speech=read(root/'repair-audio-manifest.json');speechSource=root/'repair-listening-source.json';check(digest(speechSource.read_bytes())==speech['sourceSha256'] and digest((root/'repair-audio-manifest.json').read_bytes())==m['speechManifestSha256'],'Wrong author/audio source binding')
 qaPath=root/'repair-audio-qa-summary.json';qa=read(qaPath);check(digest(qaPath.read_bytes())==m['speechQaSha256'] and qa['sourceSha256']==speech['sourceSha256'] and qa['manifestSha256']==m['speechManifestSha256'],'Wrong speech QA binding')
 check(qa['count']==qa['independentASRMatches']==qa['browserPlaybackPassed']==speech['count']==len(expected) and qa['exactSourceAndMediaShaVerified'],'Unverified revision audio clip')
 check(digest((root/'repair-audio-asr.json').read_bytes())==qa['asrSha256'] and digest((root/'repair-playback.log').read_bytes())==qa['playbackLogSha256'],'Wrong paired speech evidence files')

 authored={s['plannedAudio']:s for g in read(speechSource) for s in g['source']}
 entries={x['path']:x for x in speech['entries']}
 check(set(entries)==set(expected)==set(authored),'Speech source list mismatch')
 for k,(s,i) in expected.items():
  ent=entries[k];check(authored[k]==s and ent['id']==s['id'] and ent['spoken']==((chr(64+i)+'. ') if i else '')+s['en'] and ent['sha256']==media[k]['sha256'] and ent['bytes']==media[k]['bytes'] and .1<float(ent['duration'])<30,'Spoken/source/MP3 mismatch '+k)
 return out
def verify_duration_proof(site,root,effective,strict=False):
 proof=read(root/'strict-audio-duration-proof.json')
 check(digest((site/'v600/strict-core.js').read_bytes())==proof['strictCoreSha256'],'Strict exam timing rules changed; redo revision duration QA')
 expected={};all_files=set()
 for e,oldplan in proof['plans'].items():
  gs=[g for g in effective if g.get('exam')==e and g.get('exam_type')=='LR' and g['part']<5]
  plan=[]
  for g in gs:
   sources=g['source'];clips=sources+(g['questions'] if g['part']>=3 else [])
   for i,c in enumerate(clips):
    plan.append({'file':c.get('plannedAudio') or c.get('audio'),'wait':(6500 if i==len(sources)-1 else 1200) if g['part']<=2 else (8000 if i>=len(sources) else 650),'question':i>=len(sources) and g['part']>=3})
  check(plan==oldplan,'Strict revision audio plan changed '+e)
  all_files.update(x['file'] for x in plan)
  total=sum(proof['assets'][x['file']]['seconds']+x['wait']/1000 for x in plan)
  check(total<2700 and abs(total-proof['stats'][e]['totalSeconds'])<.005,'Strict revision exceeds Listening time '+e)
 check(set(proof['assets'])==all_files,'Incomplete strict revision audio timing proof')
 missing=0
 for path,m in proof['assets'].items():
  f=(site/'v86'/path).resolve();check(f.is_relative_to(site),'Unsafe strict proof audio path')
  if not f.is_file():missing+=1;continue
  check(f.stat().st_size==m['bytes'] and digest(f.read_bytes())==m['sha256'],'Strict revision proof audio changed '+path)
 check(not strict or not missing,'Missing original strict revision audio: '+str(missing))
 print('Strict revision actual duration proof verified',len(all_files)-missing,'of',len(all_files),'files',proof['stats'])
def install(site,root=SRC):
 site=Path(site).resolve();root=Path(root).resolve();m=read(root/'manifest.json');base=read(site/'v86/v86-toeic.json')['lessons'];effective,expected=registry(base,m)
 candidate=root/'candidate-revisions.json';check(digest(candidate.read_bytes())==m['authorCandidateSha256'],'Wrong authored candidate hash')
 authored=read(candidate);registry(base,authored,draft=True)
 check(len(authored['revisions'])==len(m['revisions']),'Changed authored revision count')
 for av,fv in zip(authored['revisions'],m['revisions']):
  check({k:v for k,v in av.items() if k!='replacements'}=={k:v for k,v in fv.items() if k!='replacements'} and len(av['replacements'])==len(fv['replacements']),'Changed authored revision metadata')
  for ap,fp in zip(av['replacements'],fv['replacements']):
   check({k:v for k,v in ap.items() if k not in ('group','newGroupSha256')}=={k:v for k,v in fp.items() if k not in ('group','newGroupSha256')},'Changed authored anchor')
   check({k:v for k,v in ap['group'].items() if k not in ('contentReview','releaseApproved')}=={k:v for k,v in fp['group'].items() if k not in ('contentReview','releaseApproved')},'Approved group content differs from reviewed author')

 old=read_published(site)
 if old:check(m['revisions'][:len(old['revisions'])]==old['revisions'],'Published revision changed/removed')
 else:
  for name,(target,_,_) in ROUTES.items():
   pristine=root/'pristine'/(name+'.js');check((site/target).is_file() and (site/target).read_bytes()==pristine.read_bytes(),'Unexpected baseline UI bytes: '+target)
 assets=archive_assets(root,m,expected)
 for k,b in assets.items():
  target=site/'v86'/k;check(target.resolve().is_relative_to(site/'v86') and not target.is_symlink(),'Unsafe revision audio target')
  if target.exists():check(target.read_bytes()==b,'Published revision audio changed')
 for k,b in assets.items():
  target=site/'v86'/k;target.parent.mkdir(parents=True,exist_ok=True)
  if not target.exists():target.write_bytes(b)
 verify_duration_proof(site,root,effective)
 (site/'v700/revision-data.js').write_text('window.EC700Revisions='+json.dumps(m,ensure_ascii=False,separators=(',',':'))+';\n')
 # Avoid silently overwriting a subsequently improved V700 UI with old templates.
 for template,canonical_name in [('hub.js','app.js'),('drill.js','lr-study.js')]:
  official=root.parent/canonical_name
  check(official.is_file() and official.read_bytes()==(root/'pristine'/template).read_bytes(),'Update reviewed revision template alongside changed V700 source: '+canonical_name)
 apply(site,root/'pristine',root)
 return effective
if __name__=='__main__':install(Path(sys.argv[1]))
