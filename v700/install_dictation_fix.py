from pathlib import Path
import shutil,sys
SRC=Path(__file__).resolve().parent;SITE=Path(sys.argv[1]).resolve()
shutil.copy2(SRC/'lr-study.js',SITE/'v201/v700-app.js')
p=SITE/'v201/v700.html';s=p.read_text(encoding='utf-8')
old='src="v700-app.js?v=7006"'
assert s.count(old)==1
p.write_text(s.replace(old,'src="v700-app.js?v=7007"'),encoding='utf-8')
print('Dictation focus/click no longer reveals answers; only explicit hints and listening check reveal.')
