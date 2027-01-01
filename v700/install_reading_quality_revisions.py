"""Append QA-approved Part 5 groups, preserving canonical data, audio and attempts."""
from pathlib import Path
import hashlib,json,sys,re
from collections import Counter
SRC=Path(__file__).resolve().parent
PRIOR_SHA='40700f846778e18fa8f2f5b519d1abe0bec47e9fddcd49aeec53b91e75d93e06'
BANK_SHA='0f882a1f68447671cb2dbd531e8bb3cc618dd0238390b997b01616d5a0eecce3'
REG='v700/revision-data.js';REPORT='v700/quality-reading-report.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def canonical(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def js(o):return ('window.EC700Revisions='+compact(o)+';\n').encode()
def read(p):return json.loads(p.read_bytes())
def parse_js(b):return json.loads(b.decode().strip().split('=',1)[1].rstrip(';'))
def install(site,src=SRC):
    site=Path(site).resolve();src=Path(src).resolve();root=src/'reading-quality-revisions'
    m=read(root/'manifest.json');qa=read(root/'qa.json');authored=read(root/'candidates.json')
    assert m['schema']==1 and m['priorRegistrySha256']==PRIOR_SHA
    assert sha((root/'candidates.json').read_bytes())==m['candidateSha256']==qa['candidateSha256']
    assert sha((root/'qa.json').read_bytes())==m['qaSha256']
    assert qa['review']=='independent-blind-17-of-17' and len(qa['answers'])==17
    assert len(authored['revisions'])==len(m['revisions'])==7
    for old,new in zip(authored['revisions'],m['revisions']):
        assert {k:v for k,v in old.items() if k!='replacements'}=={k:v for k,v in new.items() if k!='replacements'}
        assert len(old['replacements'])==len(new['replacements'])
        for a,b in zip(old['replacements'],new['replacements']):
            assert {k:v for k,v in a.items() if k not in ('group','newGroupSha256')}=={k:v for k,v in b.items() if k not in ('group','newGroupSha256')}
            ga,gb=a['group'],b['group']
            assert sha(canonical(ga))==a['newGroupSha256'] and sha(canonical(gb))==b['newGroupSha256']
            assert {k:v for k,v in ga.items() if k not in ('contentReview','releaseApproved')}=={k:v for k,v in gb.items() if k not in ('contentReview','releaseApproved')}
            assert ga['contentReview']=='pending' and ga['releaseApproved'] is False
            assert gb['contentReview']=='passed' and gb['releaseApproved'] is True
    assert sha((site/'v86/v86-toeic.json').read_bytes())==BANK_SHA
    raw=(site/REG).read_bytes();current=parse_js(raw)
    if 'readingQualityRevisions' in current:
        prior=current.copy();prior.pop('readingQualityRevisions')
        assert prior['revisions'][-len(m['revisions']):]==m['revisions']
        prior['revisions']=prior['revisions'][:-len(m['revisions'])]
        assert sha(js(prior))==PRIOR_SHA
    else:
        assert sha(raw)==PRIOR_SHA;prior=current
    bank=read(site/'v86/v86-toeic.json')['lessons']
    sys.path.insert(0,str(src/'revisions'))
    from install_revisions import registry
    oldactive,oldaudio=registry(bank,prior)
    combined={**prior,'revisions':prior['revisions']+m['revisions']}
    newactive,newaudio=registry(bank,combined)
    assert newaudio==oldaudio and len(newaudio)==116
    changes=[(a,b) for a,b in zip(oldactive,newactive) if a!=b]
    assert len(changes)==17 and all(a['part']==b['part']==5 for a,b in changes)
    assert {f"{b['exam']}-{b['id'].rsplit('-',1)[1]}" for a,b in changes}==set(qa['answers'])
    for a,b in changes:
        aq=a['questions'][0];bq=b['questions'][0];key=f"{b['exam']}-{b['id'].rsplit('-',1)[1]}"
        assert aq['correct']==bq['correct']==qa['answers'][key]
        assert not b['source'] and bq['completed']==bq['en'].replace('_____',bq['options'][bq['correct']]['en'])
    # No newly revised stem may duplicate any other active question.
    normalize=lambda x:re.sub(r'\s+',' ',x.strip().casefold())
    stems=Counter(normalize(q['en']) for g in newactive if g.get('exam_type')=='LR' and g['part']==5 for q in g['questions'])
    assert all(stems[normalize(b['questions'][0]['en'])]==1 for a,b in changes)
    combined['readingQualityRevisions']={'manifestSha256':sha((root/'manifest.json').read_bytes()),'priorRegistrySha256':PRIOR_SHA,'newGroups':17,'preservedArchivedQualityRows':['v89-lr07-p5-30-q1']}
    (site/REG).write_bytes(js(combined))
    (site/REPORT).write_text(compact({'schema':1,'groups':17,'examCount':7,'audioChanges':0,'historicalAnswersPreserved':17,'source':'Original independently reviewed question revisions; not ETS test questions'})+'\n')
    print('PASS 17 new Part 5 versions; prior answers and all audio preserved')
    return combined
