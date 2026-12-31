"""Create immutable expansion pack from reviewed original lesson JSON + rendered media.
Example: python pack_exam.py LR25 lr25-listening.json lr25-reading.json /tmp/ec50/media --cues /tmp/ec50/lr25-sentence-cues.json
Media root uses repository-relative directory v86-audio/ec50 and v86-photos/ec50.
"""
from pathlib import Path
import argparse, json, shutil, subprocess, zipfile
from concurrent.futures import ThreadPoolExecutor
import install_ec50 as E

def main():
    p=argparse.ArgumentParser();p.add_argument('exam');p.add_argument('listening',type=Path);p.add_argument('reading',type=Path);p.add_argument('media_root',type=Path);p.add_argument('--cues',type=Path,required=True);p.add_argument('--legacy',type=Path,required=True);p.add_argument('--source-root',type=Path,default=E.SRC);p.add_argument('--workers',type=int,default=4,choices=range(1,9))
    a=p.parse_args();eid=a.exam;root=a.source_root.resolve();d=root/'ec50';d.mkdir(exist_ok=True)
    mpath=d/'manifest.json';m=E.read(mpath) if mpath.is_file() else {'version':1,'exams':[]}
    E.check(eid==f'LR{25+len(m["exams"]):02d}' and len(m['exams'])<26,'Only append next contiguous exam; old packs are immutable')
    legacy=E.read(a.legacy)['lessons'][:E.LEGACY_RECORDS]
    E.check(E.digest(E.canonical(legacy))==E.LEGACY_CANON_SHA,'Legacy bank hash mismatch')
    seen=E.signature_sets(legacy)
    for entry in m['exams']: E.entries_for(root,entry,seen)
    groups=E.read(a.listening)+E.read(a.reading)
    required=E.validate_groups(eid,groups,seen)
    files={};meta={}
    def verify(pair):
        name,kind=pair
        f=a.media_root/name
        E.check(f.is_file() and not f.is_symlink(),'Missing rendered file '+str(f))
        raw=f.read_bytes();E.file_sanity(raw,kind,name)
        row={'bytes':len(raw),'sha256':E.digest(raw)}
        if kind=='audio':
            # The renderer's report is not sufficient: probe and decode each MP3.
            r=subprocess.run(['ffprobe','-v','error','-select_streams','a:0','-show_entries','stream=codec_name:format=duration','-of','json',str(f)],check=True,capture_output=True,text=True)
            report=json.loads(r.stdout)
            E.check(report['streams'][0]['codec_name']=='mp3','Wrong audio format '+name)
            row['duration']=round(float(report['format']['duration']),6)
            subprocess.run(['ffmpeg','-v','error','-xerror','-threads','1','-i',str(f),'-f','null','-'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
        else:
            subprocess.run(['ffmpeg','-v','error','-xerror','-threads','1','-i',str(f),'-frames:v','1','-f','null','-'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
        return name,raw,row
    with ThreadPoolExecutor(max_workers=a.workers) as pool:
        for i,(name,raw,row) in enumerate(pool.map(verify,required.items()),1):
            files[name]=raw;meta[name]=row
            if i%50==0 or i==len(required):print('Independent media decode',i,'/',len(required),flush=True)
    # Deterministic chunks below 0.8 MB; never publish ZIPs to the site.
    chunk=[];chunks=[];size=0
    for name,raw in sorted(files.items()):
        if chunk and size+len(raw)>800_000: chunks.append(chunk);chunk=[];size=0
        E.check(len(raw)<=800_000,'Individual media file exceeds archive limit')
        chunk.append((name,raw));size+=len(raw)+200
    if chunk: chunks.append(chunk)
    lname=f'ec50/{eid}.json';mname=f'ec50/{eid}-media.json';cname=f'ec50/{eid}-cues.json'
    names=[lname,mname,cname,*[f'ec50/{eid}-media-{i:02d}.zip' for i in range(1,len(chunks)+1)]]
    E.check(not any((root/n).exists() for n in names),'Pack files already exist; do not silently overwrite')
    (root/lname).write_bytes(E.pretty(groups));(root/mname).write_bytes(E.pretty(meta));(root/cname).write_bytes(E.pretty(E.read(a.cues)))
    row={'id':eid,'lessons':lname,'lessonsSha256':E.digest((root/lname).read_bytes()),'media':mname,'mediaSha256':E.digest((root/mname).read_bytes()),'cues':cname,'cuesSha256':E.digest((root/cname).read_bytes()),'archives':[]}
    try:
        for i,chunk in enumerate(chunks,1):
            name=f'ec50/{eid}-media-{i:02d}.zip'
            with zipfile.ZipFile(root/name,'w',compression=zipfile.ZIP_STORED) as z:
                for path,raw in chunk:
                    info=zipfile.ZipInfo(path,date_time=(2020,1,1,0,0,0));info.external_attr=0o100644<<16;z.writestr(info,raw)
            row['archives'].append({'file':name,'sha256':E.digest((root/name).read_bytes())})
        E.entries_for(root,row,E.signature_sets(legacy+[g for e in m['exams'] for g in E.read(root/e['lessons'])]))
    except Exception:
        for n in names: (root/n).unlink(missing_ok=True)
        raise
    m['exams'].append(row);mpath.write_bytes(E.pretty(m));print('Packed',eid,len(groups),'groups',len(files),'media assets',len(chunks),'archives')

if __name__=='__main__': main()
