/* English Compass V700 manual local backup. No network, account, or arbitrary storage access. */
(function(root){'use strict';
const FORMAT='english-compass-v260-backup', LIMIT=25_000_000, STORE_LIMIT=10_000_000;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const normal=s=>String(s??'').trim().toLowerCase().replace(/\s+/g,' ');
const str=s=>typeof s==='string', bool=x=>typeof x==='boolean', int=x=>Number.isInteger(x)&&x>=0;
const every=(o,fn)=>obj(o)&&Object.entries(o).every(([k,v])=>fn(v,k));
const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
/* map paths are record containers, not arbitrary deep merges. '*' matches one
 * level. Each leaf record is atomic: if both devices have it, keep local.
 * Only proven collection arrays are merged, with a per-collection identity.
 */
const spec=[];
const add=(key,label,group,opts={})=>spec.push({key,label,group,type:'object',maps:[''],arrays:{},...opts});
const map=(...paths)=>['',...paths];
const arrays=(...names)=>Object.fromEntries(names.map(x=>[x,(['history','events','attempts','activities','tests','vlogs','speed','feedback'].includes(x)?'chronology':'value')]));
const groupLR='Nghe – Đọc & đề thi',groupWords='Từ vựng & ôn lỗi',groupCourse='Lộ trình & giáo trình',groupSkills='Nói – Viết & bài luyện',groupOld='Kho học cũ',groupPrefs='Tùy chọn';
add('ec-v600-strict-1','Các đề thi thử có giờ (bản gốc)',groupLR,{check:x=>every(x,(v,k)=>/^LR\d{2}$/.test(k)&&obj(v)&&(!own(v,'id')||v.id===k))});
add('ec-v600-strict-revisions-1','Kết quả đề thi theo bản sửa',groupLR,{maps:map('*'),check:x=>every(x,(v,r)=>/^r[1-9]\d*$/.test(r)&&every(v,(row,k)=>/^LR\d{2}$/.test(k)&&obj(row)&&(!own(row,'id')||row.id===k)&&(!own(row,'bankRevision')||row.bankRevision===r)))});
add('ec-v201-exam-drill-v1','Câu trả lời và tiến độ luyện đề',groupLR,{maps:map('groups','lines'),requiredMaps:['groups','lines']});
add('ec-v700-sentence-progress-v1','Tiến độ từng câu nghe chép',groupLR,{check:x=>every(x,obj)});
add('ec-v700-dict-notes-v1','Ghi chú đoạn nghe',groupLR,{check:x=>every(x,str)});
add('ec-v700-mini-listening-v1','Luyện nghe nhanh Part 2',groupLR,{check:x=>every(x,v=>obj(v)&&(!own(v,'attempts')||int(v.attempts))&&(!own(v,'first')||bool(v.first))&&(!own(v,'last')||bool(v.last)))});
add('ec-v700-mini-reading-01-v1','Bài đọc nhanh',groupLR,{maps:map('answers'),requiredMaps:['answers'],check:x=>every(x.answers,v=>int(v)&&v<4)&&(!own(x,'index')||int(x.index))});
add('ec-v240-study-1','Luyện tập, nghe chép và lịch sử V240+',groupLR,{maps:map('answers','dictation','tasks','drafts'),arrays:arrays('history'),requiredMaps:['answers','dictation','tasks','drafts'],requiredArrays:['history']});
add('english-compass-v100-practice-v1','Luyện riêng V100–V200',groupLR,{maps:map('records'),requiredMaps:['records']});
add('ec-v700-dict-words-v1','Giỏ từ đã lưu khi nghe chép',groupWords,{check:x=>every(x,v=>obj(v)&&str(v.term)&&str(v.vi||v.meaning))});
add('ec-v700-review-v1','Câu sai và mục đánh dấu V700',groupWords,{check:x=>every(x,obj)});
add('ec-v27-state','Thẻ SRS, ngày ôn và lịch sử ôn từ',groupWords,{maps:map('cards','settings','plans','tech','imported'),arrays:arrays('events','favorites','gameMistakes'),check:x=>(!own(x,'cards')||every(x.cards,obj))&&(!own(x,'events')||x.events.every(obj))});
add('ec-v22-word-inbox','Hộp từ vựng đã lưu trước đây',groupWords,{type:'array',arrays:{'':'term'},check:x=>x.every(v=>obj(v)&&str(v.term))});
add('ec-v180-notebook-1','Sổ tay từ vựng & ghi chú',groupWords,{type:'array',arrays:{'':'en'},check:x=>x.every(v=>obj(v)&&str(v.en))});
add('ec-v500-dict-1','Ôn từ sai nghe chép V500',groupWords);
add('ec-v300-review-1','Lịch ôn các câu sai V300+',groupWords,{maps:map('items')});
add('ec-v200-error-review-1','Ôn lỗi V200',groupWords);
add('ec-v450-focus-1','Luyện thích ứng V450',groupWords,{maps:map('items'),arrays:arrays('history')});
add('ec-v400-lab-1','Ôn tốc độ, từ và dịch V400',groupWords,{maps:map('micro','translation'),arrays:arrays('speed')});
add('ec-v700-course-steps-1','Các bước từng buổi học V700',groupCourse,{maps:map('*'),check:x=>every(x,(v,k)=>/^(?:[1-9]|[1-9]\d|1[01]\d|120)$/.test(k)&&every(v,bool))});
add('ec-v700-dashboard-1','Mục tiêu, thời lượng và việc làm mỗi ngày',groupCourse,{maps:map('days','days.*'),check:x=>(!own(x,'target')||int(x.target))&&(!own(x,'minutes')||int(x.minutes))&&(!own(x,'days')||every(x.days,v=>every(v,bool)))});
add('english-compass-v120-state-v1','Tiến độ giáo trình 120 buổi, từ, kỹ năng và đề',groupCourse,{maps:map('course','studio','vocab','exams'),requiredMaps:['course','studio','vocab','exams']});
add('ec-v550-diagnosis-1','Nhận xét và mục tiêu tuần',groupCourse,{maps:map('weeks'),arrays:arrays('feedback')});
add('ec-v200-daily-plan-1','Kế hoạch từng ngày V200',groupCourse);
add('ec-v200-attempt-history-1','Lịch sử nộp bài V200',groupCourse,{type:'array',arrays:{'':'history'},check:x=>x.every(obj)});
add('ec-v260-tools-1','Lộ trình và tiến độ phát âm V260',groupCourse,{maps:map('daily','daily.*','pronunciation','plan')});
add('ec-v28-video-store','Video, phụ đề đã lưu, yêu thích & tiến độ',groupSkills,{maps:map('lessons','scores'),arrays:{fav:'id',recent:'id',custom:'id'}});
add('ec-v25-listening','Luyện nghe giao tiếp V25',groupSkills,{maps:map('items','quiz'),arrays:arrays('saved')});
add('ec-v25-toeic-speaking','Luyện nói TOEIC V25',groupSkills);
add('english-compass-speaking-v23','Luyện nói, phát âm V23',groupSkills,{maps:map('items','days'),arrays:arrays('bookmarks')});
add('compass-writing-v24','Bài viết, bản nháp và lịch sử Writing',groupSkills,{maps:map('answers','drafts','checks','ratings'),arrays:arrays('history')});
add('compass-v26-dict','Nghe chép V26',groupSkills);
add('compass-v26-native','Luyện nói phản xạ V26',groupSkills);
add('ec-v220-voice-lab','Luyện giọng US/UK V220',groupSkills);
add('ec-v87-dictation-v1','Nghe chép V87',groupSkills);
add('c26-media-fav','Yêu thích học liệu V26',groupSkills);
add('c26-media-notes','Ghi chú học liệu V26',groupSkills);
add('ec-v86:toeic','Tiến độ TOEIC V86',groupOld,{maps:map('history','drafts')});
add('ec-v86:communication','Tiến độ giao tiếp V86',groupOld,{maps:map('history','drafts')});
add('ec-v86:technical','Tiến độ kỹ thuật V86',groupOld,{maps:map('history','drafts')});
add('ec-v45-state','Kho học V45–V85',groupOld,{maps:map('done','drafts','reviewQueue'),arrays:arrays('history','vocabSeen','notes')});
add('ec-v34-state','Kho bài nói/viết V34',groupOld,{maps:map('done'),arrays:arrays('bookmarks')});
add('ec-v84-state','Tiến độ kỹ năng V84',groupOld,{maps:map('done','drafts','best','self'),arrays:arrays('history')});
/* The legacy V2 application uses a few independent collections. Do not merge
 * arbitrary nested state (sessions, exam answer records, settings). */
add('english-compass-800-v2','Giáo trình và tiến độ kho gốc V2',groupOld,{maps:map('course','course.*','vocab','longPhraseProgress','studySeconds'),arrays:arrays('attempts','vlogs','activities','tests')});
add('ec-v241-recent','Trang học truy cập gần nhất',groupPrefs,{maps:[]});
add('ec-v201-theme','Chế độ sáng / tối',groupPrefs,{type:'theme',maps:[]});
add('ec-v220-device-fallback','Tùy chọn giọng đọc thiết bị',groupPrefs,{type:'boolean',maps:[]});
const specs=Object.freeze(spec.map(x=>Object.freeze({...x,maps:Object.freeze(x.maps),arrays:Object.freeze(x.arrays)})));
const keys=Object.freeze(specs.map(x=>x.key)), byKey=new Map(specs.map(x=>[x.key,x]));
/* Bound hostile input and reject prototype-mutating object keys. No dynamic
 * code, URLs or HTML are evaluated from backup data. A word named constructor
 * is legitimate, but a constructor.prototype object is not. */
function validateTree(v){
 let nodes=0;
 function walk(x,depth){
  fail(++nodes<=500_000&&depth<=48,'Dữ liệu quá phức tạp.');
  if(x===null||str(x)||bool(x))return;
  if(typeof x==='number'){fail(Number.isFinite(x),'Dữ liệu số không hợp lệ.');return}
  fail(obj(x)||Array.isArray(x),'Dữ liệu không phải JSON.');
  for(const [k,val] of Object.entries(x)){
   fail(k!=='__proto__'&&!(k==='constructor'&&obj(val)&&own(val,'prototype')),'Tên trường không an toàn.');
   walk(val,depth+1);
  }
 }
 walk(v,0);
}
function matches(pattern,path){
 const p=pattern===''?[]:pattern.split('.');return p.length===path.length&&p.every((x,i)=>x==='*'||x===path[i]);
}
function validateValue(key,value){
 const s=byKey.get(key);fail(s,'Kho không được phép.');
 validateTree(value);
 const ok=s.type==='object'?obj(value):s.type==='array'?Array.isArray(value):s.type==='theme'?['light','dark'].includes(value):s.type==='boolean'?bool(value):false;
 fail(ok,'Sai cấu trúc.');
 if(s.type==='object'){
  for(const m of s.maps)if(m&&m.indexOf('*')<0&&!m.includes('.')&&own(value,m))fail(obj(value[m]),'Sai trường '+m+'.');
  for(const a of Object.keys(s.arrays))if(a&&!a.includes('.')&&own(value,a))fail(Array.isArray(value[a]),'Sai danh sách '+a+'.');
  for(const m of s.requiredMaps||[])fail(obj(value[m]),'Thiếu trường '+m+'.');
  for(const a of s.requiredArrays||[])fail(Array.isArray(value[a]),'Thiếu danh sách '+a+'.');
 }
 if(s.check)fail(s.check(value),'Dữ liệu học không hợp lệ.');
 return value;
}
function parseEntry(key,raw){
 fail(str(raw)&&raw.length<=STORE_LIMIT,'Kho quá lớn hoặc không đúng kiểu.');
 try{return validateValue(key,JSON.parse(raw))}catch(e){throw Error(byKey.get(key).label+': '+(e instanceof SyntaxError?'Không đọc được JSON.':e.message))}
}
function backupFrom(raws,now=new Date()){
 const entries=Object.create(null);for(const [k,v] of Object.entries(raws))entries[k]=v;
 return {format:FORMAT,date:now.toISOString(),version:700,entries};
}
function validateBackup(b){
 fail(obj(b)&&b.format===FORMAT&&obj(b.entries),'Không đúng định dạng bản sao English Compass (V260/V700).');
 const es=Object.entries(b.entries);fail(es.length>0&&es.length<=keys.length,'Không có kho dữ liệu phù hợp.');
 let total=0;
 for(const [k,raw] of es){
  fail(byKey.has(k),'Tệp chứa kho không được phép. Không nhập dữ liệu nào.');
  fail(typeof raw==='string','Sai kiểu dữ liệu của kho.');
  total+=raw.length;fail(total<=LIMIT,'Bản sao quá lớn.');
  parseEntry(k,raw);
 }
 return es;
}
function inspectLocal(storage){
 const valid=[],invalid=[];
 for(const s of specs){
  const raw=storage.getItem(s.key);if(raw===null)continue;
  try{parseEntry(s.key,raw);valid.push({key:s.key,raw,label:s.label,group:s.group,chars:raw.length})}
  catch(e){invalid.push({key:s.key,label:s.label,message:e.message})}
 }
 return {valid,invalid};
}
function exportBackup(storage,chosen){
 const local=inspectLocal(storage), selection=chosen===undefined?new Set(keys):new Set(chosen),raw=Object.create(null);
 for(const entry of local.valid)if(selection.has(entry.key))raw[entry.key]=entry.raw;
 const backup=backupFrom(raw);validateBackup(backup);
 fail(JSON.stringify(backup).length<=LIMIT,'Bản sao quá lớn. Hãy xuất thành các nhóm kho nhỏ hơn.');
 return backup;
}
/* Semantic equality, independent of object property ordering. Used only on
 * bounded, already validated JSON, not on live JS objects from the page. */
function stable(x){
 if(x===null||typeof x!=='object')return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(stable).join(',')+']';
 return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
}
const cloneMap=x=>Object.assign(Object.create(null),x);
function arrayIds(v,kind){
 if(kind==='term'&&obj(v)&&str(v.term)&&normal(v.term))return ['term:'+normal(v.term)];
 if(kind==='en'&&obj(v)&&str(v.en)&&normal(v.en))return ['en:'+normal(v.en),...(str(v.id)&&v.id?['id:'+v.id]:[])];
 if(kind==='id'&&obj(v)&&str(v.id))return ['id:'+v.id];
 if(kind==='history'&&obj(v)){
  const t=v.submitted??v.t??v.timestamp;if((str(t)||typeof t==='number')&&v.id!=null)return ['attempt:'+v.id+':'+t];
 }
 return ['value:'+stable(v)];
}
function historyTime(v){
 if(!obj(v))return NaN;const t=v.submitted??v.time??v.t??v.timestamp??v.date;
 return typeof t==='number'&&Number.isFinite(t)?t:str(t)&&t.length<=40?Date.parse(t):NaN;
}
function merge(key,local,incoming){
 const s=byKey.get(key);let added=0,conflicts=0,same=0;
 function visit(a,b,path){
  if(stable(a)===stable(b)){same++;return a}
  if(obj(a)&&obj(b)&&s.maps.some(p=>matches(p,path))){
   const out=cloneMap(a);
   for(const [k,v] of Object.entries(b)){
    if(!own(a,k)){out[k]=v;added++}
    else out[k]=visit(a[k],v,[...path,k]);
   }
   return out;
  }
  const arr=Object.entries(s.arrays).find(([p])=>matches(p,path));
  if(arr&&Array.isArray(a)&&Array.isArray(b)){
   const out=a.slice(),ids=new Map();
   for(const v of a)for(const id of arrayIds(v,arr[1]))if(!ids.has(id))ids.set(id,v);
   const start=out.length;for(const v of b){const aliases=arrayIds(v,arr[1]),matched=aliases.filter(id=>ids.has(id));if(matched.length){if(matched.every(id=>stable(ids.get(id))===stable(v)))same++;else conflicts++;continue}out.push(v);for(const id of aliases)ids.set(id,v);added++}
   // Preserve chronology for proven timed histories when all entries carry a time.
   if(out.length!==start&&['history','chronology'].includes(arr[1])&&out.every(v=>Number.isFinite(historyTime(v))))out.sort((x,y)=>historyTime(x)-historyTime(y));
   return out;
  }
  conflicts++;return a;
 }
 const value=visit(local,incoming,[]);validateValue(key,value);
 return {value,added,conflicts,same};
}
function preview(storage,b){
 return validateBackup(b).map(([key,incoming])=>{
  const s=byKey.get(key),current=storage.getItem(key);
  if(current===null)return {key,label:s.label,group:s.group,status:'new',current,incoming,defaultMode:'merge',merged:incoming,added:0,conflicts:0,same:0};
  try{
   const a=parseEntry(key,current),z=parseEntry(key,incoming),r=merge(key,a,z),sameData=stable(a)===stable(z),merged=r.added?JSON.stringify(r.value):current;
   return {key,label:s.label,group:s.group,status:sameData?'same':'different',current,incoming,merged,defaultMode:sameData?'keep':'merge',added:r.added,conflicts:r.conflicts,same:r.same};
  }catch(e){
   return {key,label:s.label,group:s.group,status:'invalid-local',current,incoming,defaultMode:'keep',merged:current,added:0,conflicts:0,same:0};
  }
 });
}
function plan(rows,choices){
 const out=[];
 for(const row of rows){
  const mode=choices[row.key]||'keep';
  fail(['merge','keep','replace'].includes(mode),'Lựa chọn khôi phục không hợp lệ.');
  if(mode==='keep')continue;
  if(mode==='merge'&&row.status==='invalid-local')throw Error('Kho hiện tại bị lỗi; chỉ có thể giữ hoặc thay sau khi sao lưu.');
  const next=mode==='replace'?row.incoming:row.merged;
  if(next===row.current)continue;
  parseEntry(row.key,next);
  out.push({key:row.key,old:row.current,next,destructive:mode==='replace'&&row.current!==null});
 }
 return out;
}
function apply(storage,changes,{allowReplace=false}={}){
 fail(Array.isArray(changes)&&changes.length>0,'Không có thay đổi cần ghi.');
 const seen=new Set();
 for(const c of changes){
  fail(byKey.has(c.key)&&!seen.has(c.key),'Kho không được phép hoặc bị trùng.');seen.add(c.key);
  fail(!c.destructive||allowReplace,'Chưa xác nhận thay dữ liệu đang có.');
  fail(storage.getItem(c.key)===c.old,'Dữ liệu trên thiết bị đã thay đổi. Hãy xem lại bản xem trước.');
  parseEntry(c.key,c.next);
 }
 const attempted=[];
 try{
  for(const c of changes){
   attempted.push(c);
   storage.setItem(c.key,c.next);
   if(storage.getItem(c.key)!==c.next)throw Error('storage verification');
  }
 }catch(e){
  let rolledBack=true;
  for(const c of attempted)if(c.old===null)try{storage.removeItem(c.key)}catch{rolledBack=false}
  for(const c of attempted)if(c.old!==null)try{storage.setItem(c.key,c.old)}catch{rolledBack=false}
  for(const c of attempted)try{if(storage.getItem(c.key)!==c.old)rolledBack=false}catch{rolledBack=false}
  throw Error(rolledBack?'Không ghi đủ bản sao (có thể hết dung lượng). Đã phục hồi dữ liệu trước khi nhập.':'Không ghi đủ bản sao; không thể xác nhận khôi phục toàn bộ. Hãy giữ bản sao gốc và không xóa dữ liệu.');
 }
 return changes.length;
}
root.EC700Backup=Object.freeze({FORMAT,LIMIT,keys,specs,validateBackup,inspectLocal,exportBackup,preview,plan,apply});
})(typeof globalThis!=='undefined'?globalThis:this);
