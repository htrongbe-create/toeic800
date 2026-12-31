from pathlib import Path
import shutil,sys
SRC=Path(__file__).resolve().parent;SITE=Path(sys.argv[1]).resolve()
for name in ('app.js','index.html','course.html','course.js','course.css','study-lab.css','vocab-study.html','vocab-study.js','grammar-practice.html','grammar-practice.js'):
    shutil.copy2(SRC/name,SITE/'v700'/name)
print('Installed V700 Part 5 topic practice, shared-SRS vocabulary study and explicit course completion; existing question/audio and progress identifiers preserved.')
