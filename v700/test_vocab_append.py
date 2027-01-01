"""Check a previous published summary against the next deterministic index."""
from pathlib import Path
import argparse,json
from build_vocab_search import norm,normpos
p=argparse.ArgumentParser();p.add_argument('previous',type=Path);p.add_argument('current',type=Path);p.add_argument('--word-families',action='store_true');args=p.parse_args()
def read(p):
    return json.loads(p.read_text(encoding='utf-8'))
old=read(args.previous);new=read(args.current)
assert old['schema']==new['schema']==1
a,b=old['stats'],new['stats']
assert a['releasedExams']<=b['releasedExams'] and a['courseDays']==b['courseDays']==120
# Only the packed bank and dynamic exam catalog are append-only data inputs.
if args.word_families:
    import hashlib
    expected={'v700/vocab-word-families.json'}
    assert set(b['sourceFiles'])-set(a['sourceFiles'])==expected
    assert set(a['sourceFiles'])<=set(b['sourceFiles'])
    assert b['sourceFiles']['v700/vocab-word-families.json']==hashlib.sha256(Path(__file__).with_name('vocab-word-families.json').read_bytes()).hexdigest()
    assert a['releasedExams']==b['releasedExams']==50
else:
    assert set(a['sourceFiles'])==set(b['sourceFiles'])

assert all(h==b['sourceFiles'][f] for f,h in a['sourceFiles'].items() if args.word_families or f not in ('v86/v86-toeic.json','v700/exam-bank.js')),'Original dictionary/course/skill source changed'
rows={e['key']:e for e in new['entries']}
assert len(rows)==len(new['entries'])==b['headwords']
pairs=typed=0
for e in old['entries']:
    n=rows[e['key']]
    assert set(e['terms'])<=set(n['terms']),(e['key'],'lost term/form')
    for s in e['senses']:
        pairs+=1;typed+=bool(s['pos'])
        # An unknown POS may merge into a matching authored typed sense.
        # Never drop an original meaning or an explicitly typed pair.
        equivalent=[x for x in n['senses'] if norm(x['vi'])==norm(s['vi'])]
        matching=[x for x in equivalent if not s['pos'] or normpos(x['pos'])==normpos(s['pos'])]
        assert matching,(e['key'],s)
        # A formerly unambiguous relationship row may have inherited a typed
        # sense in the previous summary. A newly authored second POS can make
        # that inference ambiguous: the builder correctly restores the source
        # scope to its untyped row, rather than asserting a POS it never had.
        # Preserve the complete source evidence at the meaning level while
        # explicitly requiring every prior authored typed pair above.
        assert set(s['scopes'])<=set(y for x in equivalent for y in x['scopes']),(e['key'],s,'lost original source scope')
        assert not set(norm(v) for v in s.get('viVariants',[]))-set(norm(v) for x in equivalent for v in [x['vi'],*x.get('viVariants',[])]),(e['key'],s,'lost authored meaning variant')
assert pairs==a['senses'] and b['headwords']>=a['headwords']
print(f'PASS previous dictionary {a["releasedExams"]}→{b["releasedExams"]}: all {a["headwords"]:,} terms/forms, {pairs:,} meanings and {typed:,} explicitly typed pairs with source scopes retained; original source hashes unchanged.')
