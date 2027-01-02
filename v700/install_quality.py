"""Bounded, fingerprinted pedagogical edits. Never change question wording, choices, scores or media."""
from pathlib import Path
from collections import Counter
import json,hashlib,re,copy,posixpath
ROOT=Path(__file__).resolve().parent
BANK='v86/v86-toeic.json'
REPORT='v700/quality-report.json'
DATA='v700/quality-reviewed.js'
ENGINE='v700/quality-engine.js'
PART_COUNTS={1:6,2:25,3:39,4:30,5:30,6:16,7:54}
# New Part 6 rows carry independently checked bilingual anchors. Existing older sidecars remain byte-identical.
P6_EVIDENCE_EXAMS={f'LR{i:02d}' for i in range(15,51)}
SOURCE='v201/v700-app.js';GRAMMAR='v700/grammar-practice.js'
MODIFIED={SOURCE,GRAMMAR,'v201/v700.html','v700/grammar-practice.html','v600/strict.js','v600/strict.html','v120/v700-app.js','v120/v700.html'}
PUBLIC_ADDED={REPORT,DATA,ENGINE}
def compact(data):return json.dumps(data,ensure_ascii=False,separators=(',',':'))
def dump(path,data):path.write_text(compact(data)+'\n',encoding='utf-8')
def digest_bytes(b):return hashlib.sha256(b).hexdigest()
def fingerprint(l,q):
    match=[l['id'],l['part'],q['id'],q['en'],q.get('vi'),q['correct'],[[o['en'],o.get('vi')] for o in q['options']],l.get('source',[])]
    return digest_bytes(json.dumps(match,ensure_ascii=False,separators=(',',':'),sort_keys=True).encode())
def parse_js(path):
    return json.loads(path.read_text(encoding='utf-8').strip().split('=',1)[1].rstrip(';'))
def current_groups(data,site):
    groups={l['id']:l for l in data['lessons'] if re.fullmatch(r'LR\d{2}',str(l.get('exam','')))}
    archived=set(); revisions=parse_js(site/'v700/revision-data.js')
    for r in revisions['revisions']:
        for replacement in r['replacements']:
            old=replacement['replacesId'];archived.add(old);assert old in groups
            del groups[old];g=replacement['group'];groups[g['id']]=g
    return groups,archived
def validate_groups(groups):
    by=Counter()
    ids=set()
    for g in groups.values():
        assert g['exam'] in {f'LR{i:02d}' for i in range(1,51)}
        for q in g['questions']:
            assert q['id'] not in ids;ids.add(q['id'])
            assert len(q['options'])==(3 if g['part']==2 else 4)
            assert isinstance(q['correct'],int) and 0<=q['correct']<len(q['options'])
            assert len({o['en'].strip().lower() for o in q['options']})==len(q['options'])
            by[g['exam'],g['part']]+=1
    assert len(ids)==10000
    assert all(by[(f'LR{i:02d}',p)]==n for i in range(1,51) for p,n in PART_COUNTS.items())
def rows_from_sources(root):
    out={}
    for f in sorted((root/'quality').glob('LR??-p?.json')):
        d=json.loads(f.read_text());assert d['schema']==1 and d['reviewed']==len(d['rows'])
        assert f.stem==d['exam']+'-p'+str(d['part'])
        for qid,r in d['rows'].items():
            assert qid not in out and re.fullmatch(r'[a-f0-9]{64}',r['sha'])
            assert len(r['reasons'])==(3 if d['part']==2 else 4)
            assert len(r['why'].split())>=8 and all(len(t.split())>=6 for t in r['reasons'])
            if d['part']==1:
                assert re.fullmatch(r'[a-f0-9]{64}',r['imageSha256']) and r['imagePath'].lower().endswith(('.jpg','.jpeg','.png','.webp'))
            if d['part'] in (3,4,7) or (d['part']==6 and d['exam'] in P6_EVIDENCE_EXAMS):
                assert isinstance(r.get('evidence'),str) and r['evidence'].strip() and isinstance(r.get('evidenceVi'),str) and r['evidenceVi'].strip()
                if 'graphicSha256' in r:assert re.fullmatch(r'[a-f0-9]{64}',r['graphicSha256'])
            out[qid]=(d['exam'],d['part'],r)
    assert out
    return out
