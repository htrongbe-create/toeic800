"""Portable reason-overlay negative and source coverage tests."""
from pathlib import Path
import copy,json,tempfile,shutil,subprocess,sys
import install_option_reasons as ir
from stage_option_reasons import stage
root=Path(__file__).resolve().parent
site=Path(sys.argv[1]);rr=root/'option-reasons'
rows,last=ir.load_reasons(rr);raw,end=ir.compile_map(site,root,rr);assert end==last and len(rows)==(end-24)*25
assert len({reason for row in rows.values() for reason in row['reasons']})==len(rows)*3
print('PASS full authored coverage and assembled question hash equality',len(rows))
k='v700-lr25-p2-01-q1';q=ir.select_questions(ir.read(root/'ec50/LR25.json'),'LR25')[k]
def reject(name,fn):
 try:fn()
 except ValueError:print('PASS reject',name)
 else:raise AssertionError('Expected refusal '+name)
for label,mutate in [
 ('English stem',lambda x:x.update(en=x['en']+'!')),('Vietnamese stem',lambda x:x.update(vi=x['vi']+'!')),('answer index',lambda x:x.update(correct=(x['correct']+1)%3)),('original explanation',lambda x:x.update(why=x['why']+'!')),('English option',lambda x:x['options'][0].update(en=x['options'][0]['en']+'!')),('Vietnamese option',lambda x:x['options'][0].update(vi=x['options'][0]['vi']+'!')),('ordered options',lambda x:x['options'].reverse()),('option metadata',lambda x:x['options'][0].update(why='extra'))]:
 altered=copy.deepcopy(q);mutate(altered);reject(label,lambda:ir.verify_question(k,altered,rows[k]))
with tempfile.TemporaryDirectory() as tmp:
 t=Path(tmp)/'reasons';shutil.copytree(rr,t)
 first=ir.read(t/'manifest.json')['maps'][0];f=t/first['file'];orig=f.read_bytes();f.write_bytes(orig+b' ');reject('changed source bytes',lambda:ir.load_reasons(t));f.write_bytes(orig)
 missing=ir.parse(orig);del missing['entries'][k];f.write_text(json.dumps(missing,ensure_ascii=False));m=ir.read(t/'manifest.json');m['maps'][0]['sha256']=ir.digest(f.read_bytes());(t/'manifest.json').write_text(json.dumps(m));reject('partial reason block even with matching hash',lambda:ir.load_reasons(t))
 f.write_bytes(orig);shutil.copyfile(rr/'manifest.json',t/'manifest.json')
 # Verify a contiguous appended source block preserves every prior row.
 if end>=36:
  mm=ir.read(t/'manifest.json');mm['maps']=mm['maps'][:1];(t/'manifest.json').write_text(json.dumps(mm))
  prior,cut=ir.load_reasons(t);assert cut==35
  auth=Path(tmp)/'author.json';auth.write_text(json.dumps({'schema':'ec700-option-reasons-v1','hashCanonicalization':ir.CANON,'entries':rows},ensure_ascii=False))
  one=t/'part2-lr36-36.json'
  if one.exists():one.unlink()
  stage(t,auth,36);after,new=ir.load_reasons(t);assert new==36 and all(after[k]==v for k,v in prior.items())
  reject('append overwrites immutable block',lambda:stage(t,auth,36))
  if end>=37:
   j=ir.read(auth);del j['entries']['v700-lr37-p2-25-q1'];auth.write_text(json.dumps(j,ensure_ascii=False));reject('partial authored exam',lambda:stage(t,auth,37))
subprocess.run(['node',str(root/'runtime-guard-test.cjs'),str(root/'install_option_reasons.py'),json.dumps(q,ensure_ascii=False),json.dumps(ir.verify_question(k,q,rows[k]),ensure_ascii=False)],check=True)
