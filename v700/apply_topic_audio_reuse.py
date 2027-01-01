"""Pronunciation-only overlay for the exact prior Stage56 assembled output."""
import argparse, hashlib, json
from pathlib import Path
from install_vocab_topics import install, load_dict, load_audio_reuse
TOPIC='v700/vocab-topics-data.json'
BEFORE='7d1e3b9352469fb670e04b8044636f5e4595bd65fd14d999e3e793cfab0dad81'
AFTER='e1f4d10341af6217f7de5e39aabbd314799b97759c41ce9702bca448dbaf329d'
DICT='0c8312a9c59e3d53b4453f0ec6cd020fa2b6654190cfaa0205ae0720f0f22774'
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(p):return {str(x.relative_to(p)):(sha(x),x.stat().st_size) for x in p.rglob('*') if x.is_file()}
def apply(site):
    site=Path(site);before=snapshot(site);assert before[TOPIC][0]==BEFORE and before['v700/vocab-search-index.json'][0]==DICT
    old=json.loads((site/TOPIC).read_bytes());_,entries=load_dict(site);mapping=load_audio_reuse(site,entries)
    new=install(site);after=snapshot(site);assert before.keys()==after.keys()
    assert {p for p in before if before[p]!=after[p]}=={TOPIC,'v700/vocab-topics.js','v700/vocab-topics.html'}
    assert after[TOPIC][0]==AFTER and after[TOPIC][1]-before[TOPIC][1]==323
    assert after['v700/vocab-topics.js'][0]=='cb1640da5b0c77e73e621063820f2745fdcf66a12f167127d995a36c1128cda8'
    assert after['v700/vocab-topics.html'][0]=='c7126d837572fd503e564b78fbc31a27e7293a2e8b6ded3d8c0917aee0d755e7'
    assert sum(x[1] for x in after.values())-sum(x[1] for x in before.values())==329
    assert after['v700/app.js']==before['v700/app.js'] and after['v700/index.html']==before['v700/index.html']
    assert all(old[k]==new[k] for k in old if k not in ('rows','stats'))
    assert old['stats']['audio']==345 and new['stats']['audio']==356
    assert {k:v for k,v in old['stats'].items() if k!='audio'}=={k:v for k,v in new['stats'].items() if k!='audio'}
    assert len(old['rows'])==len(new['rows'])==3420
    observed=set()
    for a,b in zip(old['rows'],new['rows']):
        k=a['key'];assert b['key']==k
        if k in mapping:
            assert a['audioUS']=='' and b['audioUS']==mapping[k]['proposedAudioUS']
            assert {f:v for f,v in a.items() if f!='audioUS'}=={f:v for f,v in b.items() if f!='audioUS'}
            observed.add(k)
        else:assert a==b,k
    assert observed==set(mapping)
    assert sum(x[1] for x in after.values())<980_000_000
    print('PASS exact Stage56 pronunciation-only overlay: all 3420 old records, same 14642/17320 dictionary, old refs/media/stores unchanged; 11 existing US MP3 links, 0 new media bytes, topic index +323 bytes, two explicit cache pins, total +329 bytes')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);apply(p.parse_args().site)
