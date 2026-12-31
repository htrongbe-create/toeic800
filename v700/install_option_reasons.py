"""Additive Part 2 explanation UI; no exam/audio/scoring/history changes."""
from pathlib import Path
import argparse, hashlib, json, re, tempfile, os
SOURCE=Path(__file__).resolve().parent
PREFIX='window.EC700OptionReasons='
PUBLIC='v700/part2-option-reasons.js'
APP='v201/v700-app.js'
HTML='v201/v700.html'
CAT='v700/exam-bank.js'
BANK='v86/v86-toeic.json'
CANON='SHA-256 UTF-8 JSON sorted keys no ASCII escaping compact separators'
ENTRY_KEYS={'questionHash','optionsHash','optionHashes','whyHash','originalWhy','correct','reasons'}
ID_PATTERN=r'v700-lr(2[5-9]|[34]\d|50)-p2-(0[1-9]|1\d|2[0-5])-q1'
def check(ok,msg):
    if not ok: raise ValueError(msg)
def digest(x):return hashlib.sha256(x).hexdigest()
def canonical(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def hd(x):return digest(canonical(x))
def no_dupes(pairs):
    d={}
    for k,v in pairs:
        check(k not in d,'Duplicate JSON key '+k);d[k]=v
    return d
def parse(raw):return json.loads(raw,object_pairs_hook=no_dupes)
def read(p):return parse(p.read_bytes())
def safe_file(root,rel):
    p=root/rel
    check(p.is_file() and not p.is_symlink(),'Missing/unsafe source '+str(p))
    return p
def raw_hash(root,rel,sha):
    p=safe_file(root,rel);b=p.read_bytes()
    check(isinstance(sha,str) and re.fullmatch(r'[a-f0-9]{64}',sha) and digest(b)==sha,'Source hash mismatch '+rel)
    return b
def valid_text(x):return isinstance(x,str) and bool(x.strip())
def ident(e,j):return f'v700-lr{e:02d}-p2-{j:02d}-q1'
def expected_ids(start,end):return {ident(n,j) for n in range(start,end+1) for j in range(1,26)}
def load_reasons(root):
    m=read(safe_file(root,'manifest.json'))
    check(isinstance(m,dict) and set(m)=={'version','maps'} and m['version']==1 and isinstance(m['maps'],list) and m['maps'],'Bad reasons manifest')
    rows={};next_exam=25
    for d in m['maps']:
        check(isinstance(d,dict) and set(d)=={'file','sha256'},'Bad reason manifest row')
        f=d['file'];match=re.fullmatch(r'part2-lr(2[5-9]|[34]\d|50)-(2[5-9]|[34]\d|50)\.json',f) if isinstance(f,str) else None
        check(match is not None,'Unsafe reason map filename')
        start,end=map(int,match.groups())
        check(start==next_exam and start<=end<=50,'Gap/reorder in declared reason blocks')
        j=parse(raw_hash(root,f,d['sha256']))
        check(isinstance(j,dict) and set(j)=={'schema','hashCanonicalization','entries'} and j['schema']=='ec700-option-reasons-v1' and j['hashCanonicalization']==CANON,'Bad reasons schema '+f)
        entries=j['entries'];check(isinstance(entries,dict) and set(entries)==expected_ids(start,end),'Missing, extra, or partial reason block '+f)
        for k,r in entries.items():
            check(re.fullmatch(ID_PATTERN,k) and isinstance(r,dict) and set(r)==ENTRY_KEYS,'Bad reason entry '+k)
            check(type(r['correct']) is int and 0<=r['correct']<3 and valid_text(r['originalWhy']),'Invalid answer binding '+k)
            check(isinstance(r['reasons'],list) and len(r['reasons'])==3 and all(valid_text(x) and len(x.strip())>10 for x in r['reasons']) and len(set(r['reasons']))==3,'Missing, duplicated or partial reasons '+k)
            check(isinstance(r['optionHashes'],list) and len(r['optionHashes'])==3 and all(isinstance(x,str) and re.fullmatch(r'[a-f0-9]{64}',x) for x in [r['questionHash'],r['optionsHash'],r['whyHash'],*r['optionHashes']]),'Bad hashes '+k)
        rows.update(entries);next_exam=end+1
    return rows,next_exam-1
def select_questions(groups,exam):
    check(isinstance(groups,list),'Wrong lesson structure')
    ids={}
    for g in groups:
        if g.get('exam')!=exam or g.get('part')!=2:continue
        check(g.get('track')=='toeic' and g.get('exam_type')=='LR' and isinstance(g.get('questions'),list) and len(g['questions'])==1,'Part 2 group structure '+exam)
        q=g['questions'][0];k=q.get('id')
        check(isinstance(k,str) and k not in ids and re.fullmatch(ID_PATTERN,k) and k.startswith('v700-'+exam.lower()+'-'),'Bad or duplicate question '+str(k))
        ids[k]=q
    n=int(exam[2:]);check(set(ids)==expected_ids(n,n),'Incomplete original Part 2 '+exam)
    return ids
def verify_question(k,q,r):
    check(q.get('id')==k and q.get('part')==2 and valid_text(q.get('en')) and valid_text(q.get('vi')) and valid_text(q.get('why')),'Invalid original question '+k)
    opts=q.get('options');check(isinstance(opts,list) and len(opts)==3 and all(isinstance(o,dict) and valid_text(o.get('en')) and valid_text(o.get('vi')) for o in opts),'Invalid original options '+k)
    check(type(q.get('correct')) is int and q['correct']==r['correct'],'Answer index changed '+k)
    check(hd({'en':q['en'],'vi':q['vi']})==r['questionHash'],'Question text changed '+k)
    check(hd(opts)==r['optionsHash'] and [hd(o) for o in opts]==r['optionHashes'],'Option content/order changed '+k)
    check(q['why']==r['originalWhy'] and hd(q['why'])==r['whyHash'],'Original explanation changed '+k)
    # Runtime guard tuple uses exact raw strings and ordered bilingual options.
    return {'match':[q['en'],q['vi'],q['correct'],q['why'],[[o['en'],o['vi']] for o in opts]],'reasons':r['reasons']}
def compile_map(site,exam_root,reason_root):
    rows,last=load_reasons(reason_root)
    manifest=read(safe_file(exam_root,'ec50/manifest.json'))
    check(manifest.get('version')==1 and isinstance(manifest.get('exams'),list),'Missing verified exam manifest')
    exams=manifest['exams'];end=24+len(exams)
    check(25<=end<=50 and [e.get('id') for e in exams]==[f'LR{n:02d}' for n in range(25,end+1)],'Released exam IDs must be contiguous LR25 onward')
    check(last>=end,'Reasons do not cover every released LR25–'+str(end)+' Part 2 (no partial publication)')
    cat=safe_file(site,CAT).read_text();m=re.fullmatch(r'window\.EC700ExamBank=(.*);\s*',cat,re.S)
    check(m and parse(m.group(1))['ids']==[f'LR{n:02d}' for n in range(1,end+1)],'Assembled exam catalog does not match source manifest')
    bank=read(safe_file(site,BANK))['lessons'];out={}
    for e in exams:
        exam=e['id'];rel=f'ec50/{exam}.json'
        check(e['lessons']==rel,'Unexpected original lesson path '+exam)
        original=select_questions(parse(raw_hash(exam_root,rel,e['lessonsSha256'])),exam)
        actual=select_questions(bank,exam)
        for k in sorted(original):
            q=original[k];check(canonical(q)==canonical(actual[k]),'Assembled question differs from pinned source '+k)
            out[k]=verify_question(k,q,rows[k])
    check(set(out)==expected_ids(25,end),'Internal map coverage mismatch')
    # Existing immutable revisions use new IDs and native option explanations.
    # Keep them in their current renderer path; do not attach historical base reasons.
    rev=site/'v700/revision-data.js'
    if rev.exists():
        text=safe_file(site,'v700/revision-data.js').read_text().strip();prefix='window.EC700Revisions='
        check(text.startswith(prefix) and text.endswith(';'),'Malformed existing revision registry')
        registry=parse(text[len(prefix):-1])
        for v in registry['revisions']:
            if not re.fullmatch(r'LR(?:2[5-9]|[34]\d|50)',v['exam']) or int(v['exam'][2:])>end:continue
            for patch in v['replacements']:
                g=patch['group']
                if g.get('part')!=2:continue
                q=g['questions'][0];opts=q['options']
                check(q['id'] not in out and len(opts)==3 and all(valid_text(o.get('why')) for o in opts),'Revised Part 2 needs complete native option reasons: '+q['id'])
    raw=(PREFIX+json.dumps(out,ensure_ascii=False,separators=(',',':')).replace('\u2028','\\u2028').replace('\u2029','\\u2029')+';\n').encode()
    return raw,end
FUNCTION='''// Part 2 individual reasons: exact-match overlay only, never mutate questions or history.
function individualOptionReasons(x,q){
 if(!submitted||mode!=='questions'||x.part!==2)return null;
 const all=window.EC700OptionReasons;
 if(!all||!Object.prototype.hasOwnProperty.call(all,q.id))return null;
 const row=all[q.id],opts=q.options;
 if(!row||!Array.isArray(opts)||opts.length!==3||!Array.isArray(row.match)||!Array.isArray(row.reasons)||row.reasons.length!==3||!row.reasons.every(r=>typeof r==='string'&&r.trim()))return null;
 const match=[q.en,q.vi,q.correct,q.why,opts.map(o=>[o.en,o.vi])];
 if(!Number.isInteger(q.correct)||q.correct<0||q.correct>=opts.length||JSON.stringify(match)!==JSON.stringify(row.match))return null;
 return '<div class="v700-option-reasons"><h4>Vì sao từng lựa chọn đúng hoặc sai?</h4>'+row.reasons.map((r,j)=>'<p><b>'+String.fromCharCode(65+j)+'. '+(q.correct===j?'Đúng':'Sai')+':</b> '+E(r)+'</p>').join('')+'</div>';
}
function optionReasonsUI(x,q){
 return individualOptionReasons(x,q)??q.options.map((o,j)=>o.why?'<p><b>'+String.fromCharCode(65+j)+'.</b> '+E(o.why)+'</p>':'').join('');
}
'''
ANCHOR="function questionUI(x,q,i){"
OLD="+evidence(q,x)+q.options.map((o,j)=>o.why?'<p><b>'+String.fromCharCode(65+j)+'.</b> '+E(o.why)+'</p>':'').join('')+"
NEW="+evidence(q,x)+optionReasonsUI(x,q)+"
def patch_app(src):
    if FUNCTION in src:
        check(src.count(FUNCTION)==1 and src.count(NEW)==1 and OLD not in src,'Malformed prior overlay patch')
        return src
    check(src.count(ANCHOR)==1 and src.count(OLD)==1 and 'individualOptionReasons' not in src,'Unexpected practice renderer anchor')
    return src.replace(ANCHOR,FUNCTION+ANCHOR).replace(OLD,NEW)
def patch_html(txt,mapsha,appsha):
    marker='<script defer src="v700-app.js?v='
    txt,n=re.subn(r'<script defer src="\.\./v700/part2-option-reasons\.js\?v=[a-f0-9]{12}"></script>','',txt)
    check(n<=1 and 'part2-option-reasons.js' not in txt,'Unexpected reason script entry')
    chk=re.compile(r'<script defer src="v700-app\.js\?v=[A-Za-z0-9-]+"></script>')
    check(len(chk.findall(txt))==1,'Missing or duplicate study script')
    return chk.sub('<script defer src="../v700/part2-option-reasons.js?v='+mapsha[:12]+'"></script>'+marker+appsha[:12]+'"></script>',txt)
def atomic_write(path,data):
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
        tmp.write(data);tmp.flush();name=tmp.name
    os.chmod(name,0o644);os.replace(name,path)
def install(site,exam_root=SOURCE,reason_root=None):
    reason_root=reason_root or exam_root/'option-reasons'
    raw,end=compile_map(site,exam_root,reason_root)
    app=patch_app(safe_file(site,APP).read_text()).encode()
    html=patch_html(safe_file(site,HTML).read_text(),digest(raw),digest(app)).encode()
    # All validations and patch anchors checked before any output; only three public files written.
    old=site/PUBLIC
    if old.exists():
        previous=old.read_text().strip()
        check(previous.startswith(PREFIX) and previous.endswith(';'),'Invalid previous generated overlay')
        prior=parse(previous[len(PREFIX):-1]);current=parse(raw.decode().strip()[len(PREFIX):-1])
        check(all(current.get(k)==v for k,v in prior.items()),'Prior reason binding cannot be rewritten or dropped in append-only release')
    for key,b in [(PUBLIC,raw),(APP,app),(HTML,html)]:atomic_write(site/key,b)
    print(f'Installed {(end-24)*25} Part 2 questions; {(end-24)*75} individual reasons, complete LR25–LR{end}; map sha256={digest(raw)}')
    return end
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('--exam-root',type=Path,default=SOURCE);p.add_argument('--reason-root',type=Path)
    a=p.parse_args();install(a.site,a.exam_root,a.reason_root)
