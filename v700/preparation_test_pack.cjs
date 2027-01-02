const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync('preparation.js','utf8').split("const DB=")[0];let c=vm.createContext({TextDecoder,Uint32Array,Uint8Array,DataView,Map,Set,Blob,console});
vm.runInContext(code+'\nthis.loadPack=loadPack;this.openZip=openZip;',c);
(async()=>{
 for(const f of process.argv.slice(2).length?process.argv.slice(2):['fixture1.zip','fixture2.zip','fixture2-revised.zip']){
  let bytes=fs.readFileSync(f),blob=new Blob([bytes]); let {m,z}=await c.loadPack(blob);assert(m.pages.length===m.pageCount);
  for(const p of m.pages){let im=await z.read(p.image);assert(im[0]===255&&im[1]===216);await z.read(p.ocr)}
  for(const t of m.tracks)assert((await z.read(t.path)).length>100);
  console.log('PASS',f,m.pageCount,m.tracks.length,m.keyPages.length);
 }
 let f=fs.readFileSync('fixture1.zip'),corrupt=Buffer.from(f);corrupt[100]^=255;
 let {z}=await c.loadPack(new Blob([corrupt]));await assert.rejects(z.read('pages/001.jpg'),/CRC/);await assert.rejects(c.loadPack(new Blob([f.subarray(0,-10)])));
 console.log('PASS CRC corruption/truncation rejected');
})().catch(e=>{console.error(e);process.exit(1)})
