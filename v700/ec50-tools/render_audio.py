#!/usr/bin/env python3
"""Render original TOEIC listening tasks into real neural speech MP3 files.

Run: python render_audio.py \
  --input lr25-listening.json --output lr25-media --manifest lr25-audio-manifest.json \
  --cues lr25-sentence-cues.json --qa lr25-audio-qa
Only local, original texts in the supplied source bank are spoken. No music.
TTS sentence bounds come from the service and are checked against independently
observed PCM silence. If a continuous utterance lacks a usable silent boundary,
render its exact sentence strings separately and assemble measured PCM parts.
"""
import argparse, asyncio, hashlib, html, json, os, pathlib, re, subprocess, tempfile, time
from collections import Counter
import edge_tts
from edge_tts import communicate as edge_communicate
if os.environ.get("SSL_CERT_FILE"):
    edge_communicate.SSL_CTX.load_verify_locations(os.environ["SSL_CERT_FILE"])
R=24000
VOICES=[
    ("en-US-GuyNeural","en-US-AriaNeural"),
    ("en-GB-RyanNeural","en-GB-SoniaNeural"),
    ("en-AU-WilliamNeural","en-AU-NatashaNeural"),
    ("en-CA-LiamNeural","en-CA-ClaraNeural"),
]
VOICES_M=[a for a,b in VOICES]; VOICES_F=[b for a,b in VOICES]
RATE="-3%"
TAG=re.compile(r"^[WMBFAN](?:[0-9]+)?:\s*",re.I)
SAFE=re.compile(r"v86-audio/ec50/[\w-]+\.mp3\Z")
def plain(s):
    return TAG.sub("",s).strip()
def canon(s):
    return " ".join(html.unescape(s).split())
def atomic(path, data):
    path.parent.mkdir(parents=True,exist_ok=True)
    p=path.with_name(path.name+".tmp")
    p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    p.replace(path)
def ff(cmd):
    return subprocess.check_output(cmd,stderr=subprocess.STDOUT)
def duration(path):
    return float(ff(["ffprobe","-v","error","-show_entries","format=duration","-of","default=nw=1:nk=1",str(path)]))
def decoded(path):
    return ff(["ffmpeg","-nostdin","-v","error","-threads","1","-i",str(path),"-ac","1","-ar",str(R),"-f","s16le","-"])
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def silences(path):
    p=subprocess.run(["ffmpeg","-nostdin","-hide_banner","-threads","1","-i",str(path),"-af","silencedetect=noise=-33dB:d=0.065","-f","null","-"],capture_output=True,text=True,check=True)
    start=None; out=[]
    for event,s in re.findall(r'silence_(start|end):\s*([\d.]+)',p.stderr):
        if event=="start": start=float(s)
        elif start is not None:
            out.append((start,float(s)));start=None
    if start is not None: out.append((start,duration(path)))
    return out
def qa_audio(path):
    seconds=duration(path); pcm=decoded(path)
    assert path.stat().st_size>=1000 and len(pcm)>int(0.4*R*2) and 0.45<=seconds<=120,(path,seconds)
    assert abs(seconds-len(pcm)/2/R)<0.15,(path,seconds,len(pcm))
    # A real speech clip must have audible signal (20+ samples >5% peak scale).
    samples=memoryview(pcm).cast("h")
    assert sum(abs(x)>1638 for x in samples)>=20,(path,"silent")
    return {"sha256":digest(path),"bytes":path.stat().st_size,"duration":round(seconds,3),"decodedSeconds":round(len(pcm)/2/R,3)}
def load_bound(path):
    return [r for r in (json.loads(x) for x in path.read_text().splitlines() if x.strip()) if r.get("type")=="SentenceBoundary"]
def boundary_texts(rows,txt):
    # Require exact reconstruction (allow metadata whitespace/HTML entity normalization).
    # Build case-preserving pieces from the actual source text where possible.
    if not rows: return []
    candidates=[canon(r.get("text","")) for r in rows]
    if not all(candidates) or " ".join(candidates)!=canon(txt): return []
    if " ".join(candidates)==txt: return candidates
    return []
