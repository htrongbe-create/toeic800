"""Install separate timed practice; no bank/history mutations."""
from pathlib import Path
import argparse, hashlib, re
SRC=Path(__file__).resolve().parent
ADDED={'v700/timed-practice.html','v700/timed-practice.css','v700/timed-practice.js'}
CHANGED={'v700/app.js','v700/index.html'}
def sha(b):return hashlib.sha256(b).hexdigest()
def scan(site):return {p.relative_to(site).as_posix():(p.stat().st_size,sha(p.read_bytes())) for p in site.rglob('*') if p.is_file()}
def install(site):
    before=scan(site);out={p:(SRC/Path(p).name).read_bytes() for p in ADDED}
    html=out['v700/timed-practice.html'].decode()
    deps={'__CSS__':'timed-practice.css','__JS__':'timed-practice.js','__REV_CORE__':'revision-core.js','__REV_DATA__':'revision-data.js','__P2__':'part2-option-reasons.js','__REVIEW__':'quality-reviewed.js','__QUALITY__':'quality-engine.js'}
    for token,f in deps.items():
        assert html.count(token)==1
        payload=out.get('v700/'+f)
        if payload is None:payload=(site/'v700'/f).read_bytes()
        html=html.replace(token,sha(payload)[:12])
    out['v700/timed-practice.html']=html.encode()
    app=(site/'v700/app.js').read_text();old="+section('Luyện tập từng Part trước khi thi',"
    new="""+section('Luyện bấm giờ · chọn kỹ năng hoặc nhiều Part',`<div class="grid"><a class="card-link" href="timed-practice.html?mode=listening"><h3>Listening · 45 phút</h3><p>Phát MP3 gốc từng nhóm, không lộ đáp án.</p></a><a class="card-link" href="timed-practice.html?mode=reading"><h3>Reading · 75 phút</h3><p>Luyện theo thời gian, chữa sau khi nộp.</p></a><a class="card-link" href="timed-practice.html"><h3>Tự chọn các Part</h3><p>Chọn một hoặc nhiều Part. Không ghi đè điểm thi đầy đủ.</p></a></div>`)"""+old
    assert app.count(old)==1 and 'timed-practice.html' not in app
    app=app.replace(old,new).encode()
    h=(site/'v700/index.html').read_text();h,n=re.subn(r'(<script defer src="app\.js)(?:\?v=[A-Za-z0-9-]+)?("></script>)',lambda m:m[1]+'?v=timed-'+sha(app)[:12]+m[2],h);assert n==1
    out.update({'v700/app.js':app,'v700/index.html':h.encode()});assert set(out)==ADDED|CHANGED
    for k,v in out.items():(site/k).write_bytes(v)
    after=scan(site);assert after.keys()-before.keys()==ADDED and not before.keys()-after.keys()
    assert {k for k in before if before[k]!=after[k]}==CHANGED
    assert sum(n for n,_ in after.values())<980_000_000
    print('PASS independent timed practice: three added route assets and two hub/cache changes only; all learning data unchanged')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);install(p.parse_args().site)
