"""Install the official timed NASA shadowing addition without changing original material."""
from pathlib import Path
import shutil,sys
SRC=Path(__file__).resolve().parent
SITE=Path(sys.argv[1]).resolve()
for name in ('index.html','app.js','shadowing.html','shadowing.js','nasa-shadowing-data.js'):
    shutil.copy2(SRC/name,SITE/'v700'/name)
def edit(path,replacements):
    p=SITE/path
    s=p.read_text(encoding='utf-8')
    for old,new in replacements:
        assert s.count(old)==1, (path,old,s.count(old))
        s=s.replace(old,new)
    p.write_text(s,encoding='utf-8')
edit('video-v700.html',[
    ('<script defer src="./video-v28-data.js"></script>','<script defer src="./video-v28-data.js"></script><script defer src="./v700/nasa-shadowing-data.js?v=7005"></script>'),
    ('src="./video-v700-app.js"','src="./video-v700-app.js?v=7005"')
])
edit('video-v700-app.js',[
    ("else if(x.provider==='vimeo'){await loadScript",r"else if(x.provider==='nasa'){if(!/^https:\/\/assets\.science\.nasa\.gov\/content\/dam\/science\/cds\/svs\/[\w/.-]+\.mp4$/i.test(x.mediaUrl||''))throw Error('Nguồn NASA không hợp lệ.');let v=document.createElement('video');v.controls=true;v.playsInline=true;v.preload='metadata';v.src=x.mediaUrl;box.replaceChildren(v);playing={kind:'local',el:v};v.addEventListener('error',()=>{if(g===gen)status('Video nguồn chưa tải được. Anh có thể mở trang NASA.',true)});} else if(x.provider==='vimeo'){await loadScript"),
    ("sourceType=remembered?.source||'sample';","sourceType=remembered?.source||(x.officialCaptions?'official':'sample');"),
    ("mode='hide';exercise='50';assisted=false;shadow=false;lastDuration=0;","mode=x.officialCaptions?'both':'hide';exercise='50';assisted=false;shadow=!!x.officialCaptions;lastDuration=0;"),
    ("$('v28-script-note').innerHTML=['sample','edited-sample'].includes(sourceType)","$('v28-script-note').innerHTML=sourceType==='official'?'<p class=\"v28-note\">Phụ đề Anh theo mốc gốc NASA SVS; bản dịch Việt được biên soạn. Dòng hỏi chỉ hiển thị trên màn hình không tính là câu nói. <a href=\"https://science.nasa.gov/svs/gold-resources/\" target=\"_blank\" rel=\"noopener noreferrer\">Nguồn NASA SVS</a>.</p>':['sample','edited-sample'].includes(sourceType)"),
    ("$('v28-study-content').innerHTML='<div class=\"v28-muted\">Câu ","$('v28-study-content').innerHTML=(c.prompt?'<p class=\"v28-note\"><b>Câu hỏi dẫn:</b> '+e(c.prompt.en)+'<br>'+e(c.prompt.vi)+'</p>':'')+'<div class=\"v28-muted\">Câu "),
    ('<span>261 video nguồn</span>',"<span>'+list().length+' video nguồn</span>")
])
print("Installed NASA SVS official timed captions and native source player.")