def cue_row(task,meta,cues,method,evidence):
    return {
      "sourceId":task["id"],"exam":task["exam"],"part":task["part"],"group":task["group"],
      "audio":task["path"],"sha256":meta["sha256"],"duration":meta["duration"],
      "match":1.0,"method":method,**({"single":True} if len(cues)==1 else {}),
      "cues":cues
    },evidence
def continuous_cues(path,task,bounds,meta):
    texts=boundary_texts(bounds,task["text"])
    if not texts:return None,None,"metadata text mismatch"
    if len(texts)==1:
        cu=[{"en":texts[0],"start":0,"end":meta["duration"],"vi":task.get("vi","")}]
        return *cue_row(task,meta,cu,"tts-single",{"provider":[{"text":r["text"],"offset":r["offset"],"duration":r["duration"]} for r in bounds],"method":"exact single input; provider metadata + decoded file"}),None
    gaps=silences(path)
    borders=[0.0]; selected=[]
    for j in range(len(texts)-1):
        # Edge metadata ticks are 100ns. Offset of next spoken sentence is
        # near the end of its preceding acoustic pause, not its midpoint.
        provider=bounds[j+1]["offset"]/1e7
        possibilities=[(a,b) for a,b in gaps if b-a>=.065 and a>0 and b<meta["duration"] and a>=borders[-1]+.55 and abs(b-provider)<=.36]
        if not possibilities:return None,None,f"no independent quiet gap near boundary {j+1}: {provider}"
        a,b=min(possibilities,key=lambda q:(abs(q[1]-provider),-(q[1]-q[0])))
        midpoint=round((a+b)/2,3)
        if midpoint-borders[-1]<.55:return None,None,"short range"
        borders.append(midpoint)
        selected.append({"providerNextStart":round(provider,3),"quietStart":round(a,6),"quietEnd":round(b,6),"chosen":midpoint})
    borders.append(meta["duration"])
    if any(b-a<.549 for a,b in zip(borders,borders[1:])):return None,None,"short last range"
    cues=[{"en":txt,"start":borders[i],"end":borders[i+1]} for i,txt in enumerate(texts)]
    return *cue_row(task,meta,cues,"tts-boundary+pause",{"provider":bounds,"verifiedPauses":selected}),None
def task_list(payload):
    lessons=payload if isinstance(payload,list) else payload["lessons"]
    out=[]
    for lesson_ix,g in enumerate(lessons):
        p=int(g["part"]); exam=g["exam"]
        if p not in (1,2,3,4):continue
        # Rotate regional accents by scene, with deterministic distinct speaker
        # identities for two or three person dialogues. 
        group_index=int(re.search(r'(\d+)$',g['id']).group(1)) if re.search(r'(\d+)$',g['id']) else lesson_ix
        base=(group_index+int(exam[-2:]))%len(VOICES)
        narrator=(VOICES_M if group_index%2==0 else VOICES_F)[base]
        speakers={};used=set()
        def voice(s,i):
            tag=TAG.match(s)
            if p==2:return VOICES[base][0 if i==0 else 1] if group_index%2 else VOICES[base][1 if i==0 else 0]
            if p==3 and tag:
                key=tag.group(0).strip().rstrip(":").upper()
                if key not in speakers:
                    pool=VOICES_F if key.startswith(("W","F")) else VOICES_M if key.startswith(("M","B")) else VOICES_F+VOICES_M
                    candidates=pool[base:]+pool[:base]
                    v=next(x for x in candidates if x not in used)
                    speakers[key]=v;used.add(v)
                return speakers[key]
            if p==3:return VOICES[base][i%2]
            return narrator
        for i,s in enumerate(g["source"]):
            txt=plain(s["en"])
            if p==1 or (p==2 and i>0):spoken=f"{chr(65+i-(1 if p==2 else 0))}. {txt}"
            else:spoken=txt
            out.append(dict(id=s["id"],path=s["plannedAudio"],text=txt,spoken=spoken,voice=voice(s["en"],i),
                            exam=exam,part=p,group=g["id"],role="source",vi=s.get("vi",""),
                            **({"sentenceTranslations":s["sentenceTranslations"]} if s.get("sentenceTranslations") else {})))
        if p in (3,4):
            # Questions are spoken by a consistent narrator distinct from the
            # conversational primary speaker where possible.
            qvoice=next((x for x in VOICES_M+VOICES_F if x not in used and x!=narrator),narrator)
            for q in g["questions"]:
                txt=q["en"].strip()
                out.append(dict(id=q["id"],path=q["plannedAudio"],text=txt,spoken=txt,
                                voice=qvoice,exam=exam,part=p,group=g["id"],role="question",vi=q.get("vi","")))
    assert out and all(SAFE.fullmatch(t["path"]) and t["spoken"] for t in out)
    assert len({t["path"] for t in out})==len(out) and len({t["id"] for t in out})==len(out)
    return out
