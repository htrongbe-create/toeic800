/* Fast exact-assembled-site gate. Real Chromium gates still execute afterward. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const bank=JSON.parse(read('v86/v86-toeic.json')).lessons;
const ctx=vm.createContext({window:{}});for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(read(f),ctx);
const m=ctx.window.EC700Revisions,v=ctx.ECRevisionBank.build(bank,m),report=JSON.parse(read('v700/quality-report.json')),rows=ctx.window.EC700QualityRows;
const active=v.allCurrent().filter(g=>g.exam_type==='LR'),qids=new Set(active.flatMap(g=>g.questions.map(q=>q.id)));
assert.equal(qids.size,10000,'active LR question count');assert.equal(report.questionCount,10000);assert.equal(report.optionReasonsCount,10000);
const declared={readingQualityRevisions:'activeReadingRevisions',part7QualityRevisions:'activePart7Revisions',part6QualityRevisions:'activePart6Revisions',readingClarityRevisions:'activeReadingClarityRevisions',readingDeepRevisions:'activeReadingDeepRevisions',readingDeepBatchRevisions:'activeReadingDeepBatchRevisions',readingP7DeepRevisions:'activeReadingP7DeepRevisions',readingFollowupRevisions:'activeReadingFollowupRevisions',readingP7CompletionRevisions:'activeReadingP7CompletionRevisions',readingGrammarCompletionRevisions:'activeReadingGrammarCompletionRevisions'};
for(const [k,field] of Object.entries(declared))if(m[k])assert.equal(report[field],k==='readingQualityRevisions'?m[k].newGroups:m[k].questions,'report metadata count '+k);
const live=Object.keys(rows).filter(k=>qids.has(k)),arch=Object.keys(rows).filter(k=>!qids.has(k));
assert.equal(live.length,report.newlyReviewedCount,'active sidecars observed');assert.equal(arch.length,report.historicalReviewedCount,'archived sidecars observed');
const expectedArchives=new Set(Object.values(m).filter(x=>x&&typeof x==='object'&&Array.isArray(x.preservedArchivedQualityRows)).flatMap(x=>x.preservedArchivedQualityRows));
assert.deepEqual([...expectedArchives].sort(),arch.sort(),'all explicitly archived sidecar IDs exactly retained');
const currentGroups=new Set(active.map(g=>g.id));
for(const r of m.revisions){
 const old=v.resolve(r.exam,r.parent),next=v.resolve(r.exam,r.id);
 assert.equal(ctx.ECExam86.parseExam(old,r.exam).total,200,'prior exam '+r.exam+':'+r.parent);assert.equal(ctx.ECExam86.parseExam(next,r.exam).total,200,'new exam '+r.exam+':'+r.id);
 for(const p of r.replacements){
    const a=old.find(g=>g.id===p.replacesId),b=next.find(g=>g.id===p.group.id);assert.ok(a&&b,'exact source revision '+r.exam+':'+r.id+' '+p.baseGroupId);
    assert.deepEqual(Array.from(a.questions,q=>q.correct),Array.from(b.questions,q=>q.correct),'answer keys '+p.baseGroupId);
 }
}
const ex='LR25',latest=v.current(ex);assert.notEqual(latest,'base','expected revised LR25; observed '+latest);
for(const revision of [...new Set(['r1',latest])]){
 const groups=v.resolve(ex,revision),exam=ctx.ECExam86.parseExam(groups,ex);
 const rev=m.revisions.find(r=>r.exam===ex&&r.id===revision);assert.ok(rev,'missing LR25 fixture '+revision);
 const q=rev.replacements[0].group.questions[0],answers=Object.fromEntries(exam.groups.flatMap(g=>g.questions.map(q=>[q.id,q.correct])));
 assert.ok(Object.hasOwn(answers,q.id),'fixture IDs must come from exact LR25 '+revision+' observed current '+latest);
 answers[q.id]=(q.correct+1)%q.options.length;const result=ctx.ECExam86.grade(exam,answers);assert.equal(result.correct,199,'fixture score '+revision);
}
console.log('PASS fast release fixture preflight: 10,000 active, '+live.length+' reviewed, '+arch.length+' archived, LR25 r1 and latest '+latest+' independently grade 199/200; all browser gates retained');
