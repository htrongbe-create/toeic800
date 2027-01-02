"""Install the compact vocabulary card and typing UI onto the exact verified release.
No vocabulary data, audio, answer keys, registry, or progress is regenerated.
"""
import argparse, hashlib, json, os, re
from pathlib import Path
from install_vocab_search import patch_assist, patch_dictionary, patch_html, atomic
SRC=Path(__file__).resolve().parent
PAYLOADS={'v700/vocab-search.js','v700/vocab-search.css','v700/vocab-topics.js','v700/vocab-topics.css','v700/vocab-topics.html','v260/assist.js','v240/dictionary.js','v700/index.html','v201/v700.html','v120/v700.html','v700/vocab-study.html','v700/grammar-practice.html','v700/adaptive-study.js','v700/adaptive-study.html','v700/vocab-study.js'}
def sha(b):return hashlib.sha256(b).hexdigest()
def scan(root):
    return {p.relative_to(root).as_posix():(p.stat().st_size,sha(p.read_bytes())) for p in root.rglob('*') if p.is_file()}
def pin(s,pattern,value):
    s,n=re.subn(pattern,lambda m:m[1]+'?v='+value+m[2],s);assert n==1,pattern
    return s
def main(site):
    before=scan(site)
    def get(p):return (site/p).read_bytes()
    def short(p):return sha(get(p))[:12]
    data=json.loads(get('v700/vocab-topics-data.json'))
    dictionary=json.loads(get('v700/vocab-search-index.json'))
    assert data['count']==3420 and data['stats']['bilingual']==2548 and data['stats']['audio']==356
    assert dictionary['stats']['releasedExams']==50
    css=(SRC/'vocab-search.css').read_bytes()
    single='v700/single-words/'
    meta=json.loads(get(single+'manifest.json'))
    js=(SRC/'vocab-search.js').read_text()
    repl={'__INDEX_HASH__':short('v700/vocab-search-index.json'),'__CSS_HASH__':sha(css)[:12],'__SINGLE_HASH__':short(single+'manifest.json'),'__PAKO_HASH__':short(single+'pako-inflate.min.js'),'__SINGLE_COUNT__':str(meta['count'])}
    for k,v in repl.items():assert k in js,k;js=js.replace(k,v)
    js=js.encode();j=sha(js)[:12]
    dic=patch_dictionary(get('v240/dictionary.js').decode(),j).encode();d=sha(dic)[:12]
    assist=patch_assist(get('v260/assist.js').decode(),j,d).encode();a=sha(assist)[:12]
    out={'v700/vocab-search.js':js,'v700/vocab-search.css':css,'v240/dictionary.js':dic,'v260/assist.js':assist}
    for rel in ('v700/index.html','v201/v700.html','v120/v700.html','v700/vocab-study.html','v700/grammar-practice.html'):
        out[rel]=patch_html(rel,get(rel).decode(),a,d).encode()
    topic_css=(SRC/'vocab-topics.css').read_bytes()
    topic_js=(SRC/'vocab-topics.js').read_text()
    assert topic_js.count('__TOPIC_DATA_HASH__')==1
    topic_js=topic_js.replace('__TOPIC_DATA_HASH__',short('v700/vocab-topics-data.json')).encode()
    topic_html=(SRC/'vocab-topics.html').read_text()
    assert topic_html.count('__ASSIST_HASH__')==1
    topic_html=topic_html.replace('__ASSIST_HASH__',a)
    topic_html=pin(topic_html,r'(<script defer src="vocab-topics\.js)(?:\?v=[A-Za-z0-9_-]+)?("></script>)',sha(topic_js)[:12])
    topic_html=pin(topic_html,r'(<link rel="stylesheet" href="vocab-topics\.css)(?:\?v=[A-Za-z0-9_-]+)?(">)',sha(topic_css)[:12])
    out.update({'v700/vocab-topics.js':topic_js,'v700/vocab-topics.css':topic_css,'v700/vocab-topics.html':topic_html.encode()})
    out.update({'v700/adaptive-study.js':(SRC/'adaptive-study.js').read_bytes(),'v700/adaptive-study.html':(SRC/'adaptive-study.html').read_bytes()})
    out['v700/vocab-study.js']=(SRC/'vocab-study.js').read_bytes()
    assert set(out)==PAYLOADS
    for p,b in out.items():atomic(site/p,b)
    after=scan(site)
    assert before.keys()==after.keys(),'Unexpected added or removed files'
    changed={k for k in before if before[k]!=after[k]}
    assert changed==PAYLOADS,(changed,PAYLOADS-changed)
    size=sum(n for n,h in after.values());assert size<980_000_000,size
    print('PASS compact vocabulary interface: 15 exact UI/cache payloads, all other byte hashes unchanged; 50 exams/3420 words/2548 examples/356 existing MP3 terms; Pages bytes',size)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);main(p.parse_args().site)
