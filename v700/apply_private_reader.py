"""Add local-only personal materials reader to a verified release artifact.
Never copies user ZIPs, scanned content, answer keys, or audio to Pages.
"""
from pathlib import Path
import argparse,hashlib,re
SRC=Path(__file__).resolve().parent
ADDED={'v700/preparation.html','v700/preparation.js'}
MODIFIED={'v700/index.html','v700/app.js'}
def sha(b):return hashlib.sha256(b).hexdigest()
def scan(site):return {p.relative_to(site).as_posix():(p.stat().st_size,sha(p.read_bytes())) for p in site.rglob('*') if p.is_file()}
def install(site):
    before=scan(site)
    assert not ADDED & before.keys()
    assert MODIFIED<=before.keys()
    js=(SRC/'preparation.js').read_bytes()
    html=(SRC/'preparation.html').read_text()
    assert html.count('src="preparation.js"')==1
    html=html.replace('src="preparation.js"','src="preparation.js?v='+sha(js)[:12]+'"').encode()
    app=(site/'v700/app.js').read_text()
    old="routes[r]();document.title='English Compass · TOEIC 990'"
    new="""routes[r]();if(['home','listening','reading','vocab','exam','library'].includes(r)){const labels={home:'Kho tài liệu của anh',listening:'Luyện nghe theo tài liệu của anh',reading:'Luyện đọc theo tài liệu của anh',vocab:'600 Essential Words và từ vựng theo đề',exam:'Kho đề riêng · ETS và đề anh có',library:'Nhập tài liệu riêng'};main.firstElementChild?.insertAdjacentHTML('afterend',`<section class="panel" aria-label="Kho tài liệu cá nhân"><h2>${labels[r]}</h2><p class="muted">Mở gói tài liệu đã chuẩn bị ngay trên thiết bị này; bài làm riêng, không trộn với 50 đề mô phỏng. Không cần tài khoản.</p><div class="actions"><a class="primary" data-private-reader-entry href="preparation.html">Mở kho học liệu riêng →</a></div></section>`)}document.title='English Compass · TOEIC 990'"""
    assert app.count(old)==1 and 'data-private-reader-entry' not in app
    app=app.replace(old,new).encode()
    hub=(site/'v700/index.html').read_text()
    hub,n=re.subn(r'(<script defer src="app\.js)(?:\?v=[A-Za-z0-9-]+)?("></script>)',lambda m:m[1]+'?v=timed-'+sha(app)[:12]+m[2],hub);assert n==1
    out={'v700/preparation.html':html,'v700/preparation.js':js,'v700/index.html':hub.encode(),'v700/app.js':app}
    assert set(out)==ADDED|MODIFIED
    for k,v in out.items():(site/k).write_bytes(v)
    after=scan(site)
    assert after.keys()-before.keys()==ADDED and not before.keys()-after.keys()
    assert {k for k in before if before[k]!=after[k]}==MODIFIED
    assert sum(n for n,_ in after.values())<980_000_000
    assert not any(p.endswith('.zip') or 'private-all-qa' in p for p in after.keys()-before.keys())
    print('PASS local-only reader, exactly two generic assets + two hub entry files; all existing data/media/progress files byte-for-byte unchanged')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);install(p.parse_args().site)
