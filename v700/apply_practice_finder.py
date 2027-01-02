"""Original bank lesson metadata only, no question text, key, media or new progress."""
from pathlib import Path
import argparse, collections, hashlib, json, re
SRC=Path(__file__).resolve().parent
PUBLIC_ADDED={'v700/practice-finder.html','v700/practice-finder.js','v700/practice-finder.css','v700/practice-finder-data.json'}
PUBLIC_MODIFIED={'v700/app.js','v700/index.html'}
EXPECTED={1:6,2:25,3:39,4:30,5:30,6:16,7:54}
def sha(b):return hashlib.sha256(b).hexdigest()
def scan(root):return {p.relative_to(root).as_posix():(p.stat().st_size,sha(p.read_bytes())) for p in root.rglob('*') if p.is_file()}
def make_data(site):
    bank=json.loads((site/'v86/v86-toeic.json').read_bytes())
    rows=[];order=collections.Counter();counts=collections.Counter();doc_counts=collections.Counter();ids=set()
    for g in bank['lessons']:
        if g.get('exam_type')!='LR':continue
        e=g.get('exam');p=g.get('part');i=g.get('id');q=g.get('questions')
        assert re.fullmatch(r'LR(?:0[1-9]|[1-4][0-9]|50)',e or '') and p in EXPECTED and isinstance(i,str) and i not in ids and isinstance(q,list) and q,(e,p,i)
        ids.add(i);order[e,p]+=1;counts[e,p]+=len(q)
        row={'id':i,'exam':e,'part':p,'group':order[e,p],'count':len(q)}
        for k in ('title','topic','level'):
            v=g.get(k)
            assert v is None or isinstance(v,str),(i,k)
            row[k]=(v or '').strip()
        if p==7:
            d=g.get('documentCount')
            if d is None:d=len(g.get('source',[]))
            assert type(d) is int and d in (1,2,3),(i,d)
            doc_counts[e,d]+=1;row['docs']=d
        rows.append(row)
    expected_exams=[f'LR{x:02d}' for x in range(1,51)]
    assert len(rows)==5150 and len(ids)==len(rows)
    for e in expected_exams:
        assert {p:counts[e,p] for p in EXPECTED}==EXPECTED,(e,counts)
        assert [doc_counts[e,d] for d in (1,2,3)]==[10,2,3],(e,doc_counts)
    return {'schema':1,'exams':50,'rows':rows}
def install(site):
    before=scan(site)
    data=(json.dumps(make_data(site),ensure_ascii=False,separators=(',',':'))+'\n').encode()
    js=(SRC/'practice-finder.js').read_text()
    assert js.count('__DATA__')==1;js=js.replace('__DATA__',sha(data)[:12]).encode()
    css=(SRC/'practice-finder.css').read_bytes()
    html=(SRC/'practice-finder.html').read_text()
    assert html.count('__CSS__')==html.count('__JS__')==1
    html=html.replace('__CSS__',sha(css)[:12]).replace('__JS__',sha(js)[:12]).encode()
    app=(site/'v700/app.js').read_text()
    old="+practicePicker(kind)+section('Luyện theo Part',"
    new="""+section('Tìm bài theo chủ đề',`<div class="grid"><a class="card-link" href="practice-finder.html?skill=${kind}"><h3>Tìm theo chủ đề, trình độ và dạng bài →</h3><p>Tìm tên nhóm theo dữ liệu gốc trong 50 đề; không nhân bản câu hỏi.</p></a></div>`)"""+old
    assert app.count(old)==1 and 'practice-finder.html?skill=' not in app
    app=app.replace(old,new).encode()
    hub=(site/'v700/index.html').read_text()
    hub,n=re.subn(r'(<script defer src="app\.js)(?:\?v=[A-Za-z0-9-]+)?("></script>)',lambda m:m[1]+'?v=finder-'+sha(app)[:12]+m[2],hub);assert n==1
    out={'v700/practice-finder-data.json':data,'v700/practice-finder.js':js,'v700/practice-finder.css':css,'v700/practice-finder.html':html,'v700/app.js':app,'v700/index.html':hub.encode()}
    assert set(out)==PUBLIC_ADDED|PUBLIC_MODIFIED
    for k,v in out.items():(site/k).write_bytes(v)
    after=scan(site);assert after.keys()-before.keys()==PUBLIC_ADDED and not before.keys()-after.keys()
    assert {p for p in before if before[p]!=after[p]}==PUBLIC_MODIFIED
    assert sum(n for n,_ in after.values())<980_000_000
    print('PASS exact 5150 original groups, 10000 questions in 50 exams, 750 Part7 document counts, no answer data or changed bank; index bytes',len(data))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);install(p.parse_args().site)
