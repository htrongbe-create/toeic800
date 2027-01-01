/* UI for manual backup on v260/tools.html?tab=backup. Browser-local only. */
(function(root){'use strict';
const el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x};
const size=n=>n<1024?String(n)+' ký tự':n<1024*1024?(n/1024).toLocaleString('vi-VN',{maximumFractionDigits:1})+' nghìn ký tự':(n/1024/1024).toLocaleString('vi-VN',{maximumFractionDigits:1})+' triệu ký tự';
const dt=s=>{if(typeof s!=='string'||s.length>80)return 'Không có ngày';const d=new Date(s);return Number.isFinite(d.valueOf())?d.toLocaleString('vi-VN'):'Không có ngày'};
function download(b){
 const blob=new Blob([JSON.stringify(b,null,2)],{type:'application/json'});if(blob.size>root.EC700Backup.LIMIT)throw Error('Bản sao quá lớn. Hãy chia thành các nhóm kho nhỏ hơn.');
 const a=document.createElement('a'),u=URL.createObjectURL(blob);
 a.href=u;a.download='english-compass-v700-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30_000);
}
function mount(main){
 const B=root.EC700Backup;
 if(!B)throw Error('Không tải được công cụ Sao lưu V700. Hãy tải lại trang.');
 main.innerHTML='<div class="ec700-backup"><h1>Sao lưu &amp; chuyển tiến độ</h1><p class="tool-sub">Tiến độ ở trên từng thiết bị. Chuyển dữ liệu bằng tệp JSON của anh, không cần tài khoản và không có đồng bộ tự động.</p>'+
 '<section class="tool-card backup-guide"><h2>Chuyển giữa iPhone và máy tính</h2><ol><li>Trên máy đang học, tải bản sao JSON mới nhất xuống.</li><li>Chuyển tệp qua ứng dụng Tệp (Files), thư mục iCloud Drive, AirDrop hoặc cáp.</li><li>Trên thiết bị kia, mở mục Sao lưu này, chọn tệp và xem trước. Mặc định chỉ bổ sung dữ liệu mới, giữ mục đã có nếu trùng.</li></ol><p class="tool-sub">Không gửi tệp lên website. Không xuất mật khẩu, token, dữ liệu đồng bộ riêng, tệp ghi âm/video thực tế hoặc toàn bộ dữ liệu trình duyệt. Tệp có thể chứa ghi chú bài học do anh viết, hãy cất riêng.</p></section>'+
 '<section class="tool-card"><h2>1. Tải bản sao của thiết bị này</h2><p id="backup-count" role="status">Đang đọc các kho học…</p><details id="backup-export-details"><summary>Chọn kho muốn sao lưu</summary><div id="backup-export-list"></div><div class="tool-controls"><button type="button" id="backup-export-all">Chọn tất cả</button><button type="button" id="backup-export-none">Bỏ chọn tất cả</button></div></details><div class="tool-controls"><button type="button" class="primary" id="export">Tải bản sao lưu</button><button type="button" id="backup-refresh">Kiểm tra kho trên máy</button></div><p id="backup-status" role="status" aria-live="polite"></p></section>'+
 '<section class="tool-card"><h2>2. Nhập từ thiết bị khác</h2><p class="tool-note">Chọn tệp chỉ để xem trước, chưa ghi gì vào thiết bị. Bản sao V260 trước đây vẫn nhập được; nội dung không có trong tệp sẽ không bị xóa.</p><label for="import">Chọn tệp .json đã sao lưu</label><input type="file" id="import" accept=".json,application/json"><div id="import-list"></div><p id="restore-status" role="status" aria-live="polite"></p></section>'+
 '<p><a class="btn" href="../v700/index.html">← Về English Compass V700</a></p></div>';
 const $=id=>main.querySelector('#'+id),status=(id,text)=>{$(id).textContent=text};
 const storage=root.localStorage;
 let localRows=[],invalidRows=[],rows=[],choices=Object.create(null),fileBackup=null,sequence=0;
 function refreshExport(){
  const {valid,invalid}=B.inspectLocal(storage);localRows=valid;invalidRows=invalid;
  status('backup-count',valid.length+' / '+B.keys.length+' kho học được hỗ trợ đang có dữ liệu trên thiết bị này.'+(invalid.length?' '+invalid.length+' kho lỗi sẽ không được đưa vào bản sao.':''));
  const list=$('backup-export-list');list.replaceChildren();
  if(!valid.length)list.append(el('p','tool-sub','Chưa có kho hợp lệ để xuất. Hãy học hoặc chép từ trên máy này trước.'));
  for(const row of valid){
   const label=el('label','backup-export-row'),ck=el('input');ck.type='checkbox';ck.checked=true;ck.dataset.backupKey=row.key;ck.addEventListener('change',updateExportButton);
   const info=el('span','backup-info');info.append(el('strong','',row.label),el('small','tool-sub',row.group+' · '+size(row.chars)));
   label.append(ck,info);list.append(label);
  }
  for(const row of invalid){const p=el('p','backup-warning','Không xuất: '+row.label+' · dữ liệu hiện tại không đọc được. Dữ liệu gốc vẫn giữ nguyên.');list.append(p)}
  $('backup-export-details').open=false;updateExportButton();
 }
 function selectedExport(){return [...main.querySelectorAll('[data-backup-key]:checked')].map(x=>x.dataset.backupKey)}
 function updateExportButton(){$('export').disabled=!selectedExport().length}
 function toggleExport(on){for(const ck of main.querySelectorAll('[data-backup-key]'))ck.checked=on;updateExportButton()}
 $('backup-export-all').onclick=()=>toggleExport(true);$('backup-export-none').onclick=()=>toggleExport(false);
 $('export').onclick=()=>{try{const b=B.exportBackup(storage,selectedExport());download(b);status('backup-status','Đã tạo tệp JSON gồm '+Object.keys(b.entries).length+' kho. Kiểm tra tệp đã lưu trong mục Tải xuống hoặc ứng dụng Tệp.')}catch(e){status('backup-status',e.message)}};
 $('backup-refresh').onclick=()=>{try{refreshExport();status('backup-status','Đã đọc lại các kho trên thiết bị.')}catch(e){status('backup-status',e.message)}};
 function summarize(row){
  if(row.status==='new')return 'Máy này chưa có kho. Có thể nhập nguyên kho.';
  if(row.status==='same')return 'Hai kho có cùng dữ liệu. Không cần ghi lại.';
  if(row.status==='invalid-local')return 'Kho hiện tại bị lỗi cấu trúc. Mặc định bỏ qua để không ghi đè.';
  return 'Gộp an toàn: thêm '+row.added+' mục/nhánh mới; giữ '+row.conflicts+' mục không giống đang có.';
 }
 function allChoices(){
  for(const select of main.querySelectorAll('[data-restore-key]'))choices[select.dataset.restoreKey]=select.value;
  return choices;
 }
 function updatePlan(resetConfirm=true){
  if(resetConfirm)$('backup-confirm-replace').checked=false;
  try{
   const changes=B.plan(rows,allChoices()),replace=changes.filter(c=>c.destructive).length;
   $('backup-replace-warning').hidden=replace===0;
   status('backup-preview-summary',changes.length+' kho sẽ được ghi'+(replace?' · '+replace+' kho được chọn thay toàn bộ':' · không ghi đè mục trùng khi gộp')+'.');
   $('restore').disabled=changes.length===0||replace>0&&!$('backup-confirm-replace').checked;
  }catch(e){$('restore').disabled=true;status('backup-preview-summary',e.message)}
 }
 function chooseSafe(skip){
  for(const row of rows){const select=[...main.querySelectorAll('[data-restore-key]')].find(s=>s.dataset.restoreKey===row.key);if(select)select.value=skip?'keep':row.defaultMode}
  updatePlan();
 }
 function showPreview(){
  rows=B.preview(storage,fileBackup);choices=Object.create(null);
  const list=$('import-list');list.replaceChildren();
  const intro=el('div','backup-preview-head');intro.append(el('h3','','Xem trước '+rows.length+' kho'),el('p','tool-sub','Ngày sao lưu: '+dt(fileBackup.date)));list.append(intro);
  const controls=el('div','tool-controls');const safe=el('button','','Chọn gộp an toàn'),skip=el('button','','Bỏ qua tất cả'),refresh=el('button','','Xem lại dữ liệu máy này');
  for(const b of [safe,skip,refresh])b.type='button';
  safe.onclick=()=>chooseSafe(false);skip.onclick=()=>chooseSafe(true);refresh.onclick=()=>{try{showPreview();status('restore-status','Đã làm mới bản xem trước. Chưa ghi dữ liệu.')}catch(e){status('restore-status',e.message)}};
  controls.append(safe,skip,refresh);list.append(controls);
  for(const row of rows){
   const card=el('div','backup-import-row');const info=el('div','backup-info');
   info.append(el('strong','',row.label),el('small','tool-sub',row.group),el('p','backup-row-summary',summarize(row)));card.append(info);
   const label=el('label','backup-mode-label','Cách nhập'),select=el('select');select.dataset.restoreKey=row.key;select.setAttribute('aria-label','Cách nhập '+row.label);
   const opts=[['keep','Bỏ qua, giữ nguyên máy này']];
   if(row.status!=='invalid-local')opts.unshift(['merge',row.status==='new'?'Nhập kho mới':'Gộp, giữ mục trùng trên máy này']);
   if(row.current!==null)opts.push(['replace','Thay toàn bộ bằng tệp']);
   for(const [value,text] of opts){const o=el('option','',text);o.value=value;select.append(o)}select.value=row.defaultMode;
   select.onchange=()=>updatePlan();label.append(select);card.append(label);list.append(card);
  }
  const summary=el('p','backup-summary');summary.id='backup-preview-summary';summary.setAttribute('aria-live','polite');list.append(summary);
  const danger=el('div','backup-warning');danger.id='backup-replace-warning';danger.hidden=true;
  danger.append(el('p','','Thay toàn bộ có thể xóa mục đã có trong kho được chọn. Hãy tải bản sao của máy này ở bước 1 trước.'));
  const label=el('label','backup-confirm'),ck=el('input');ck.type='checkbox';ck.id='backup-confirm-replace';label.append(ck,el('span','','Tôi đã có bản sao của máy này và đồng ý thay các kho đã chọn.'));danger.append(label);list.append(danger);
  ck.onchange=()=>updatePlan(false);
  const restore=el('button','primary','Áp dụng khôi phục đã chọn');restore.type='button';restore.id='restore';list.append(restore);
  restore.onclick=()=>{
   try{
    const changes=B.plan(rows,allChoices()),n=B.apply(storage,changes,{allowReplace:ck.checked});
    showPreview();refreshExport();status('restore-status','Đã cập nhật '+n+' kho trên thiết bị này. Mở lại trang học để đọc tiến độ mới.');
   }catch(e){status('restore-status',e.message);try{showPreview()}catch{}}
  };
  updatePlan();
 }
 $('import').onchange=async ev=>{
  const n=++sequence,f=ev.target.files?.[0];fileBackup=null;rows=[];choices=Object.create(null);$('import-list').replaceChildren();status('restore-status','');
  if(!f)return;
  try{
   if(f.size>B.LIMIT)throw Error('Bản sao quá lớn (tối đa 25 MB).');
   const raw=await f.text();if(n!==sequence)return;
   const b=JSON.parse(raw.replace(/^\ufeff/,''));B.validateBackup(b);fileBackup=b;showPreview();
   status('restore-status','Bản sao hợp lệ. Kiểm tra lựa chọn trước khi áp dụng; chưa ghi dữ liệu.');
  }catch(e){if(n!==sequence)return;fileBackup=null;$('import-list').replaceChildren();status('restore-status',e instanceof SyntaxError?'Tệp JSON không hợp lệ. Chưa ghi dữ liệu.':e.message)}
 };
 try{refreshExport()}catch(e){$('export').disabled=true;status('backup-count','Không đọc được bộ nhớ trên thiết bị.');status('backup-status',e.message)}
}
root.EC700BackupUI=Object.freeze({mount});
})(typeof globalThis!=='undefined'?globalThis:this);
