"""Connect public hub to owner-private hosted study; no source materials in repository."""
from pathlib import Path
import argparse,hashlib,re
URL="https://toeic-trong-anh-kho-de-rieng.kh-ng-gian-l-0708.chatgpt.site"
def sha(b):return hashlib.sha256(b).hexdigest()
def scan(site):return {p.relative_to(site).as_posix():(p.stat().st_size,sha(p.read_bytes())) for p in site.rglob('*') if p.is_file()}
def apply(site):
 before=scan(site)
 app=site/'v700/app.js';idx=site/'v700/index.html';prep=site/'v700/preparation.html';legacy=site/'v700/preparation-local.html'
 assert not legacy.exists() and prep.exists()
 s=app.read_text()
 target='href="preparation.html">Mở kho học liệu riêng →</a>'
 assert s.count(target)==1
 s=s.replace(target,f'href="{URL}">Vào kho đề ETS · 1.000 câu nghe · 600 từ →</a>')
 old='Mở gói tài liệu đã chuẩn bị ngay trên thiết bị này; bài làm riêng, không trộn với 50 đề mô phỏng. Không cần tài khoản.'
 assert s.count(old)==1
 s=s.replace(old,'Chọn đề và Part để học ngay tại kho riêng. Không cần tải hoặc giải nén tệp; quyền truy cập được bảo vệ bằng tài khoản ChatGPT hiện có của anh. Không trộn với 50 đề mô phỏng.')
 app.write_text(s)
 h=idx.read_text()
 h,n=re.subn(r'(<script defer src="app\.js)(?:\?v=[A-Za-z0-9-]+)?("></script>)',lambda m:m[1]+'?v=timed-'+sha(s.encode())[:12]+m[2],h);assert n==1;idx.write_text(h)
 legacy.write_bytes(prep.read_bytes())
 prep.write_text(f'''<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url={URL}"><title>Kho đề TOEIC riêng</title><main><h1>Kho đề ETS và bài nghe cá nhân</h1><p><a href="{URL}">Mở kho đề của anh</a></p><p><a href="preparation-local.html">Trình đọc tệp cũ (dự phòng)</a></p></main></html>''')
 after=scan(site)
 assert after.keys()-before.keys()=={'v700/preparation-local.html'}
 assert not before.keys()-after.keys()
 assert {k for k in before if before[k]!=after[k]}=={'v700/app.js','v700/index.html','v700/preparation.html'}
 assert after['v700/preparation-local.html']==before['v700/preparation.html']
 assert sum(n for n,_ in after.values())<980_000_000
 print('PASS all existing data and media preserved, private direct link only')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);apply(p.parse_args().site)
