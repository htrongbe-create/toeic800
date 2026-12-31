/* Isolated proof-of-concept. Not a production overlay. */
(function(root){
'use strict';
const BASE='base', REV=/^r[1-9]\d*$/, EXAM=/^LR\d{2}$/;
const fail=(ok,msg)=>{if(!ok)throw new Error(msg)};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function identities(g){return [g.id,...g.questions.map(q=>q.id),...g.source.map(x=>x.id)]}
// Metadata is source-hash-bound and built/validated by installer. Runtime
// additionally rejects collisions and non-replacement references.
function build(base,manifest){
 fail(manifest?.schema===1&&Array.isArray(manifest.revisions),'Invalid revision manifest');
 const baseById=new Map(),allIds=new Set(),history=new Map(),active=new Map();
 for(const g of base){
  fail(!baseById.has(g.id),'Duplicate base group'); baseById.set(g.id,g);
  if(g.exam_type==='LR'&&g.track==='toeic'){
   for(const id of identities(g)){fail(!allIds.has(id),'Duplicate base identity');allIds.add(id)}
   if(!history.has(g.exam))history.set(g.exam,new Map([[BASE,new Map()]]));
   active.set(g.exam,BASE);
  }
 }
 for(const v of manifest.revisions){
  fail(EXAM.test(v.exam)&&REV.test(v.id)&&active.get(v.exam)===v.parent&&Array.isArray(v.replacements)&&v.replacements.length>0,'Non-contiguous revision');
  const versions=history.get(v.exam);fail(versions&&!versions.has(v.id),'Reused revision identity');
  const previous=versions.get(v.parent),next=new Map(previous),seen=new Set();
  for(const p of v.replacements){
   const anchor=baseById.get(p.baseGroupId),old=previous.get(p.baseGroupId)||anchor,n=p.group;
   fail(anchor?.exam===v.exam&&old?.id===p.replacesId&&!seen.has(p.baseGroupId),'Wrong anchor, stale or repeated replacement');
   seen.add(p.baseGroupId);
   fail(n?.exam===anchor.exam&&n.part===anchor.part&&n.track===anchor.track&&n.exam_type===anchor.exam_type&&n.questions?.length===anchor.questions.length&&n.source?.length===anchor.source.length,'Changed exam structure');
   fail(n.examDuration.listening===45&&n.examDuration.reading===75,'Changed timing');
   for(const id of identities(n)){fail(typeof id==='string'&&id.startsWith('v700-repair-'+v.id+'-'+v.exam.toLowerCase()+'-')&&!allIds.has(id),'Reused or wrong replacement ID');allIds.add(id)}
   for(const q of n.questions)fail(q.part===n.part&&q.options.length===(n.part===2?3:4)&&Number.isInteger(q.correct)&&q.correct>=0&&q.correct<q.options.length,'Invalid question');
   if(n.part<5)for(const s of n.source)fail(s.plannedAudio==='v86-audio/revisions/'+v.id+'/'+s.id+'.mp3','Revision audio missing/wrong path');
   next.set(anchor.id,n);
  }
  versions.set(v.id,next);active.set(v.exam,v.id);
 }
 function current(id){fail(active.has(id),'Unknown exam');return active.get(id)}
 function version(id,revision){const m=history.get(id)?.get(revision);fail(m,'Unknown exam revision');return m}
 function resolve(id,revision=current(id)){const m=version(id,revision);return base.filter(g=>g.exam===id&&g.track==='toeic'&&g.exam_type==='LR').map(g=>m.get(g.id)||g)}
 function allCurrent(){return base.map(g=>g.exam_type==='LR'&&g.track==='toeic'?version(g.exam,current(g.exam)).get(g.id)||g:g)}
 function archivedIdentity(id){for(const [exam,versions] of history)for(const [revision,map] of versions){
  // An unchanged group is valid in all revisions, so archive only if missing from active.
  const old=resolve(exam,revision).find(g=>identities(g).includes(id));if(old&&!resolve(exam,current(exam)).some(g=>identities(g).includes(id)))return {exam,revision,groupId:old.id,part:old.part}
 }return null;}
 return {current,resolve,allCurrent,versions:id=>[...history.get(id).keys()],archivedIdentity};
}
// Keep existing strict/guided key exactly; new revision attempts are stored
// in a separate map rather than overwrite historical exam state.
function slot(legacy,revisions,exam,revision){fail(EXAM.test(exam)&&(revision===BASE||REV.test(revision)),'Invalid attempt slot');return revision===BASE?legacy?.[exam]:revisions?.[revision]?.[exam]}
function write(legacy,revisions,exam,revision,record){
 fail(EXAM.test(exam)&&(revision===BASE||REV.test(revision))&&record?.id===exam,'Invalid record');
 if(revision===BASE)return {legacy:{...legacy,[exam]:record},revisions};
 fail(record.bankRevision===revision,'Attempt revision must be explicit');
 return {legacy,revisions:{...revisions,[revision]:{...revisions?.[revision],[exam]:record}}};
}
root.ECRevisionBank={build,slot,write,BASE};})(typeof globalThis!=='undefined'?globalThis:this);
