const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('node:crypto'),zlib=require('node:zlib');
const site=path.resolve(process.argv[2]||'site'),dir=path.join(site,'v700/single-words');
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
const core=JSON.parse(fs.readFileSync(path.join(site,'v700/vocab-search-index.json')));
const file=path.join(site,'v700/vocab-search.js');
const source=fs.readFileSync(file,'utf8').replace('window.EC700VocabSearch={open,load,quick,dismissQuick};','window.EC700VocabSearch={open,load,quick,dismissQuick,basicExact,basicPrefix,exactSingleFirst,search,posKinds,prefixSuggestions};');
const all=new Set();let senses=0;
for(const [letter,m] of Object.entries(manifest.shards)){
 const b=fs.readFileSync(path.join(dir,m.file));
 assert.equal(b.length,m.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),m.sha256);
 const raw=zlib.gunzipSync(b);assert.equal(raw.length,m.rawBytes);
 const data=JSON.parse(raw);assert.equal(Object.keys(data).length,m.words);
 for(const [k,v] of Object.entries(data)){assert.equal(k[0],letter);assert.ok(/^[a-z]+(?:[-'][a-z]+)*$/.test(k));assert.ok(!all.has(k));all.add(k);for(const g of v[1])senses+=g[1].length}
}
assert.equal(all.size,manifest.count);assert.ok(senses>=170000);
const old=new Set(core.entries.map(e=>e.key));assert.equal(old.size,core.entries.length);assert.equal(old.size,core.stats.headwords);assert.ok(old.size>=14586);assert.equal(core.entries.reduce((n,e)=>n+e.senses.length,0),core.stats.senses);
assert.ok([...all].filter(k=>!old.has(k)).length>100000);
function context(native){
 const requests=[],ctx={URL,TextDecoder,Uint8Array,ArrayBuffer,Response,Blob,crypto:crypto.webcrypto,location:{origin:'https://example.test'},DecompressionStream:native?DecompressionStream:undefined,fetch:async u=>{const url=new URL(u);assert.equal(url.origin,'https://example.test');requests.push(url.pathname);return new Response(fs.readFileSync(path.join(site,url.pathname)))},document:{currentScript:{src:'https://example.test/v700/vocab-search.js'},createElement:()=>({}),head:{append:s=>{requests.push('/v700/single-words/pako-inflate.min.js');vm.runInContext(fs.readFileSync(path.join(dir,'pako-inflate.min.js'),'utf8'),ctx);s.onload()}}}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(source,ctx);
 return {v:ctx.EC700VocabSearch,requests};
}
(async()=>{
 for(const native of [true,false]){
  const {v,requests}=context(native);await v.load();
  assert.equal(requests.length,1,'core load only');
  for(const [word,pos,re] of [['hi','intj',/chào/i],['hello','intj',/chào/i],['apple','n',/táo/i],['happy','adj',/vui|hạnh phúc/i],['children','n',/đứa|trẻ/i],['evening','n',/chiều|tối/i],['went','v',/dạng|đi/i],['counter','n',/quầy/i]]){
   const entry=await v.basicExact(word);assert.ok(entry,word);
   assert.ok(entry.senses.some(s=>s.pos===pos&&re.test(s.vi)),word+': '+JSON.stringify(entry.senses.slice(0,5)));
  }
  const h=await v.prefixSuggestions('h','all','all');
  assert.deepEqual(Array.from(h, x=>x.key).slice(0,5),['hi','hello','have','help','happy']);
  const he=await v.prefixSuggestions('he','all','all');assert.ok(he.some(x=>x.key==='hello')&&he.some(x=>x.key==='help'));
  const a=await v.prefixSuggestions('h','all','adj');assert.ok(a.some(x=>x.key==='happy')&&!a.some(x=>x.key==='hi'));
  const t=await v.prefixSuggestions('ap','all','all');assert.ok(t.some(x=>x.key==='apple'));console.log('PASS prefix ranking',Array.from(h,x=>x.key).join(', '));
  const hi=await v.exactSingleFirst(v.search('hi','all'),'hi','all','all');
  assert.equal(hi[0].e.key,'hi');assert.equal(hi[0].rank,0);
  const adj=await v.basicPrefix('hi','adj');assert.ok(!adj.some(r=>r.e.key==='hi'));
  const prefix=await v.basicPrefix('hello','all');assert.equal(prefix[0].e.key,'hello');
  assert.ok(requests.filter(x=>/\.bin$/.test(x)).length<=9);
  assert.equal(requests.includes('/v700/single-words/pako-inflate.min.js'),!native);
  console.log('PASS',native?'native gzip':'local pako fallback','exact greetings, noun/verb/adjective, base forms, POS filtering, lazy cache');
 }
 console.log('PASS',all.size,'distinct single words;',senses,'sense texts; core preserved',old.size);
})().catch(e=>{console.error(e);process.exitCode=1});