def coverage(groups,site,enhanced):
    side=parse_js(site/'v700/part2-option-reasons.js')
    parts={}
    for p in range(1,8):
        qs=[q for g in groups.values() if g['part']==p for q in g['questions']]
        def has(q):
            if all(isinstance(o.get('why'),str) and o['why'].strip() for o in q['options']):return True
            row=side.get(q['id'])
            return bool(p==2 and row and row.get('match')==[q.get('en'),q.get('vi'),q.get('correct'),q.get('why'),[[o.get('en'),o.get('vi')] for o in q['options']]] and len(row.get('reasons',[]))==3 and all(row['reasons']))
        parts[str(p)]={'questions':len(qs),'withOptionReasons':sum(has(q) for q in qs),'newlyReviewed':sum(q['id'] in enhanced for q in qs),'evidenceEn':sum(bool(q.get('evidence')) for q in qs),'evidenceVi':sum(bool(q.get('evidenceVi')) for q in qs)}
    return {'schema':1,'examCount':50,'questionCount':10000,'etsFormat':PART_COUNTS,'optionReasonsCount':sum(x['withOptionReasons'] for x in parts.values()),'newlyReviewedCount':len(enhanced),'parts':parts,'note':'Có lời giải từng lựa chọn không đồng nghĩa mọi lời giải đều chuyên sâu; chỉ newlyReviewedCount là số câu trong đợt kiểm tra nội dung mới. Đề mô phỏng tự biên soạn, không phải đề ETS.'}
