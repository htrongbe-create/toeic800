"""Offline candidate generator for authorized local MP3 speech. No production writes.
Dependencies: Python 3.12, FFmpeg, numpy, pocketsphinx 5.0.4, faster-whisper 1.2.1,
num2words 0.5.14. Supply a local Faster-Whisper English model; output candidates
and diagnostics only, then independently review and run the installer/regression.
Example: python v700/sentence-align-tool.py --site plan/site --exam LR02 --model MODEL --workdir /tmp/lr02
"""
import pathlib,json,re,difflib,subprocess,hashlib,math,collections,sys,argparse,shutil,unicodedata
import numpy as np
from pocketsphinx import Decoder
from num2words import num2words
R=None
def plain(s):return re.sub(r'^[WMBFAN]:\s*','',s).strip()
def sentences(txt):
 # Protect standard honorific abbreviations/initials; no punctuation added/removed.
 abr=re.sub(r'\b(Mr|Mrs|Ms|Dr|Prof|St|Inc|Ltd|Co)\.(?=\s)',lambda m:m.group(1)+'\x01',txt)
 return [s.replace('\x01','.').strip() for s in re.split(r'(?<=[.!?])\s+',abr) if s.strip()]
def tokens(text):
 text=text.lower().replace('’',"'").replace('‘',"'")
 text=re.sub(r"\b\d+\b",lambda m:num2words(int(m.group()),lang='en').replace(',','').replace('-',' '),text)
 return re.findall(r"[a-z0-9]+(?:'[a-z]+)*",text)
