"""Upgrade both existing vocabulary rooms: two-face cards, inline arrows, original-data drills."""
from pathlib import Path
import argparse, hashlib, re
SRC=Path(__file__).resolve().parent
ADD={'v700/vocab-drills.js'}
CHANGE={'v700/vocab-study.js','v700/vocab-study.html','v700/vocab-topics.js','v700/vocab-topics.html'}
MODES=[('flash','Lật thẻ'),('quiz','Trắc nghiệm'),('type','Gõ từ'),('listen','Nghe rồi gõ'),('pronounce','Phát âm'),('phrase','Lật cụm từ'),('phrase-type','Gõ cụm từ'),('sentence','Điền từ trong câu'),('compose','Đặt câu')]
def digest(b):return hashlib.sha256(b).hexdigest()
def scan(site):return {p.relative_to(site).as_posix():(p.stat().st_size,digest(p.read_bytes())) for p in site.rglob('*') if p.is_file()}
def install(site):
    before=scan(site)
    helper=(SRC/'vocab-drills.js').read_bytes()
    out={'v700/vocab-drills.js':helper}
    for page,mode,src in [('vocab-study','study-mode','vocab-flip-study.js'),('vocab-topics','mode','vocab-flip-topics.js')]:
        js=(SRC/src).read_text()
        if page=='vocab-topics':
            assert js.count('__TOPIC_DATA_HASH__')==1;js=js.replace('__TOPIC_DATA_HASH__',digest((site/'v700/vocab-topics-data.json').read_bytes())[:12])
        js=js.encode();out['v700/'+page+'.js']=js
        html=(site/'v700'/ (page+'.html')).read_text()
        select='<select id="'+mode+'">'
        a=html.index(select)+len(select);end=html.index('</select>',a)
        options=MODES+([('list','Danh sách')] if page=='vocab-study' else [])
        html=html[:a]+''.join('<option value="'+v+'">'+label+'</option>' for v,label in options)+html[end:]
        end=html.index('</label>',a)+len('</label>');html=html[:end]+'<div id="vocab-modebar" class="ec-vocab-modebar" aria-label="Chế độ học từ vựng" style="grid-column:1/-1"></div>'+html[end:]
        pat=r'<script defer src="'+re.escape(page)+r'\.js(?:\?v=[A-Za-z0-9_-]+)?"></script>'
        html,n=re.subn(pat,'<script defer src="vocab-drills.js?v='+digest(helper)[:12]+'"></script><script defer src="'+page+'.js?v='+digest(js)[:12]+'"></script>',html);assert n==1,(page,n)
        out['v700/'+page+'.html']=html.encode()
    assert set(out)==ADD|CHANGE
    for k,v in out.items():(site/k).write_bytes(v)
    after=scan(site);assert after.keys()-before.keys()==ADD and not before.keys()-after.keys()
    assert {k for k in before if before[k]!=after[k]}==CHANGE
    assert sum(n for n,_ in after.values())<980_000_000
    print('PASS vocabulary flip/drills: 1 added helper + 4 room/cache payloads only; all source vocab, 50 exams, media and history data unchanged')
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('site',type=Path);install(a.parse_args().site)