def patch_app(s):
    if '// ec700-quality-evidence' in s:
        # Use enriched quotations for the source highlights only after answer submission.
        anchor='x.questions.flatMap(q=>evidencePieces(q,x))'
        target='x.questions.flatMap(q=>evidencePieces(window.EC700Quality?.view(q)||q,x))'
        if target in s:return s
        assert s.count(anchor)==1
        return s.replace(anchor,target)
    start=s.index('function sourceUI(');end=s.index('// Part 2 individual reasons:',start)
    code=r"""// ec700-quality-evidence: only match text present in the actual passage; preserve hidden answers.
function evidencePieces(q,x){
 const raw=Array.isArray(q.quotes)&&q.quotes.length?q.quotes:Array.isArray(q.evidence)?q.evidence:[q.evidence];
 return raw.flatMap(v=>Number.isInteger(v)?[plain(x.source[v])]:typeof v==='string'?v.split(/\s*(?:…|\.{3}|\n+)\s*/):[]).map(v=>String(v).replace(/^[WMBFAN](?:[0-9]+)?:\s*/,'').trim()).filter(v=>v.length>=8);
}
function evidenceRanges(text,pieces){
 const ranges=[],lower=text.toLowerCase();
 for(const piece of pieces){let i=lower.indexOf(piece.toLowerCase());if(i>=0)ranges.push([i,i+piece.length]);}
 ranges.sort((a,b)=>a[0]-b[0]);const merged=[];
 for(const r of ranges){const prev=merged[merged.length-1];if(prev&&r[0]<=prev[1])prev[1]=Math.max(prev[1],r[1]);else merged.push(r)}
 return merged;
}
function markEvidence(text,ranges){let at=0,out='';for(const [a,b] of ranges){out+=E(text.slice(at,a))+'<mark class="evidence">'+E(text.slice(a,b))+'</mark>';at=b}return out+E(text.slice(at))}
function sourceUI(x,withVi=false){
 const parts=withVi?x.questions.flatMap(q=>evidencePieces(window.EC700Quality?.view(q)||q,x)):[];
 return x.source.map(s=>{const text=plain(s),ranges=evidenceRanges(text,parts);return '<div class="source '+(ranges.length?'reading-evidence':'')+'"><p lang="en">'+(ranges.length?'<span class="evidence-tag">Dẫn chứng</span> ':'')+markEvidence(text,ranges)+'</p>'+(withVi&&s.vi?'<p class="vi v700-source-vi" hidden>'+E(s.vi)+'</p>':'')+'</div>'}).join('')
}
function evidence(q,x){
 const raw=Array.isArray(q.evidence)?q.evidence.map(i=>typeof i==='number'?x.source[i]?.en:i).filter(Boolean).join(' · '):q.evidence;
 const quotes=Array.isArray(q.quotes)?q.quotes.join(' · '):'',text=quotes||raw;
 if(!text)return '';
 const pieces=evidencePieces(q,x),actual=pieces.some(p=>x.source.some(s=>evidenceRanges(plain(s),[p]).length));
 return '<p><b>'+(actual?'Dẫn chứng theo bài:':'Dẫn chứng theo lời giải:')+'</b> '+E(text)+'</p>'+(q.evidenceVi?'<p class="vi"><b>Dịch dẫn chứng:</b> '+E(q.evidenceVi)+'</p>':'');
}
"""
    s=s[:start]+code+s[end:]
    old=" return individualOptionReasons(x,q)??q.options.map((o,j)=>o.why?'<p><b>'+String.fromCharCode(65+j)+'.</b> '+E(o.why)+'</p>':'').join('');"
    new=""" const existing=individualOptionReasons(x,q);if(existing!==null)return existing;
 const rendered=q.options.map((o,j)=>o.why?'<p><b>'+String.fromCharCode(65+j)+'. '+(j===q.correct?'Đúng':'Sai')+':</b> '+E(o.why)+'</p>':'').join('');
 return rendered?'<div class="v700-option-reasons"><h4>Vì sao từng lựa chọn đúng hoặc sai?</h4>'+rendered+'</div>':'';
"""
    assert s.count(old)==1;s=s.replace(old,new.rstrip())
    anchor='function questionUI(x,q,i){let blind='
    assert s.count(anchor)==1;s=s.replace(anchor,'function questionUI(x,q,i){if(submitted&&window.EC700Quality)q=window.EC700Quality.view(q);let blind=')
    return s
def patch_grammar(s):
    if 'ec700-quality-reasons' in s:return s
    old="<p><b>Dịch câu:</b> '+E(q.vi||'Chưa có bản dịch riêng.')+'</p></div>"
    new="""<p><b>Dịch câu:</b> '+E(q.vi||'Chưa có bản dịch riêng.')+'</p>'+(seq.some(i=>q.options[i].why)?'<div class="ec700-quality-reasons"><h3>Phân tích từng lựa chọn</h3>'+seq.map((i,j)=>q.options[i].why?'<p><b>'+String.fromCharCode(65+j)+'. '+(i===q.correct?'Đúng':'Sai')+':</b> '+E(q.options[i].why)+'</p>':'').join('')+'</div>':'')+'</div>"""
    assert s.count(old)==1;s=s.replace(old,new)
    anchor='const x=round[pos],q=x.q,selected='
    assert s.count(anchor)==1;s=s.replace(anchor,'const x=round[pos],q=window.EC700Quality?.view(x.q)||x.q,selected=')
    return s
# Presentation-only normalization: do not rewrite stored option reasons or archived content.
# Remove a repeated *matching* status label; keep distinct wording (e.g. "Đúng nhất").
def replace_once_or_done(s,old,new):
    if new in s:
        assert s.count(new)==1 and old not in s
        return s
    assert s.count(old)==1,old
    return s.replace(old,new)
