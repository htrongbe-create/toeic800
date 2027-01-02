from pathlib import Path
import json,sys,hashlib,collections,re
from build_vocab_search import build,clean_term,norm,normpos
from install_vocab_search import outputs,EXTRA,MODIFIED
site=Path(sys.argv[1]);baseline=Path(sys.argv[2]) if len(sys.argv)>2 else None
d=build(site);expected=outputs(d);assert set(expected)==EXTRA
for k,v in expected.items():assert (site/k).read_bytes()==v,k
summary=json.loads(expected['v700/vocab-search-index.json']);allrows={}
for bucket,sha in summary['details'].items():
 p=f'v700/vocab-search-details-{bucket}.json';raw=(site/p).read_bytes();assert hashlib.sha256(raw).hexdigest()==sha
 shard=json.loads(raw);assert shard['bucket']==bucket
 for e in shard['entries']:
  assert e['key'] not in allrows;allrows[e['key']]=e
assert len(allrows)==summary['stats']['headwords']==len(summary['entries'])
assert sum(len(e['senses']) for e in allrows.values())==summary['stats']['senses']
for e in summary['entries']:
 full=allrows[e['key']]
 assert e['terms']==full['terms'] and [(s['vi'],s['pos']) for s in e['senses']]==[(s['vi'],s['pos']) for s in full['senses']]
 assert all(s['vi'] and s['refs'] for s in full['senses'])
 assert len({(normpos(s['pos']),norm(s['vi'])) for s in full['senses']})==len(full['senses'])
# Verify every authored released LR vocabulary item survives exact meaning/POS.
bank=json.loads((site/'v86/v86-toeic.json').read_text());counts=collections.Counter()
for g in bank['lessons']:
 if g.get('exam_type')!='LR':continue
 for r in g.get('vocab',[])+[r for q in g.get('questions',[]) for r in q.get('vocab',[])]:
  if not r.get('en') or not r.get('vi'):continue
  k=norm(clean_term(r['en']));e=allrows[k]
  assert any(norm(s['vi'])==norm(r['vi']) and (not r.get('pos') or normpos(s['pos'])==normpos(r['pos'])) for s in e['senses']),(g['exam'],r)
  counts[g['exam']]+=1
assert all(summary['stats']['examCounts'][e]>=v for e,v in counts.items())
assert summary['stats']['courseDays']==120 and all(summary['stats']['examMatchedHeadwords'].values())
assert all(summary['stats']['skillMatchedHeadwords'].values())
for key,vi in [('produce','rau quả'),('produce','sản xuất'),('swing','xích đu'),('carton','hộp bìa'),('issue a refund','hoàn tiền'),('set aside','dành riêng')]:
 assert any(vi in s['vi'] for s in allrows[key]['senses']),(key,vi)
# Rebuild the exact UI patches on final generated outputs: idempotent and
# deterministic after the visual, revision and option-reason installers.
from install_vocab_search import patch_dictionary,patch_assist,patch_html,patch_hub
js=hashlib.sha256(expected['v700/vocab-search.js']).hexdigest()[:12]
dic=patch_dictionary((site/'v240/dictionary.js').read_text(),js).encode();assert dic==(site/'v240/dictionary.js').read_bytes()
dh=hashlib.sha256(dic).hexdigest()[:12]
assist=patch_assist((site/'v260/assist.js').read_text(),js,dh).encode();assert assist==(site/'v260/assist.js').read_bytes()
ah=hashlib.sha256(assist).hexdigest()[:12]
assert patch_hub((site/'v700/app.js').read_text()).encode()==(site/'v700/app.js').read_bytes()
for rel in sorted(MODIFIED-{'v240/dictionary.js','v260/assist.js','v700/app.js'}):
 actual=(site/rel).read_text()
 regenerated=patch_html(rel,actual,ah,dh)
 # Subsequent overlays replace only these legacy cache pins with exact content digests.
 # Require the exact new pin, then normalize regenerated HTML for the original
 # byte-for-byte dictionary-assist/hub checks; all other bytes must still match.
 if rel=='v700/index.html' and (site/'v700/timed-practice.html').is_file():
  digest=hashlib.sha256((site/'v700/app.js').read_bytes()).hexdigest()[:12]
  pin='app.js?v=timed-'+digest+'"'
  assert actual.count(pin)==1,rel
  regenerated,n=re.subn(r'app\.js\?v=wordforms-1"',pin,regenerated);assert n==1,rel
 if rel=='v700/vocab-study.html' and (site/'v700/vocab-drills.js').is_file():
  digest=hashlib.sha256((site/'v700/vocab-study.js').read_bytes()).hexdigest()[:12]
  pin='vocab-study.js?v='+digest+'"'
  assert actual.count(pin)==1,rel
  regenerated,n=re.subn(r'vocab-study\.js\?v=wordforms-sense-2"',pin,regenerated);assert n==1,rel
 assert regenerated.encode()==(site/rel).read_bytes(),rel
print('PASS deterministic vocabulary UI/cache anchors after existing release installers')
print('PASS generated search/shard byte reproducibility, no duplicate sense keys, exact references & translations across all existing direct LR glossary rows, distinct produce noun/verb, swing and carton, course 120 days, skill associations')
# Optional whole-fixture delta proof when baseline is the same release without dictionary.
if baseline is not None:
 def files(root):return {str(p.relative_to(root)):p for p in root.rglob('*') if p.is_file()}
 a,b=files(baseline),files(site);extra=set(b)-set(a);missing=set(a)-set(b)
 assert extra==EXTRA and not missing,(extra-EXTRA,EXTRA-extra,missing)
 changed=[]
 for rel in set(a)&set(b):
  if a[rel].stat().st_size!=b[rel].stat().st_size or hashlib.sha256(a[rel].read_bytes()).digest()!=hashlib.sha256(b[rel].read_bytes()).digest():changed.append(rel)
 assert set(changed)==MODIFIED,(changed,MODIFIED-set(changed))
 print('PASS no changed source/media/answer/progress/strict files; exact modified',sorted(changed),'new files',len(extra))
print('Counts:',json.dumps({k:v for k,v in summary['stats'].items() if k not in ('sourceFiles','excludedInvalidRows')},ensure_ascii=False))
