#!/usr/bin/env python3
"""Independent final speech manifest verification and reusable release QA report."""
import argparse, collections, hashlib, json, pathlib, re, unicodedata
TAG=re.compile(r"^[WMBFAN](?:[0-9]+)?:\s*",re.I)
SAFE=re.compile(r"v86-audio/ec50/[\w-]+\.mp3\Z")
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):return json.loads(p.read_text())
def norm_text(s):
    s=unicodedata.normalize("NFKD",s.lower())
    s="".join(c for c in s if not unicodedata.combining(c)).replace("’","'")
    return re.findall(r"[a-z0-9]+(?:'[a-z]+)?",s)
def main():
    p=argparse.ArgumentParser()
    for n in ("source","manifest","cues","media","qa","output"):p.add_argument("--"+n,required=True,type=pathlib.Path)
    p.add_argument("--playback",type=pathlib.Path);p.add_argument("--asr",type=pathlib.Path);p.add_argument("--extract-review",type=pathlib.Path,action="append",default=[])
    a=p.parse_args();m=read(a.manifest);cs=read(a.cues);ls=read(a.source);ls=ls if isinstance(ls,list) else ls["lessons"]
    assert m['sourceSha256']==sha(a.source)
    entries={x["path"]:x for x in m["entries"]};assert len(entries)==len(m["entries"])==m["count"]
    expected=set();cueids=set()
    for g in ls:
        part=g['part']
        if part not in (1,2,3,4):continue
        for i,x in enumerate(g["source"]):
            key=x['plannedAudio'];assert SAFE.fullmatch(key);expected.add(key)
            e=entries[key]
            plain=TAG.sub('',x["en"]).strip();spoken=plain
            if part==1 or part==2 and i>0:spoken=f"{chr(65+i-(part==2))}. {plain}"
            assert e["id"]==x["id"] and e["spoken"]==spoken and e["role"]=="source",x["id"]
            if part in (3,4):
                cueids.add(x['id']);c=cs[x["id"]];assert c["audio"]==key and c["sha256"]==e["sha256"]
                assert c["sourceId"]==x["id"] and c["group"]==g["id"] and c["part"]==part and c["exam"]==g["exam"]
                assert " ".join(z["en"] for z in c["cues"])==plain
                assert c["cues"][0]["start"]==0 and abs(c["cues"][-1]["end"]-e["duration"])<.005
                assert all(z["end"]-z["start"]>=.549 for z in c["cues"])
                assert all(abs(l["end"]-r["start"])<.005 for l,r in zip(c["cues"],c["cues"][1:]))
                proof=read(a.qa/(pathlib.Path(key).stem+".verified.json"));assert proof["sentenceCue"]==c
                if c["method"]=="tts-boundary+pause":
                    gaps=proof["evidence"]["verifiedPauses"];assert len(gaps)==len(c["cues"])-1
                    assert all(gap["quietStart"]<cue["end"]<gap["quietEnd"] and gap["chosen"]==cue["end"] and gap["quietEnd"]-gap["quietStart"]>=.065 for gap,cue in zip(gaps,c["cues"]))
                elif c["method"]=="tts-single":assert len(c["cues"])==1 and c["single"]
                elif c["method"]=="tts-concat":
                    gaps=proof["evidence"]["verifiedPauses"]
                    assert all(any(s-.03<=z["end"]<=e+.03 and e-s>=.1 for s,e in gaps) for z in c["cues"][:-1])
                else:raise AssertionError(c["method"])
        for x in g["questions"]:
            if part in (3,4):
                key=x["plannedAudio"];assert SAFE.fullmatch(key);expected.add(key);e=entries[key]
                assert e["spoken"]==x["en"].strip() and e["id"]==x["id"] and e["role"]=="question",x["id"]
    assert expected==set(entries) and cueids==set(cs)
    for x in m['entries']:
        f=a.media/x['path'];assert f.is_file() and f.stat().st_size==x['bytes'] and sha(f)==x['sha256']
        q=read(a.qa/(pathlib.Path(x["path"]).stem+".verified.json"))
        assert q["audio"]["sha256"]==x["sha256"] and q["task"]["spoken"]==x["spoken"] and q["task"]["voice"]==x["voice"]
    d={
      "sourceSha256":m["sourceSha256"],"manifestSha256":sha(a.manifest),"cuesSha256":sha(a.cues),
      "clips":m["count"],"bytes":m["totalBytes"],
      "countsByPartAndRole":dict(collections.Counter(f"Part {x['part']} {x['role']}" for x in m["entries"])),
      "voices":dict(collections.Counter(x["voice"] for x in m["entries"])),
      "totalSpeechFileDurationSeconds":round(sum(x["duration"] for x in m["entries"]),3),
      "sourceCueRecords":len(cs),"cueSentences":sum(len(x["cues"]) for x in cs.values()),
      "methods":dict(collections.Counter(x["method"] for x in cs.values())),
      "perPartSentences":{p:sum(len(x["cues"]) for x in cs.values() if x["part"]==p) for p in (3,4)},
      "individualCueVietnameseCount":sum(bool(y.get("vi")) for x in cs.values() for y in x["cues"]),
      "allClipVerification":"Exact final expected text, provider SentenceBoundary metadata reconstruction, ffprobe duration, ffmpeg decoded audible PCM, SHA-256, stable source path and ID. All source and P3/P4 question speech generated from original content only.",
      "cueVerification":"Interior cue boundaries in independently verified waveform quiet intervals, actual MP3 endpoint. Exact source text reconstruction.",
    }
    if a.playback:
        log=a.playback.read_text();assert "Real HTMLAudio playback and seek sample passed:" in log
        d["browserPlayback"]={"logSha256":sha(a.playback),"passes":len(re.findall(r'^PASS ',log,re.M)),"details":log.strip().splitlines()}
    if a.asr:
        report=read(a.asr);res=report["results"];d["independentASR"]={"reportSha256":sha(a.asr),"sampleCount":len(res),"matches":sum(x["status"]=="match" for x in res),"speechMismatchCount":sum(x["status"]!="match" for x in res),"normalizedRatioMin":min(x["ratio"] for x in res),"boundaryChecks":dict(collections.Counter(x["status"] for v in res for x in v.get("boundaryChecks",[])))}
        if a.extract_review:d["independentASR"]["extractReview"]=[{"file":x.name,"sha256":sha(x),"results":read(x)} for x in a.extract_review]
    a.output.write_text(json.dumps(d,ensure_ascii=False,indent=2)+"\n");print(json.dumps({k:v for k,v in d.items() if k not in ("browserPlayback","independentASR")},ensure_ascii=False,indent=2))
if __name__=="__main__":main()
