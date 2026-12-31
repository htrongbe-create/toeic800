from pathlib import Path
import shutil,sys
SRC=Path(__file__).resolve().parent
SITE=Path(sys.argv[1]).resolve()
for name in ('app.js','index.html','dictation.css'):
    shutil.copy2(SRC/name,SITE/'v700'/name)
shutil.copy2(SRC/'lr-study.js',SITE/'v201/v700-app.js')
p=SITE/'v201/v700.html';s=p.read_text(encoding='utf-8')
assert s.count('src="v700-app.js"')==1 and s.count('</head>')==1
s=s.replace('src="v700-app.js"','src="v700-app.js?v=7007"').replace('</head>','<link rel="stylesheet" href="../v700/dictation.css?v=7006"></head>')
p.write_text(s,encoding='utf-8')
print('Updated existing LR practice with focused dictation UI; original bank and playback paths unchanged.')
