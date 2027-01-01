from pathlib import Path
import argparse,hashlib,json
from install_reading_clarity import install as revision_install,REPORT,HTMLS,BANK_SHA,PRIOR_SHA
from install_vocab_search import install as vocab_install,EXTRA,MODIFIED as VOCAB_MODIFIED
from install_adaptive import install as adaptive_install,PUBLIC_ADDED as ADAPTIVE_PUBLIC,PUBLIC_CHANGED as ADAPTIVE_CHANGED
from install_quality import install as quality_install,MODIFIED as QUALITY_MODIFIED,PUBLIC_ADDED as QUALITY_PUBLIC
from install_vocab_topics import install as topics_install,PUBLIC_ADDED as TOPIC_PUBLIC,PUBLIC_CHANGED as TOPIC_CHANGED
SRC=Path(__file__).resolve().parent
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def snapshot(site):return {str(p.relative_to(site)):digest(p) for p in site.rglob('*') if p.is_file()}
def apply(site):
 site=Path(site);before=snapshot(site)
 before_bytes=sum(f.stat().st_size for f in site.rglob('*') if f.is_file())
 assert before_bytes<980_000_000,before_bytes
 assert before['v86/v86-toeic.json']==BANK_SHA and before['v700/revision-data.js']==PRIOR_SHA
 assert before['v700/quality-reviewed.js']=='a6e469a6e125fb6d2f7b82edf394a1f1f1bd957d99b5f5cc4694cfc3ae3a5fd1'
 assert before['v700/quality-report.json']=='c81a2e4428516c1d30a2468cc19c1c5cc981427be2ed14f89a4429cea792cdd6'
 assert before['v700/vocab-search-index.json']=='99ed56dc00f5532d485705cd4492fd24ff6d8fd939bdbe67ba8f7711a4174254'
 assert before['v700/adaptive-index.json']=='cfe37fee1115887e03b0030c538f51019aa73b4ecc4ee795e08e2d77aea4d3a9'
 oldv=json.loads((site/'v700/vocab-search-index.json').read_bytes())
 revision_install(site,SRC);vocab_install(site);adaptive_install(site);q=quality_install(site,SRC);topic_data=topics_install(site)
 newv=json.loads((site/'v700/vocab-search-index.json').read_bytes());a={v['key']:v for v in oldv['entries']};b={v['key']:v for v in newv['entries']}
 assert a.keys()==b.keys()
 for k,v in a.items():
  assert set(v['terms'])<=set(b[k]['terms']) and {(x['vi'],x['pos']) for x in v['senses']}<={(x['vi'],x['pos']) for x in b[k]['senses']},k
 assert (oldv['stats']['headwords'],oldv['stats']['senses'])==(newv['stats']['headwords'],newv['stats']['senses'])==(14642,17320)
 after=snapshot(site);assert set(before)<=set(after) and set(after)-set(before)==({REPORT}|TOPIC_PUBLIC)
 changed={k for k in before if before[k]!=after[k]}
 allowed={'v700/revision-data.js','v700/quality-report.json'}|set(HTMLS)|EXTRA|VOCAB_MODIFIED|ADAPTIVE_PUBLIC|ADAPTIVE_CHANGED|QUALITY_MODIFIED|QUALITY_PUBLIC|TOPIC_PUBLIC|TOPIC_CHANGED
 assert changed<=allowed,changed-allowed
 assert before['v86/v86-toeic.json']==after['v86/v86-toeic.json'] and before['v700/quality-reviewed.js']==after['v700/quality-reviewed.js']
 assert after['v700/revision-data.js']=='9c50fbf86556138c57de04dfd716a7b22791d41b77ba4cc53f882f2dab4e186e'
 assert after['v700/quality-report.json']=='1a26959005f6c86c23161cdc84d5b4f58561b729e2bf286d32d2fef1182591de'
 assert after['v700/vocab-search-index.json']=='6647a9b31a1a716a6fd0050d76b4d88a7b0b09c77060bd06190aef4e94256378'
 assert after['v700/adaptive-index.json']=='c2256f7c3a08fd180b6778aaf411eac09ec570d927ec2cd34a5996ce94e49622'
 assert after[REPORT]=='8ea49624d037118501dc9bf05ec48a427022fe18bff0211aa67512e0fa89385b'
 assert after['v700/vocab-topics-data.json']=='c276b79e2648336182e322ee009f17fbafd26c2030b3183312f6f272fd96c0a8'
 assert topic_data['count']==3420 and topic_data['dictionarySha']==after['v700/vocab-search-index.json']
 assert 'app.js?v=topics-'+after['v700/app.js'][:12] in (site/'v700/index.html').read_text()
 assert all((site/rel).read_text().count('data-topic-vocab-link')==1 for rel in ('v700/app.js','v700/vocab-study.html'))
 assert q['questionCount']==10000==q['optionReasonsCount'] and q['newlyReviewedCount']==4746 and q['historicalReviewedCount']==50 and q['activeReadingClarityRevisions']==34
 assert all(after[k]==before[k] for k in before if k.endswith(('.mp3','.jpg','.jpeg','.png','.webp')))
 after_bytes=sum(f.stat().st_size for f in site.rglob('*') if f.is_file())
 print(f'Pages byte budget: before={before_bytes:,}, after={after_bytes:,}, growth={after_bytes-before_bytes:,}, headroom={1_000_000_000-after_bytes:,}')
 assert 0<=after_bytes-before_bytes<4_000_000,(before_bytes,after_bytes)
 assert after_bytes<980_000_000,after_bytes
 print('PASS 34 versioned Reading clarifications plus 3420 source-bound topic headwords, all 10k reasons and 14642 dictionary headwords/senses preserved, active adaptive updated; changed',len(changed))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);a=p.parse_args();apply(a.site)