def patch_completed_display(s):
    # A revision is immutable, and its old `completed` field may describe the
    # prior stem. Render the current stem with the exact scored answer instead,
    # only for revised Part 5 questions. No bank or saved history is changed.
    old=r"q.completed||q.en.replace(/_{3,}|-{4,}/,q.options[q.correct].en)"
    new=r"((q.id||'').startsWith('v700-repair-')?q.en.replace(/_{3,}|-{4,}/,q.options[q.correct].en):(q.completed||q.en.replace(/_{3,}|-{4,}/,q.options[q.correct].en)))"
    if new in s:
        assert s.count(new)==1
        return s
    assert s.count(old)==1,'Unexpected Part 5 completed display anchor'
    return s.replace(old,new,1)
def patch_app_labels(s):
    s=patch_app(s)
    s=replace_once_or_done(s,"+E(r)+'</p>').join('')+'</div>';","+E(String(r).replace(q.correct===j?/^\\s*Đúng:\\s*/i:/^\\s*Sai:\\s*/i,''))+'</p>').join('')+'</div>';")
    s=replace_once_or_done(s,"+E(o.why)+'</p>':'').join('');","+E(String(o.why).replace(j===q.correct?/^\\s*Đúng:\\s*/i:/^\\s*Sai:\\s*/i,''))+'</p>':'').join('');")
    return patch_completed_display(s)
def patch_grammar_labels(s):
    s=patch_grammar(s)
    return replace_once_or_done(s,"+E(q.options[i].why)+'</p>':'').join('')","+E(String(q.options[i].why).replace(i===q.correct?/^\\s*Đúng:\\s*/i:/^\\s*Sai:\\s*/i,''))+'</p>':'').join('')")
def patch_file(site,name,fn,html,scriptname):
    p=site/name;old=p.read_text(encoding='utf-8');new=fn(old);p.write_text(new,encoding='utf-8')
    h=site/html;raw=h.read_text(encoding='utf-8')
    raw,n=re.subn(r'(<script(?: defer)? src="'+re.escape(scriptname)+r')(?:\?v=[a-zA-Z0-9-]+)?("></script>)',lambda m:m[1]+'?v=quality-'+digest_bytes(p.read_bytes())[:12]+m[2],raw)
    assert n==1,(name,html);h.write_text(raw,encoding='utf-8')

def patch_guided(s):
    if 'EC700Quality.view(q)' in s:return s
    anchor="let source=(review||!listen)?"
    assert s.count(anchor)==1
    return s.replace(anchor,"if(review&&window.EC700Quality)q=window.EC700Quality.view(q);\n"+anchor)
def patch_strict(s):
    if 'EC700Quality?.view(original)' in s:return s
    start=s.index("qs.map(q=>'<div class=\"s-explain\">")
    end=s.index(".join('')+(g.vocab?.length?",start)
    segment=s[start:end];assert segment.endswith(')')
    s=s[:start]+segment.replace("qs.map(q=>","qs.map(original=>{const q=window.EC700Quality?.view(original)||original;return ",1)[:-1]+'})'+s[end:]
    return s
def add_scripts(site,html,scriptname):
    h=site/html;raw=h.read_text(encoding='utf-8')
    # Place data and engine immediately before the app entry point.
    # P2 existing authored explanation sidecar is reused without duplication.
    attr=' defer' if re.search(r'<script defer src="'+re.escape(scriptname),raw) else ''
    files=[('part2-option-reasons.js','v700/part2-option-reasons.js'),('quality-reviewed.js',DATA),('quality-engine.js',ENGINE)]
    for filename,rel in files:
        digest=digest_bytes((site/rel).read_bytes())[:12]
        path='../v700/'+filename
        pattern=r'<script(?: defer)? src="'+re.escape(path)+r'(?:\?v=[A-Za-z0-9-]+)?"></script>'
        tag='<script'+attr+' src="'+path+'?v='+digest+'"></script>'
        if re.search(pattern,raw):raw=re.sub(pattern,lambda _:tag,raw)
        else:
            entry=r'(<script(?: defer)? src="'+re.escape(scriptname)+r'(?:\?v=[A-Za-z0-9-]+)?"></script>)'
            raw,n=re.subn(entry,lambda m:tag+m[1],raw);assert n==1,(html,filename)
    h.write_text(raw,encoding='utf-8')
