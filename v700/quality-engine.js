/* Exact-match review-only enrichments. Does not mutate canonical bank or progress. */
(()=>{'use strict';
function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
function own(o,k){return !!o&&Object.prototype.hasOwnProperty.call(o,k)}
function view(q){
 if(!q||!Array.isArray(q.options)||!Number.isInteger(q.correct))return q;
 const opts=q.options.map(o=>[o.en,o.vi]),base=[q.en,q.vi,q.correct,opts];
 const data=window.EC700QualityRows,old=window.EC700OptionReasons;let row=own(data,q.id)?data[q.id]:null;
 const valid=r=>r&&Array.isArray(r.reasons)&&r.reasons.length===q.options.length&&r.reasons.every(x=>typeof x==='string'&&x.trim());
 if(valid(row)&&same(row.match,base)&&typeof row.why==='string'){
  const evidence=typeof row.evidence==='string'&&row.evidence.trim()&&typeof row.evidenceVi==='string'&&row.evidenceVi.trim()?{evidence:row.evidence,evidenceVi:row.evidenceVi,quotes:[]}:{};
  return {...q,...evidence,why:row.why,options:q.options.map((o,i)=>({...o,why:row.reasons[i]}))};
 }
 row=own(old,q.id)?old[q.id]:null;
 if(q.options.length===3&&valid(row)&&same(row.match,[q.en,q.vi,q.correct,q.why,opts]))return {...q,options:q.options.map((o,i)=>({...o,why:row.reasons[i]}))};
 return q;
}
window.EC700Quality={view};
})();