def quiet_regions(a):
 # 10 ms RMS frames, contiguous < -37 dBFS for >= 70ms.
 n=160;frames=a[:len(a)//n*n].reshape(-1,n).astype(float)/32768
 rms=np.sqrt(np.mean(frames**2,axis=1));mask=rms<0.0142
 b=[];s=None
 for i,x in enumerate(mask):
  if x and s is None:s=i
  if not x and s is not None:
   if i-s>=7:b.append((s*.01,i*.01))
   s=None
 if s is not None and len(mask)-s>=7:b.append((s*.01,len(mask)*.01))
 return b
def align(s):
 pa=R/'audio'/(s['id']+'.mp3')
 ar=R/'whisper'/(s['id']+'.json')
 if not ar.exists():return None,'pending'
 txt=plain(s['en']);sent=sentences(txt)
 if len(sent)<2:return None,'single'
 target=[];limits=[]
 for st in sent:
  target+=tokens(st);limits.append(len(target))
 w=json.loads(ar.read_text());obs=[];stamps=[]
 for x in w['words']:
  for t in tokens(x['word']):
   obs.append(t);stamps.append(x)
 matcher=difflib.SequenceMatcher(None,target,obs,autojunk=False)
 mapping={a+i:b+i for a,b,n in matcher.get_matching_blocks() for i in range(n)}
 ratio=matcher.ratio()
 if ratio<.92: return None,'low match %.2f'%ratio
 pcm=subprocess.check_output(['ffmpeg','-v','error','-i',str(pa),'-f','s16le','-ac','1','-ar','16000','-'])
 a=np.frombuffer(pcm,dtype='<i2');sil=quiet_regions(a)
 duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(pa)],text=True))
 # Forced alignment independently confirms acoustic locations where pronunciation dictionary covers all words.
 forced=None;unknown=[]
 d=Decoder(loglevel='ERROR')
 unknown=[t for t in target if not d.lookup_word(t)]
 if not unknown:
  try:
   d.set_align_text(' '.join(target));d.start_utt();d.process_raw(pcm,full_utt=True);d.end_utt()
   z=[(re.sub(r'\(\d+\)$','',x.word),x.start_frame/100,(x.end_frame+1)/100) for x in d.seg() if not x.word.startswith('<')]
   if [r[0] for r in z]==target:forced=z
  except Exception:pass
 marks=[0.0];evidence=[]
 for i in limits[:-1]:
  # Both adjacent spoken words must be independently recognized and ordered.
  if i-1 not in mapping or i not in mapping:return None,'boundary token mismatch'
  aidx,bidx=mapping[i-1],mapping[i]
  if bidx<=aidx or bidx-aidx>2:return None,'boundary word mapping not adjacent'
  left,right=stamps[aidx],stamps[bidx]
  le,rs=left['end'],right['start']
  if right['p']<.45 or left['p']<.40:return None,'low boundary confidence'
  mid=(le+rs)/2
  if rs<le-.13:return None,'overlapping word timestamps'
  # Find true silence near the timestamp boundary and choose its midpoint.
  candidates=[(x,y) for x,y in sil if y-x>=.08 and (x+y)/2>=le-.23 and (x+y)/2<=rs+.23 and abs((x+y)/2-mid)<.42]
  # ASR sometimes compresses spoken currency into a single $NN token whose
  # timestamp omits the final spoken word 'dollars'. Only when the independent
  # forced model confirms the boundary, allow that model's bracket as evidence.
  if not candidates and target[i-1]=='dollars' and '$' in left['word'] and forced:
   fleft,fright=forced[i-1][2],forced[i][1]
   if abs(fright-rs)<.35:
    candidates=[(x,y) for x,y in sil if y-x>=.10 and fleft-.12<=(x+y)/2<=fright+.12]
  if not candidates:return None,'no verified acoustic pause'
  x,y=min(candidates,key=lambda r:abs((r[0]+r[1])/2-mid))
  cut=(x+y)/2
  # Forced model may align through silence, but it must bracket the cut approximately.
  if forced:
   fleft,fright=forced[i-1][2],forced[i][1]
   if cut<fleft-.26 or cut>fright+.26 or abs(cut-(fleft+fright)/2)>.5:return None,'independent alignment disagreement'
  if cut-marks[-1]<.55 or duration-cut<.55:return None,'short cue'
  marks.append(round(cut,3));evidence.append({'left':target[i-1],'right':target[i],'pause':[round(x,3),round(y,3)],'whisper':[round(le,3),round(rs,3)],'forced':([round(fleft,3),round(fright,3)] if forced else None)})
 marks.append(round(duration,3))
 if len(marks)!=len(sent)+1 or any(b<=a for a,b in zip(marks,marks[1:])):return None,'bad markers'
 # No one-letter / very short utterance cut under 0.55s. Raw duration makes replay safe.
 cues=[{'en':v,'start':marks[j],'end':marks[j+1]} for j,v in enumerate(sent)]
 return {'sourceId':s['id'],'exam':s['exam'],'part':s['part'],'group':s['group'],'audio':s['plannedAudio'],'sha256':hashlib.sha256(pa.read_bytes()).hexdigest(),'duration':round(duration,3),'match':round(ratio,4),'method':'asr+pause+forced' if forced else 'asr+pause','cues':cues,'checks':evidence},None

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument('--site',required=True,type=pathlib.Path);p.add_argument('--exam',required=True)
 p.add_argument('--model',required=True,type=pathlib.Path);p.add_argument('--workdir',required=True,type=pathlib.Path);args=p.parse_args()
 assert re.fullmatch(r'LR(?:0[1-9]|1[0-9]|2[0-4])',args.exam)
 site=args.site.resolve();R=args.workdir.resolve();R.mkdir(parents=True,exist_ok=True)
 assert R!=site and site not in R.parents,'candidate workdir must be outside public site'
 (R/'audio').mkdir(exist_ok=True);(R/'whisper').mkdir(exist_ok=True)
 data=json.loads((site/'v86/v86-toeic.json').read_text())['lessons']
 rows=[dict(s,exam=g['exam'],part=g['part'],group=g['id']) for g in data if g.get('exam')==args.exam and g.get('part') in (3,4) and g.get('exam_type')=='LR' for s in g['source']]
 assert rows
 from faster_whisper import WhisperModel
 model=WhisperModel(str(args.model),device='cpu',compute_type='int8',cpu_threads=4,num_workers=1)
 out={};fail={}
 for s in rows:
  source=(site/'v86'/s['plannedAudio']).resolve()
  assert site in source.parents and source.suffix=='.mp3' and source.is_file(),source
  dest=R/'audio'/(s['id']+'.mp3');shutil.copy2(source,dest)
  a=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(dest),'-f','f32le','-ac','1','-ar','16000','-']),dtype=np.float32)
  seg,_=model.transcribe(a,language='en',beam_size=5,word_timestamps=True,condition_on_previous_text=False,temperature=0)
  words=[{'word':w.word,'start':float(w.start),'end':float(w.end),'p':float(w.probability)} for z in seg for w in z.words]
  while words and words[-1]['p']<.08:words.pop()
  (R/'whisper'/(s['id']+'.json')).write_text(json.dumps({'duration':len(a)/16000,'words':words},ensure_ascii=False))
  try:row,why=align(s)
  except Exception as e:row,why=None,str(e)[:150]
  if row:out[s['id']]=row
  else:fail[s['id']]=why
  print(s['id'],len(row['cues']) if row else why,flush=True)
  (R/'candidates.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
  (R/'rejected.json').write_text(json.dumps(fail,ensure_ascii=False,indent=2))
 print('Candidates:',len(out),'Review before installing; originals unchanged.')
