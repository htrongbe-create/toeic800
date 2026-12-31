"""Create new V700 practice entry points using the original legacy banks.
Usage: python sw-course-build.py <existing site tree> [<overlay files directory>]
The two original entry pages are never changed, nor are any shared banks.
"""
from pathlib import Path
import shutil
import sys


def replacement(s, old, new):
    if s.count(old) != 1:
        raise ValueError(f"Expected exactly one anchor ({s.count(old)}): {old[:110]}")
    return s.replace(old, new, 1)


def base(html):
    head = '<link rel="stylesheet" href="./v700/sw-guide.css"><script src="./v700/sw-guide.js"></script></head>'
    return replacement(html, '</head>', head)


def speak(html):
    out = base(html)
    out = replacement(out, '<title>English Compass · TOEIC Speaking</title>', '<title>English Compass V700 · TOEIC Speaking</title>')
    out = replacement(out, 'href="./v201/index.html?skill=speaking">← Trung tâm Nói', 'href="./v700/index.html#speaking">← V700 · Trung tâm Nói')
    out = replacement(out, """+'<p class="muted">Chuẩn bị '+q.prep""", """+EC700Guide.speaking(q,phase)+'<p class="muted">Chuẩn bị '+q.prep""")
    out = replacement(out, """function check(){checked=true;render()}""","""function check(){if(['read','prep','talk'].includes(phase))return;checked=true;render()}""")
    out = replacement(out, """btn('Xem mẫu & tiêu chí','check()','primary')+btn('🔊 Nghe bài mẫu','say(task.sample)','',!checked)""", """btn('Xem mẫu & tiêu chí','check()','primary',['read','prep','talk'].includes(phase))+btn('🔊 Nghe bài mẫu','say(task.sample)','',!checked||['read','prep','talk'].includes(phase))""")
    out = replacement(out, """+'</ul>'+CompassStudy25.html(q.prompt+' '+q.sample+' '+draft)""", """+'</ul>'+EC700Guide.speakingReview(q)+CompassStudy25.html(q.prompt+' '+q.sample+' '+draft)""")
    return out


def write(html):
    out = base(html)
    out = replacement(out, 'WRITING STUDIO · V24', 'WRITING STUDIO · V700')
    out = replacement(out, 'Writing Studio · V24', 'Writing Studio · V700')
    out = replacement(out, 'href="./v201/index.html?skill=writing">← Trung tâm Viết', 'href="./v700/index.html#writing">← V700 · Trung tâm Viết')
    out = replacement(out, """+' từ</span></div><textarea id="answer" class="'""","""+' từ</span></div>'+(!testing?EC700Guide.writing(t):'')+'<textarea id="answer" class="'""")
    return out


def main(site, src):
    site=Path(site).resolve()
    src=Path(src).resolve()
    overlay=site/'v700'
    overlay.mkdir(exist_ok=True)
    for name in ('sw-guide.js','sw-guide.css','course.html','course.js','course.css'):
        dest=overlay/name
        # Allow workflow that already copies new assets from repo.
        if dest.resolve()!= (src/name).resolve():
            shutil.copyfile(src/name,dest)
    for old,new,fn in (
        ('speaking-toeic-v25.html','speaking-toeic-v700.html',speak),
        ('writing-v24.html','writing-v700.html',write),
    ):
        src_bytes=(site/old).read_bytes()
        output=fn(src_bytes.decode('utf-8'))
        (site/new).write_bytes(output.encode('utf-8'))
        assert (site/old).read_bytes()==src_bytes
        print(f"Created {new}, preserving {old} ({len(src_bytes)} bytes)")


if __name__=='__main__':
    if len(sys.argv) not in (2,3):
        raise SystemExit('Usage: sw-course-build.py SITE_DIR [ASSET_DIR]')
    main(sys.argv[1], sys.argv[2] if len(sys.argv)==3 else Path(__file__).parent)
