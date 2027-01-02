"""Add exact bilingual passage quotes to 132 existing original sidecars, without touching any reason or key."""
from pathlib import Path
import json,hashlib
MANIFEST_SHA='c572a03b99902214bf09ae2a7bcdb6d97d4ec3273a8996ec38d1663ce570850e'
SRC=Path(__file__).resolve().parent
def hash_bytes(b):return hashlib.sha256(b).hexdigest()
def canonical(o):return hash_bytes(json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode())
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def apply(site,root,generated,active,orig,fingerprint):
 site=Path(site);root=Path(root);folder=root/'quality-p6-anchors';manifest=folder/'manifest.json'
 assert hash_bytes(manifest.read_bytes())==MANIFEST_SHA
 m=json.loads(manifest.read_bytes());base=m['baselineHashes']
 assert m['counts']=={'P6Active':800,'previousExact':668,'newOriginal':132,'inlineMissing':0,'simulatedExact':800},m['counts']
 for f,d in base.items():
  if f=='v700/quality-reviewed.js':assert hash_bytes(('window.EC700QualityRows='+compact(generated)+';\n').encode())==d
  else:assert hash_bytes((site/f).read_bytes())==d,f
 seen=set()
 for f in m['files']:
  p=folder/f['file'];assert hash_bytes(p.read_bytes())==f['sha256']
  d=json.loads(p.read_bytes());assert d['schema']=='toeic-p6-evidence-addendum-v1' and d['baselineHashes']==base and f['count']==len(d['rows'])
  for k,x in d['rows'].items():
   assert k not in seen and k in orig and k in generated;seen.add(k);g,q=orig[k];r=generated[k]
   assert g['id']==x['groupId'] and g['id'] in active and g['part']==6 and g['exam']==d['exam']
   assert q['correct']==x['correct']==r['match'][2] and fingerprint(g,q)==x['sha'] and canonical(r)==x['previousRuntimeSidecarSha256']
   assert not r.get('evidence') and not r.get('evidenceVi') and not q.get('evidence') and not q.get('evidenceVi')
   for lang,key in [('en','evidence'),('vi','evidenceVi')]:
    frags=[s.strip() for s in x[key].split('…') if s.strip()]
    assert frags and all(any(t in s[lang] for s in g['source']) for t in frags),k
    r[key]=x[key];q[key]=x[key]
 assert len(seen)==132
 for g in active.values():
  if g['part']!=6:continue
  for q in g['questions']:
   assert q.get('evidence') and q.get('evidenceVi') and all(any(t.strip() in s['en'] for s in g['source']) for t in q['evidence'].split('…') if t.strip()),q['id']
 print('PASS 132 exact bilingual source anchors, every original reason/key and source preserved; all 800 Part 6 covered')
 return len(seen)
