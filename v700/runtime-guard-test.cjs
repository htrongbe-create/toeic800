const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const s=fs.readFileSync(process.argv[2],'utf8'),fn=s.match(/FUNCTION='''([\s\S]+?)'''/)[1];
const original=JSON.parse(process.argv[3]),row=JSON.parse(process.argv[4]);
const ctx={window:{EC700OptionReasons:{[original.id]:row}},submitted:true,mode:'questions',q:original,x:{part:2},E:s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))};vm.createContext(ctx);vm.runInContext(fn,ctx);
const render=()=>vm.runInContext('individualOptionReasons(x,q)',ctx);
assert.match(render(),/v700-option-reasons/);
for(const change of [
 q=>q.id+='-different',q=>q.en+='!',q=>q.vi+='!',q=>q.why+='!',q=>q.correct=(q.correct+1)%3,q=>q.options.reverse(),q=>q.options[0].en+='!',q=>q.options[0].vi+='!'
]){ctx.q=structuredClone(original);change(ctx.q);assert.equal(render(),null)}
ctx.q=original;ctx.submitted=false;assert.equal(render(),null);ctx.submitted=true;ctx.mode='dictation';assert.equal(render(),null);ctx.mode='questions';ctx.x={part:3};assert.equal(render(),null);ctx.x={part:2};
ctx.window.EC700OptionReasons=null;assert.equal(render(),null);ctx.window.EC700OptionReasons={[original.id]:{...row,reasons:['one']}};assert.equal(render(),null);
ctx.window.EC700OptionReasons={[original.id]:{...row,reasons:['<img src=x onerror=alert(1)>',...row.reasons.slice(1)]}};assert.ok(render().includes('&lt;img'));assert.ok(!render().includes('<img'));
console.log('PASS exact runtime match, fail-closed each question/option field, modes, malformed overlay, HTML escape');
