/* Read-only quality audit of the verified active TOEIC bank. No content or score changes. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),{execFile}=require('node:child_process'),{promisify}=require('node:util');
const exec=promisify(execFile),root=path.resolve(process.argv[2]),norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[\s\u00a0]+/g,' ').trim();
const spoken=s=>norm(s).replace(/^\s*(?:[a-z][0-9]?:\s*)+/,'').replace(/^[abc][.)]\s+/,'').replace(/[^a-z0-9' ]/g,'').replace(/\s+/g,' ').trim();
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const words=s=>norm(s).match(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu)?.length||0;
const lengths=s=>[Array.from(norm(s)).length,words(s)];
const metric=()=>({n:0,uniqueLongest:0,tiedLongest:0,longestGuessExpected:0,uniqueShortest:0});
function add(m,vals,key){const mx=Math.max(...vals),mn=Math.min(...vals),gt=vals.filter(x=>x===mx).length,lt=vals.filter(x=>x===mn).length;m.n++;if(vals[key]===mx){if(gt===1)m.uniqueLongest++;else m.tiedLongest++;m.longestGuessExpected+=1/gt}if(vals[key]===mn&&lt===1)m.uniqueShortest++}
function pretty(m){return {...m,longestGuessExpected:Number(m.longestGuessExpected.toFixed(2)),longestGuessPct:Number((m.longestGuessExpected/Math.max(1,m.n)*100).toFixed(2))}}
const addKey=(m,k,id)=>{const a=m.get(k)||[];a.push(id);m.set(k,a)};
const collisions=m=>[...m.values()].filter(v=>v.length>1);
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons;
 const ctx={window:{}};vm.createContext(ctx);for(const f of ['revision-data.js','revision-core.js'])vm.runInContext(await fs.readFile(path.join(root,'v700',f),'utf8'),ctx);
 const view=ctx.ECRevisionBank.build(bank,ctx.window.EC700Revisions);
 const groups=view.allCurrent().filter(g=>g.exam_type==='LR'),byPart={},p2rows=[],byExam={},qFinger=new Map(),groupFinger=new Map(),p2Prompts=new Map(),ids=new Set();
 const identicalOptions=[],missing=[],answerRuns=[];
 for(const g of groups){
  const part=Number(g.part),x=byPart[part]??={chars:metric(),words:metric(),keys:{},questions:0},e=byExam[g.exam]??={n:0,p2Chars:metric(),p2Words:metric(),p2Audio:metric(),p2Count:0};
  const context=(g.source||[]).map(s=>norm(s.en));const stimulus=part===1?[]:part===5?[]:context;
  const qset=g.questions.map(q=>[norm(q.en),q.options.map(o=>norm(o.en)).sort()]);
  addKey(groupFinger,hash([part,stimulus,qset]),g.exam+'/'+g.id);
  for(const q of g.questions){assert.ok(!ids.has(q.id));ids.add(q.id);const opts=q.options.map(o=>String(o.en??''));assert.ok(Number.isInteger(q.correct)&&q.correct>=0&&q.correct<opts.length);
   x.questions++;e.n++;x.keys[q.correct]=(x.keys[q.correct]||0)+1;
   const cs=opts.map(s=>lengths(s)[0]),ws=opts.map(s=>lengths(s)[1]);add(x.chars,cs,q.correct);add(x.words,ws,q.correct);
   addKey(qFinger,hash([part,stimulus,norm(q.en),opts.map(norm).sort()]),g.exam+'/'+q.id);
   if(new Set(opts.map(norm)).size!==opts.length)identicalOptions.push({exam:g.exam,part,id:q.id});
   if(opts.some(s=>!norm(s)))missing.push(q.id);
   if(part===2){
     add(e.p2Chars,cs,q.correct);add(e.p2Words,ws,q.correct);e.p2Count++;
     addKey(p2Prompts,hash(spoken(g.source[0]?.en||q.en)),g.exam+'/'+q.id);
     // Existing runner plays prompt followed by three source responses. Confirm text alignment before using duration.
     const src=g.source.slice(1);const alignment=src.length===opts.length&&src.every((s,i)=>spoken(s.en)===spoken(opts[i]));
     const files=alignment?src.map(s=>s.plannedAudio||s.audio):[];
     p2rows.push({exam:g.exam,group:g.id,id:q.id,key:q.correct,chars:cs,words:ws,files,alignment});
   }
  }
 }
 assert.equal(ids.size,10000);assert.equal(Object.keys(byExam).length,50);assert.ok(Object.values(byExam).every(x=>x.n===200&&x.p2Count===25));assert.equal(p2rows.length,1250);
 const cache=new Map();
 async function duration(ref){
  if(typeof ref!=='string'||!/^[-A-Za-z0-9_./]+\.mp3$/i.test(ref))throw Error('invalid audio ref');
  // Match production resolver: some original LR07–24 clips are sibling v89/v90/etc paths. Always remain inside verified site.
  const p=path.resolve(root,'v86',ref);assert.ok(p.startsWith(root+path.sep));
  if(!cache.has(p))cache.set(p,(async()=>{const s=await fs.stat(p);assert.ok(s.size>0);const {stdout}=await exec('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',p],{timeout:15000});const v=Number(stdout.trim());assert.ok(Number.isFinite(v)&&v>0,p);return v})());
  return cache.get(p);
 }
 const audio=metric(),unaligned=[],audioErrors=[],correlated=[],longestGap=[],audioOnly=[];let next=0;
 await Promise.all(Array.from({length:8},async()=>{while(next<p2rows.length){const row=p2rows[next++];if(!row.alignment){unaligned.push(row.id);continue}try{const ds=await Promise.all(row.files.map(duration));const vals=ds.map(s=>Math.round(s*1000));add(audio,vals,row.key);add(byExam[row.exam].p2Audio,vals,row.key);const maxOther=Math.max(...vals.filter((_,i)=>i!==row.key)),gap=vals[row.key]-maxOther;if(gap>0)longestGap.push({exam:row.exam,id:row.id,gapMs:gap,chars:row.chars,words:row.words,optionMs:vals});if(gap>0&&row.chars[row.key]>Math.max(...row.chars.filter((_,i)=>i!==row.key)))correlated.push(row.id);else if(gap>0)audioOnly.push({exam:row.exam,id:row.id,gapMs:gap,chars:row.chars,words:row.words,optionMs:vals,key:row.key})}catch(e){audioErrors.push({id:row.id,error:e.message.slice(0,220)})}}}));
 const dupQuestions=collisions(qFinger),dupGroups=collisions(groupFinger),dupP2Prompt=collisions(p2Prompts);
 const sizeByExt={},sizeByDir={};let bytes=0,files=0;for(const entry of await fs.readdir(root,{recursive:true,withFileTypes:true})){if(!entry.isFile())continue;const p=path.join(entry.parentPath||entry.path,entry.name),st=await fs.stat(p),e=path.extname(p)||'(none)',top=path.relative(root,p).split(path.sep)[0];bytes+=st.size;files++;sizeByExt[e]=(sizeByExt[e]||0)+st.size;sizeByDir[top]=(sizeByDir[top]||0)+st.size}
 const report={bank:'Stage61 active revision view',examCount:Object.keys(byExam).length,total:ids.size,groupCount:groups.length,partMetrics:Object.fromEntries(Object.entries(byPart).map(([p,x])=>[p,{questions:x.questions,keys:x.keys,chars:pretty(x.chars),words:pretty(x.words)}])),duplicates:{contextualQuestionSets:dupQuestions.length,groupSets:dupGroups.length,p2PromptSets:dupP2Prompt.length,examples:{questions:dupQuestions.slice(0,6),groups:dupGroups.slice(0,6),p2Prompts:dupP2Prompt.slice(0,8)}},identicalOptions,missingOptions:missing,audio:{...pretty(audio),uniqueFilesProbed:cache.size,unaligned:unaligned.length,unalignedIds:unaligned.slice(0,12),errors:audioErrors.slice(0,12),errorCount:audioErrors.length,correctUniqueLongestBothCharAndAudio:correlated.length,highestGapCandidates:longestGap.sort((a,b)=>b.gapMs-a.gapMs).slice(0,12),audioOnlyCount:audioOnly.length,audioOnlyTop:audioOnly.sort((a,b)=>b.gapMs-a.gapMs).slice(0,12)},storage:{bytes,files,topExt:Object.entries(sizeByExt).sort((a,b)=>b[1]-a[1]).slice(0,10),topDir:Object.entries(sizeByDir).sort((a,b)=>b[1]-a[1]).slice(0,15)},examP2:Object.fromEntries(Object.entries(byExam).map(([id,e])=>[id,{chars:pretty(e.p2Chars),words:pretty(e.p2Words),audio:pretty(e.p2Audio)}]))};
 console.log('AUDIT_SUMMARY '+JSON.stringify({...report,examP2:undefined}));console.log('AUDIT_P2_EXAMS '+JSON.stringify(report.examP2));await fs.writeFile('toeic-realism-audit.json',JSON.stringify(report,null,2));
 assert.equal(audio.n,1250,'all original P2 clip rows must be probed');assert.equal(unaligned.length+audioErrors.length,0,'no unmatched or errored audio');
 console.log('AUDIT COMPLETE: active bank read only; exact duplicate indicators and length-guess heuristic, not an official exam-validity score. No data changed.');
})().catch(e=>{console.error(e);process.exit(1)});