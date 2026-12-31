#!/usr/bin/env python3
"""Investigate imperfect ASR timestamp matches by independently transcribing
each exact neighboring cue slice. Do not change or guess any audio boundaries."""
import argparse,difflib,json,pathlib,subprocess
import numpy as np
from faster_whisper import WhisperModel
from check_audio_asr import normalize

def main():
 p=argparse.ArgumentParser()
 for n in ("asr","cues","media","output"):p.add_argument("--"+n,type=pathlib.Path,required=True)
 p.add_argument("--model",default="base.en");a=p.parse_args()
 report=json.loads(a.asr.read_text());cs=json.loads(a.cues.read_text())
 flagged=[(x,c) for x in report["results"] for c in x.get("boundaryChecks",[]) if c["status"]!="match"]
 out=[]
 if flagged:
  m=WhisperModel(a.model,device="cpu",compute_type="int8",cpu_threads=3,num_workers=1)
  for x,b in flagged:
   r=cs[x["id"]];i=next(i for i,z in enumerate(r["cues"][:-1]) if abs(z["end"]-b["cueEnd"])<.005);file=a.media/r["audio"]
   rows=[]
   for j in (i,i+1):
    z=r["cues"][j]
    pcm=np.frombuffer(subprocess.check_output(["ffmpeg","-nostdin","-v","error","-ss",str(z["start"]),"-to",str(z["end"]),"-i",str(file),"-ac","1","-ar","16000","-f","f32le","-"]),dtype=np.float32)
    seg,_=m.transcribe(pcm,language="en",beam_size=3,condition_on_previous_text=False,temperature=0)
    hyp=" ".join(t.text.strip() for t in seg);score=difflib.SequenceMatcher(a=normalize(z["en"]),b=normalize(hyp),autojunk=False).ratio()
    rows.append({"cue":j+1,"start":z["start"],"end":z["end"],"expected":z["en"],"recognized":hyp,"ratio":round(score,4)})
   row={"sourceId":x["id"],"cut":b,"adjacentExactRangeASR":rows,"status":"match" if all(z["ratio"]>=.9 for z in rows) else "review"}
   out.append(row);print(json.dumps(row,ensure_ascii=False),flush=True)
 d={"exam":next(iter(cs.values()))["exam"] if cs else None,"flaggedCount":len(flagged),"resolvedCount":sum(x["status"]=="match" for x in out),"results":out}
 a.output.write_text(json.dumps(d,ensure_ascii=False,indent=2)+"\n")
 print("Boundary follow-up:",d["resolvedCount"],"/",d["flaggedCount"],flush=True)
if __name__=="__main__":main()