class Renderer:
    def __init__(self,a):
        self.a=a
        self.sem=asyncio.Semaphore(a.concurrency)
        self.a.qa.mkdir(parents=True,exist_ok=True)
    async def speak(self,text,voice,out,metadata):
        for attempt in range(5):
            try:
                await asyncio.wait_for(edge_tts.Communicate(text,voice,rate=RATE,boundary="SentenceBoundary").save(str(out),str(metadata)),60)
                assert out.stat().st_size>=1000
                return
            except Exception as e:
                out.unlink(missing_ok=True);metadata.unlink(missing_ok=True)
                if attempt==4:raise
                await asyncio.sleep((attempt+1)*1.2)
    async def concat_exact(self,task,texts,out):
        # Measure decoded 24 kHz PCM after trimming only confirmed exterior silence;
        # preserve short leading and trailing silence, with at least 0.28 s separation.
        if len(texts)<2:raise ValueError("No exact sentence segmentation available")
        chunks=[]; evidence=[]; border=[0.0]
        with tempfile.TemporaryDirectory(dir=self.a.qa) as tmp:
            d=pathlib.Path(tmp)
            for j,txt in enumerate(texts):
                p=d/f"{j}.mp3"; m=d/f"{j}.meta"
                await self.speak(txt,task["voice"],p,m)
                x=await asyncio.to_thread(qa_audio,p)
                b=load_bound(m);assert boundary_texts(b,txt)==[txt],(task["id"],txt,b)
                pcm=await asyncio.to_thread(decoded,p)
                sil=await asyncio.to_thread(silences,p)
                n=len(pcm)//2
                a=0;b1=n
                if sil and sil[0][0]<.025 and sil[0][1]>.12:a=int(max(0,sil[0][1]-.12)*R)
                if sil and sil[-1][1]>=n/R-.03 and sil[-1][0]<n/R-.16:b1=min(n,int((sil[-1][0]+.16)*R))
                pcm=pcm[a*2:b1*2]
                if len(pcm)/(2*R)<.55:pcm+=b"\0\0"*max(0,int(.55*R)-len(pcm)//2+1)
                if j<len(texts)-1:pcm+=b"\0\0"*int(.12*R)
                chunks.append(pcm)
                border.append(round(sum(len(x)//2 for x in chunks)/R,3))
                evidence.append({"text":txt,"rawAudio":x,"clipStartSample":a,"clipEndSample":b1,"samples":len(pcm)//2,"provider":load_bound(m)})
            raw=d/"merged.pcm";raw.write_bytes(b"".join(chunks))
            subprocess.run(["ffmpeg","-nostdin","-v","error","-y","-threads","1","-f","s16le","-ar",str(R),"-ac","1","-i",str(raw),"-c:a","libmp3lame","-b:a","48k",str(out)],check=True)
        meta=await asyncio.to_thread(qa_audio,out)
        border[-1]=meta["duration"]
        sil=await asyncio.to_thread(silences,out)
        for b1 in border[1:-1]:
            assert any(a-.03<=b1<=b+.03 and b-a>=.1 for a,b in sil),(task["id"],b1,sil)
        cues=[{"en":txt,"start":border[j],"end":border[j+1]} for j,txt in enumerate(texts)]
        assert all(z["end"]-z["start"]>=.549 for z in cues)
        row,ev=cue_row(task,meta,cues,"tts-concat",{"measuredPCM":evidence,"verifiedPauses":sil})
        return meta,row,ev
    async def run(self,task):
        out=self.a.output/task["path"];out.parent.mkdir(parents=True,exist_ok=True)
        meta_path=self.a.qa/(out.stem+".boundary.jsonl")
        verified_path=self.a.qa/(out.stem+".verified.json")
        # Resume only if exact text, voice, rate and recorded hash match; full verification already ran.
        if verified_path.exists() and out.exists():
            prev=json.loads(verified_path.read_text())
            if prev["task"]==task and prev["rate"]==RATE and prev["audio"]["sha256"]==digest(out):
                return prev
        tmp=out.with_suffix(".working.mp3")
        async with self.sem:
            try:
                await self.speak(task["spoken"],task["voice"],tmp,meta_path)
                meta=await asyncio.to_thread(qa_audio,tmp)
                bounds=load_bound(meta_path)
                assert bounds,f"missing provider sentence metadata: {task['id']}"
                # All source and question words required: normalized provider text must
                # exactly reconstruct what was sent to the synthesized speech service.
                if canon(" ".join(str(r["text"]) for r in bounds)) != canon(task["spoken"]):
                    raise AssertionError((task["id"],task["spoken"],bounds))
                row=ev=None
                if task["role"]=="source" and task["part"] in (3,4):
                    row,ev,problem=await asyncio.to_thread(continuous_cues,tmp,task,bounds,meta)
                    if row is None:
                        # Provider gave exact normalized texts but quiet boundaries did not
                        # match. Re-render only the exact sentence chunks; no guessed timing.
                        texts=boundary_texts(bounds,task["text"])
                        if not texts:raise AssertionError((task["id"],problem))
                        meta,row,ev=await self.concat_exact(task,texts,tmp)
                        ev["continuousRejected"]=problem
                    assert " ".join(x["en"] for x in row["cues"])==task["text"]
                    # Use only explicit authored translations with exact cue identity.
                    translations=task.get("sentenceTranslations",[])
                    if translations and [x["en"] for x in translations]==[x["en"] for x in row["cues"]]:
                        for cue,tr in zip(row["cues"],translations):
                            if isinstance(tr.get("vi"), str) and tr["vi"].strip():cue["vi"]=tr["vi"]
                result={"task":task,"rate":RATE,"audio":meta,"sentenceCue":row,"evidence":ev}
                tmp.replace(out);atomic(verified_path,result)
                print("OK",task["id"],round(meta["duration"],2),row["method"] if row else "",flush=True)
                return result
            except Exception:
                tmp.unlink(missing_ok=True);raise
async def main():
    p=argparse.ArgumentParser();p.add_argument("--input",type=pathlib.Path,required=True);p.add_argument("--output",type=pathlib.Path,required=True);p.add_argument("--manifest",type=pathlib.Path,required=True);p.add_argument("--cues",type=pathlib.Path,required=True);p.add_argument("--qa",type=pathlib.Path,required=True);p.add_argument("--concurrency",type=int,default=6)
    a=p.parse_args();r=Renderer(a);tasks=task_list(json.loads(a.input.read_text()))
    print("RENDER",len(tasks),"speech clips",Counter((t["part"],t["role"]) for t in tasks),flush=True)
    rr=await asyncio.gather(*(r.run(t) for t in tasks),return_exceptions=True)
    failed=[(t["path"],repr(x)) for t,x in zip(tasks,rr) if isinstance(x,BaseException)]
    if failed:
        atomic(a.qa/"failed.json",failed);print("FAILED",len(failed),failed,flush=True);raise SystemExit(1)
    cues={x["task"]["id"]:x["sentenceCue"] for x in rr if x["sentenceCue"]}
    manifest={"version":1,"engine":"Edge TTS neural English / original authored speech","rate":RATE,"sourceSha256":digest(a.input),"count":len(rr),"totalBytes":sum(x["audio"]["bytes"] for x in rr),"entries":[{"id":x["task"]["id"],"path":x["task"]["path"],"exam":x["task"]["exam"],"part":x["task"]["part"],"group":x["task"]["group"],"role":x["task"]["role"],"spoken":x["task"]["spoken"],"voice":x["task"]["voice"],**x["audio"]} for x in rr]}
    atomic(a.manifest,manifest);atomic(a.cues,cues)
    print("VERIFIED",len(rr),"MP3",manifest["totalBytes"],"bytes",len(cues),"source cue records",sum(len(x["cues"]) for x in cues.values()),"sentence cues",Counter(x["method"] for x in cues.values()),flush=True)
if __name__=="__main__":asyncio.run(main())