def install(site,root=ROOT):
    site=Path(site);root=Path(root);p=site/BANK;original=p.read_bytes();data=json.loads(original);before=copy.deepcopy(data)
    active,archived=current_groups(data,site);validate_groups(active);rows=rows_from_sources(root)
    orig={q['id']:(g,q) for g in data['lessons'] if str(g.get('exam','')).startswith('LR') for q in g['questions']}
    generated={};historical=set();pub_registry=parse_js(site/'v700/revision-data.js')
    archived_allowed=set(pub_registry.get('readingQualityRevisions',{}).get('preservedArchivedQualityRows',[])) | set(pub_registry.get('part6QualityRevisions',{}).get('preservedArchivedQualityRows',[])) | set(pub_registry.get('readingDeepRevisions',{}).get('preservedArchivedQualityRows',[])) | set(pub_registry.get('readingDeepBatchRevisions',{}).get('preservedArchivedQualityRows',[])) | set(pub_registry.get('readingFollowupRevisions',{}).get('preservedArchivedQualityRows',[])) | set(pub_registry.get('readingP7CompletionRevisions',{}).get('preservedArchivedQualityRows',[])) | set(pub_registry.get('readingGrammarCompletionRevisions',{}).get('preservedArchivedQualityRows',[]))
    for qid,(exam,part,row) in rows.items():
        g,q=orig[qid];assert g['id'] not in archived or qid in archived_allowed,'Archived scoring groups immutable'
        assert g['exam']==exam and g['part']==part and fingerprint(g,q)==row['sha'],qid
        match=[q.get('en'),q.get('vi'),q['correct'],[[o['en'],o.get('vi')] for o in q['options']]]
        generated[qid]={'match':match,'why':row['why'],'reasons':row['reasons']}
        if part==1:
            expected=posixpath.normpath('v86/'+g['image'])
            assert expected==row['imagePath'],(qid,expected)
            image=(site/expected).resolve()
            assert image.is_relative_to(site.resolve()) and digest_bytes(image.read_bytes())==row['imageSha256'],qid
        if part in (3,4,7) or (part==6 and exam in P6_EVIDENCE_EXAMS):
            if g.get('graphic'):
                assert row['graphicSha256']==digest_bytes(json.dumps(g['graphic'],ensure_ascii=False,separators=(',',':'),sort_keys=True).encode()),qid
            else:assert 'graphicSha256' not in row,qid
            fragments=[t.strip() for t in row['evidence'].split('…') if t.strip()]
            assert fragments and all(any(t in x['en'] for x in g['source']) for t in fragments),qid
            generated[qid]['evidence']=row['evidence'];generated[qid]['evidenceVi']=row['evidenceVi']
        if g['id'] in archived: historical.add(qid);continue
        q['why']=row['why']
        if part in (3,4,7) or (part==6 and exam in P6_EVIDENCE_EXAMS):q['evidence']=row['evidence'];q['evidenceVi']=row['evidenceVi']
        for o,r in zip(q['options'],row['reasons']):o['why']=r
    # Reuse old P2 exact-match reasons, not duplicated in the generated asset.
    side=parse_js(site/'v700/part2-option-reasons.js');synced=set()
    for qid,row in side.items():
        if qid in rows or qid not in orig:continue
        g,q=orig[qid]
        if g['id'] in archived or g['part']!=2:continue
        m=[q.get('en'),q.get('vi'),q['correct'],q.get('why'),[[o['en'],o.get('vi')] for o in q['options']]]
        if row.get('match')!=m or len(row.get('reasons',[]))!=3:continue
        assert all(isinstance(t,str) and t.strip() for t in row['reasons']);synced.add(qid)
    if (root/'quality-p6-anchors/manifest.json').is_file():
        from install_p6_evidence_addendum import apply as evidence_addendum
        evidence_addendum(site,root,generated,active,orig,fingerprint)
    (site/DATA).write_text('window.EC700QualityRows='+compact(generated)+';\n',encoding='utf-8')
    (site/ENGINE).write_bytes((root/'quality-engine.js').read_bytes())
    assert historical==archived_allowed
    report=coverage(active,site,{qid:row for qid,row in rows.items() if qid not in historical});report['part2ReasonsSharedAcrossReviewRoutes']=len(synced)
    report['historicalReviewedCount']=len(historical);report['activeReadingRevisions']=pub_registry.get('readingQualityRevisions',{}).get('newGroups',0)
    report['activePart7Revisions']=pub_registry.get('part7QualityRevisions',{}).get('questions',0)
    report['activePart6Revisions']=pub_registry.get('part6QualityRevisions',{}).get('questions',0)
    report['part6RepairedAmbiguities']=pub_registry.get('part6QualityRevisions',{}).get('repairedAmbiguities',0)
    report['activeLR06Part2Revisions']=pub_registry.get('part2LR06QualityRevisions',{}).get('newGroups',0)
    report['activeLR01Part7Revisions']=pub_registry.get('lr01Part7QualityRevisions',{}).get('questions',0)
    report['activeLR06Part7Revisions']=pub_registry.get('lr06Part7QualityRevisions',{}).get('questions',0)
    report['activeLR07Part7Revisions']=pub_registry.get('lr07Part7QualityRevisions',{}).get('questions',0)
    report['activeLR08Part7Revisions']=pub_registry.get('lr08Part7QualityRevisions',{}).get('questions',0)
    report['activeLR09Part7Revisions']=pub_registry.get('lr09Part7QualityRevisions',{}).get('questions',0)
    report['activeLR10Part7Revisions']=pub_registry.get('lr10Part7QualityRevisions',{}).get('questions',0)
    report['activeLR11Part7Revisions']=pub_registry.get('lr11Part7QualityRevisions',{}).get('questions',0)
    report['activeLR12Part7Revisions']=pub_registry.get('lr12Part7QualityRevisions',{}).get('questions',0)
    report['activeLR13Part7Revisions']=pub_registry.get('lr13Part7QualityRevisions',{}).get('questions',0)
    report['activeLR14Part7Revisions']=pub_registry.get('lr14Part7QualityRevisions',{}).get('questions',0)
    if 'readingClarityRevisions' in pub_registry:report['activeReadingClarityRevisions']=pub_registry['readingClarityRevisions']['questions']
    if 'readingDeepRevisions' in pub_registry:report['activeReadingDeepRevisions']=pub_registry['readingDeepRevisions']['questions']
    if 'readingDeepBatchRevisions' in pub_registry:report['activeReadingDeepBatchRevisions']=pub_registry['readingDeepBatchRevisions']['questions']
    if 'readingFollowupRevisions' in pub_registry:report['activeReadingFollowupRevisions']=pub_registry['readingFollowupRevisions']['questions']
    if 'readingP7CompletionRevisions' in pub_registry:report['activeReadingP7CompletionRevisions']=pub_registry['readingP7CompletionRevisions']['questions']
    if 'readingGrammarCompletionRevisions' in pub_registry:report['activeReadingGrammarCompletionRevisions']=pub_registry['readingGrammarCompletionRevisions']['questions']
    dump(site/REPORT,report)
    for name,fn,html,scriptname in [(SOURCE,patch_app_labels,'v201/v700.html','v700-app.js'),(GRAMMAR,patch_grammar_labels,'v700/grammar-practice.html','grammar-practice.js'),('v120/v700-app.js',patch_guided,'v120/v700.html','v700-app.js'),('v600/strict.js',patch_strict,'v600/strict.html','strict.js')]:
        patch_file(site,name,fn,html,scriptname);add_scripts(site,html,scriptname)
    assert p.read_bytes()==original,'Bank bytes must stay unchanged'
    print('Quality audit:',compact(report));return report
