#!/usr/bin/env python3
"""Install only the local backup overlay; preserve all other legacy controls."""
from pathlib import Path
import hashlib, re, sys
HERE=Path(__file__).resolve().parent
ASSETS=("backup-core.js","backup-ui.js","backup.css")
changed=["v260/tools.html","v260/tools.js",*[f"v700/{x}" for x in ASSETS]]
START="function backup(){"
END="async function quality(){"
BACKUP="""function backup(){
 // EC700_BACKUP_ROUTE: keep the historic v260/tools.html?tab=backup entry point.
 if(!window.EC700BackupUI){M.innerHTML=head('Sao lưu V700 chưa sẵn sàng','Không tải được công cụ. Hãy tải lại trang trước khi xuất hoặc nhập để không bỏ sót dữ liệu.');return}
 window.EC700BackupUI.mount(M);
}
"""
def sha(raw):return hashlib.sha256(raw).hexdigest()[:12]
def install(site):
    site=Path(site)
    tools=site/'v260/tools.js'; html=site/'v260/tools.html'
    original=tools.read_text(encoding='utf-8')
    assert original.count(START)==1 and original.count(END)==1, 'unexpected v260 backup route anchor'
    a=original.index(START); b=original.index(END,a)
    js=original[:a]+BACKUP+original[b:]
    raw=html.read_text(encoding='utf-8')
    # Strip only our exact earlier injected marker block if installed already.
    pattern=r'<!-- EC700_BACKUP_ASSETS_BEGIN -->.*?<!-- EC700_BACKUP_ASSETS_END -->'
    raw,n=re.subn(pattern,'',raw,flags=re.S); assert n<=1
    assert raw.count('<script defer src="core.js"></script>')==1, 'unexpected v260 core script anchor'
    asset_bytes={x:(HERE/x).read_bytes() for x in ASSETS}
    block='<!-- EC700_BACKUP_ASSETS_BEGIN -->'+''.join([
      f'<script defer src="../v700/backup-core.js?v={sha(asset_bytes["backup-core.js"])}"></script>',
      f'<script defer src="../v700/backup-ui.js?v={sha(asset_bytes["backup-ui.js"])}"></script>',
      f'<link rel="stylesheet" href="../v700/backup.css?v={sha(asset_bytes["backup.css"])}">',
      '<!-- EC700_BACKUP_ASSETS_END -->'])
    raw=raw.replace('<script defer src="core.js"></script>','<script defer src="core.js"></script>'+block,1)
    raw,n=re.subn(r'<script defer src="tools\.js(?:\?v=backup700-[0-9a-f]{12})?"></script>',f'<script defer src="tools.js?v=backup700-{sha(js.encode())}"></script>',raw)
    assert n==1, 'unexpected v260 tools script anchor'
    # All source/anchor validation above before writing anything.
    (site/'v700').mkdir(parents=True,exist_ok=True)
    for name,data in asset_bytes.items():(site/'v700'/name).write_bytes(data)
    tools.write_text(js,encoding='utf-8'); html.write_text(raw,encoding='utf-8')
    return changed
if __name__=='__main__':
    if len(sys.argv)!=2: raise SystemExit('Usage: python install_backup.py <assembled-site>')
    print('Installed local backup overlay:',', '.join(install(sys.argv[1])))
