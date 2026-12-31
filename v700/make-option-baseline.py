"""Read-only baseline fixture for reason-overlay browser comparison."""
import os,re,shutil,sys,hashlib
from pathlib import Path
import install_option_reasons as ir
site=Path(sys.argv[1]).resolve();dest=Path(sys.argv[2]).resolve()
assert not dest.exists() and not dest.is_relative_to(site)
app=site/ir.APP;html=site/ir.HTML;mapf=site/ir.PUBLIC
before={f:hashlib.sha256(f.read_bytes()).hexdigest() for f in (app,html,mapf)}
s=app.read_text();h=html.read_text()
assert s.count(ir.FUNCTION)==1 and s.count(ir.NEW)==1
s=s.replace(ir.FUNCTION,'',1).replace(ir.NEW,ir.OLD,1)
h,n=re.subn(r'<script defer src="\.\./v700/part2-option-reasons\.js\?v=[a-f0-9]{12}"></script>','',h);assert n==1
h,n=re.subn(r'<script defer src="v700-app\.js\?v=[a-f0-9]{12}"></script>','<script defer src="v700-app.js?v='+ir.digest(s.encode())[:12]+'"></script>',h);assert n==1
# Use hardlinks for read-only test assets; unlink changed paths before writing.
shutil.copytree(site,dest,copy_function=os.link)
for rel,data in [(ir.APP,s),(ir.HTML,h)]:
 f=dest/rel;f.unlink();f.write_text(data)
(dest/ir.PUBLIC).unlink()
assert all(hashlib.sha256(f.read_bytes()).hexdigest()==sha for f,sha in before.items())
print('Baseline fixture made without altering any published site bytes.')
