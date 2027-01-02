"""Validate generated topic set against exact selected source senses and preservation."""
import argparse, hashlib, json, sys, collections
from pathlib import Path
from install_vocab_topics import build,load_dict,srs_norm,example,safeaudio,load_audio_reuse,PUBLIC_ADDED,PUBLIC_CHANGED
p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('--baseline',type=Path);a=p.parse_args()
site=a.site;folder=site/'v700';artifact=json.loads((folder/'vocab-topics-data.json').read_text())
assert artifact==build(site),'generated output not reproducible'
index,entries=load_dict(site)
audited=load_audio_reuse(site,entries)
assert len(audited)==11
rows=artifact['rows'];assert len(rows)==3420 and len({r['key'] for r in rows})==len({srs_norm(r['term']) for r in rows})==3420
assert len(artifact['families'])==14 and sum(x['count'] for x in artifact['families'])==3420
counts=collections.Counter(r['topic'] for r in rows)
assert counts==artifact['stats']['byTopic'];assert all(counts[x['id']]>0 for f in artifact['families'] for x in f['topics'])
for r in rows:
    matches=[s for s in entries[r['key']]['senses'] if s['vi']==r['vi'] and s['pos']==r['pos']]
    assert matches and r['pos'].strip() and r['vi'].strip(),r['key']
    assert any(example(s)==[r['example'],r['exampleVi']] and (s.get('ipa') or [''])[0]==r['ipa'] and (s.get('ipaUS') or [''])[0]==r['ipaUS'] and s.get('refs',[])[:4]==r['refs'] and (audited[r['key']]['proposedAudioUS'] if r['key'] in audited else safeaudio(s,'audioUS'))==r['audioUS'] and safeaudio(s,'audioUK')==r['audioUK'] and s.get('family',[])[:10]==r['family'] and s.get('coll',[])[:8]==r['coll'] for s in matches),r['key']
assert artifact['stats']['bilingual']==sum(bool(r['example'] and r['exampleVi']) for r in rows)
assert artifact['stats']['ipa']==sum(bool(r['ipa'] or r['ipaUS']) for r in rows)
assert artifact['stats']['audio']==sum(bool(r['audioUS'] or r['audioUK']) for r in rows)
assert artifact['stats']['bilingual']>=2400 and artifact['stats']['singleWords']>=2000
assert all(r['basis'] in ('curated','lexical','general') for r in rows),'Context-only automatic topic assignment'
by_key={r['key']:r for r in rows}
for key,theme in {'motorway interchange':'transport','chamber of commerce':'office','distribution driver':'logistics','equipment shed':'facility','juice extractor':'food','landline':'it','power adapter':'it','artifact':'general-nouns','tile-cutting machine':'facility','chilled storage':'logistics'}.items():
    assert by_key[key]['topic']==theme,(key,by_key[key]['topic'])

assert all(r['refs'] for r in rows)
for k,m in audited.items():
    r=by_key[k]
    assert (r['term'],r['pos'],r['vi'],r['audioUS'])==(m['expectedTerm'],m['expectedPOS'],m['expectedMeaning'],m['proposedAudioUS'])
    assert not any(safeaudio(s,'audioUS') for s in entries[k]['senses'] if (s['vi'],s['pos'])==(r['vi'],r['pos']))
assert artifact['stats']['audio']==356

for x in ['app.js','vocab-study.html']:assert (folder/x).read_text().count('data-topic-vocab-link')==1
hub=(folder/'index.html').read_text()
if (folder/'timed-practice.html').is_file():
    # Later integrated timed/finder overlay repins the same hub to its actual bytes.
    hub_sha=hashlib.sha256((folder/'app.js').read_bytes()).hexdigest()[:12]
    assert hub.count('app.js?v=timed-'+hub_sha+'"')==1
else:
    assert 'app.js?v=topics-' in hub
data_sha=hashlib.sha256((folder/'vocab-topics-data.json').read_bytes()).hexdigest()
js_sha=hashlib.sha256((folder/'vocab-topics.js').read_bytes()).hexdigest()
assert "fetch('vocab-topics-data.json?v="+data_sha[:12]+"',{cache:'no-cache'})" in (folder/'vocab-topics.js').read_text()
assert 'vocab-topics.js?v='+js_sha[:12] in (folder/'vocab-topics.html').read_text()
assert '__TOPIC_DATA_HASH__' not in (folder/'vocab-topics.js').read_text()

if a.baseline:
    def files(root):return {str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file()}
    before,after=files(a.baseline),files(site)
    assert set(before)<=set(after) and set(after)-set(before)==PUBLIC_ADDED and {p for p in before if before[p]!=after[p]}==PUBLIC_CHANGED
    print('PASS precise allowlist: 4 additive files, 3 link/cache-anchor files, zero other file edits')
print('PASS 3420 distinct exact headwords with source meanings, POS, examples, IPA, family, audio refs; complete positive topic groups')

