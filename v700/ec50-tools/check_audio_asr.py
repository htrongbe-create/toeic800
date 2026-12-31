#!/usr/bin/env python3
"""Independent spot-check (or --all) of spoken content against exact authored TTS input.
The comparison is deliberately reported, never used to silently alter the questions.
"""
import argparse, json, pathlib, re, subprocess, difflib, time, hashlib, unicodedata
import numpy as np
from faster_whisper import WhisperModel
from collections import Counter
try: from num2words import num2words
except ImportError: num2words=None

def normalize(s):
    s=unicodedata.normalize("NFKD",s.lower().replace("’","'"))
    s="".join(c for c in s if not unicodedata.combining(c))
    # ASR often spells numerals in text; compare words with normalized numeric forms.
    if num2words:
        s=re.sub(r"\b\d[\d,]*(?:\.\d+)?\b",lambda m:num2words(float(m.group(0).replace(',','')) if '.' in m.group(0) else int(m.group(0).replace(',','')),lang='en'),s)
    return re.findall(r"[a-z0-9]+(?:'[a-z]+)?",s)
def main():
    p=argparse.ArgumentParser();p.add_argument("--manifest",required=True,type=pathlib.Path);p.add_argument("--media",required=True,type=pathlib.Path);p.add_argument("--output",required=True,type=pathlib.Path);p.add_argument("--cues",type=pathlib.Path);p.add_argument("--reuse",type=pathlib.Path,action="append",default=[]);p.add_argument("--all",action="store_true");p.add_argument("--limit",type=int,default=36);p.add_argument("--model",default="base.en");a=p.parse_args()
    data=json.loads(a.manifest.read_text());entries=data["entries"];cues=json.loads(a.cues.read_text()) if a.cues else {}
    if not a.all:
        groups={}
        for x in entries:groups.setdefault((x["part"],x["role"],x["voice"]),[]).append(x)
        sample=[min(vals,key=lambda x:hashlib.sha256(x["id"].encode()).hexdigest()) for vals in groups.values()]
        # ensure all Part 4 source voices and a nontrivial long source are inspected.
        sample=sorted(sample,key=lambda x:(x["part"],x["role"],x["voice"]))
        if len(sample)<a.limit:
            rem=sorted([x for x in entries if x not in sample],key=lambda x:hashlib.sha256(x["id"].encode()).hexdigest())
            sample+=rem[:a.limit-len(sample)]
    else: sample=entries
    m=None
    reuse={}
    for path in a.reuse:
        old=json.loads(path.read_text())
        if old.get("model")==a.model:
            for z in old["results"]:
                if z.get("sha256"):reuse[z["id"]]=z
    rows=[]
    for x in sample:
        path=a.media/x["path"];assert hashlib.sha256(path.read_bytes()).hexdigest()==x["sha256"]
        cue_digest=hashlib.sha256(json.dumps(cues.get(x["id"]),sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
        prev=reuse.get(x["id"])
        if prev and prev.get("sha256")==x["sha256"] and prev.get("expected")==x["spoken"] and prev.get("voice")==x["voice"] and prev.get("cueDigest")==cue_digest:
            rows.append(prev)
            print(x["id"],prev["ratio"],prev["status"],"(verified prior hash)",flush=True)
            report={"sampleCount":len(rows),"totalCount":len(entries),"model":a.model,"results":rows,"reviewCount":sum(z["status"]=="review" for z in rows)}
            tmp=a.output.with_suffix(".tmp");tmp.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n");tmp.replace(a.output)
            continue
        if m is None:m=WhisperModel(a.model,device='cpu',compute_type='int8',cpu_threads=3,num_workers=1)
        pcm=np.frombuffer(subprocess.check_output(["ffmpeg","-nostdin","-v","error","-threads","1","-i",str(path),"-ac","1","-ar","16000","-f","f32le","-"]),dtype=np.float32)
        segments,info=m.transcribe(pcm,language="en",beam_size=3,temperature=0,condition_on_previous_text=False,word_timestamps=True)
        segments=list(segments)
        hyp=" ".join(s.text.strip() for s in segments)
        expected=normalize(x["spoken"]);actual=normalize(hyp)
        raw_score=difflib.SequenceMatcher(a=expected,b=actual,autojunk=False).ratio()
        # The spoken A/B/C/D labels may transcribe as homophones ("Be" for B);
        # normalize only the first token when the authored clip explicitly has a label.
        lab=re.match(r"^([A-D])\. ",x["spoken"])
        label_form={"A":{"a","ay"},"B":{"b","bee","be"},"C":{"c","see","sea"},"D":{"d","dee"}}
        if lab and actual and actual[0] in label_form[lab.group(1)]:actual[0]=lab.group(1).lower()
        score=difflib.SequenceMatcher(a=expected,b=actual,autojunk=False).ratio()
        # Expose raw expected and actual text; flag mismatches for follow-up, not conceal them.
        row={"id":x["id"],"sha256":x["sha256"],"cueDigest":cue_digest,"part":x["part"],"role":x["role"],"voice":x["voice"],"expected":x["spoken"],"recognized":hyp,"ratio":round(score,4),"rawRatio":round(raw_score,4),"status":"review" if score<.85 else "match"}
        if x["id"] in cues and len(cues[x["id"]]["cues"])>1:
            # Independent ASR timing: map recognized tokens to authored text, then
            # inspect adjacent matched words around each exact published cut.
            rec=[(tok,w.start,w.end) for seg in segments for w in (seg.words or []) for tok in normalize(w.word)]
            match=difflib.SequenceMatcher(a=expected,b=[z[0] for z in rec],autojunk=False)
            mapping={aa+i:bb+i for aa,bb,n in match.get_matching_blocks() for i in range(n)}
            n=0; checks=[]
            for cue in cues[x["id"]]["cues"][:-1]:
                n+=len(normalize(cue["en"])); cut=cue["end"]
                check={"cueEnd":cut,"beforeToken":expected[n-1] if n else None,"afterToken":expected[n] if n<len(expected) else None,"status":"unresolved"}
                if n-1 in mapping and n in mapping:
                    l=rec[mapping[n-1]];r=rec[mapping[n]]
                    check.update({"recognizedBeforeEnd":round(l[2],3),"recognizedAfterStart":round(r[1],3),"status":"match" if l[2]-.2<=cut<=r[1]+.2 else "review"})
                checks.append(check)
            row["boundaryChecks"]=checks
        rows.append(row);print(row["id"],row["ratio"],row["status"],flush=True)
        report={"sampleCount":len(rows),"totalCount":len(entries),"model":a.model,"results":rows,"reviewCount":sum(z["status"]=="review" for z in rows)}
        tmp=a.output.with_suffix(".tmp");tmp.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n");tmp.replace(a.output)
    print("ASR",len(rows),"sampled",Counter(x["status"] for x in rows),flush=True)
if __name__=="__main__":main()
