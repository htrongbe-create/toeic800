"""Index existing authored bilingual vocabulary only. No guessed translations."""
from pathlib import Path
import argparse,json,collections,re,unicodedata,hashlib,subprocess,sys,posixpath
VERS=(240,260,280,300,320,340,360,400,450,500,550,600)
def text(x):return x.strip() if isinstance(x,str) else ''
def norm(x):return re.sub(r'\s+',' ',unicodedata.normalize('NFKC',text(x)).lower().replace('’',"'").replace('‘',"'").replace('–','-').replace('‑','-')).strip()
def normpos(x):return re.sub(r'[.\s]+','',norm(x))
def compact(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def hash_(bytes_):return hashlib.sha256(bytes_).hexdigest()
def add_unique(arr,v):
    if v not in arr:arr.append(v)
def pairlist(v):
    if isinstance(v,list):
        return [[text(x[0]),text(x[1]) if len(x)>1 else ''] if isinstance(x,(list,tuple)) and x else [text(x),''] for x in v if (isinstance(x,(list,tuple)) and x and text(x[0])) or text(x)]
    if not text(v):return []
    # Only authored EN–VI separators; preserve unpaired text and meaning punctuation.
    parts=re.split(r';\s*(?=[^;]*\s+[—–]\s+|[^;]*\s+→\s+)',v.strip())
    out=[]
    for p in parts:
        a=re.split(r'\s+[—–]\s+|\s+→\s+',p,maxsplit=1)
        if text(a[0]):out.append([text(a[0]),text(a[1]) if len(a)>1 else ''])
    return out
def clean_term(term):
    # Existing annotation such as 'arrangement (n.)' is a form/POS label, not lexical spelling.
    return re.sub(r'\s*\((?:(?:n|v|adj|adv|prep|det|pron|conj|pl|plural)\.?)(?:\s+(?:plural|phrase))?(?:\s*/\s*(?:n|v|adj|adv)\.?)?\)\s*$','',term,flags=re.I).strip()
def phonetic_audio(path,base):
    if not text(path) or '://' in path or '?' in path or '#' in path or '\\' in path:return None
    p=posixpath.normpath(posixpath.join(base,path))
    if not re.fullmatch(r'[A-Za-z0-9_./-]+\.mp3',p) or p.startswith('../') or p.startswith('/'):return None
    return p
class Index:
 def __init__(self,root):
    self.root=root;self.entries={};self.source=collections.Counter();self.exam=collections.Counter();self.direct=0;self.related=0;self.bad=[];self.files={};self.courseDays=set();self.direct_keys=set();self.untranslated=[];self.skill_lines=collections.defaultdict(list)
 def read(self,rel):
    p=self.root/rel
    if not p.is_file():raise ValueError('Missing required vocabulary source '+rel)
    raw=p.read_bytes();self.files[rel]=hash_(raw);return raw.decode('utf-8-sig')
 def json(self,rel):return json.loads(self.read(rel))
 def js(self,rel,anchor):
    raw=self.read(rel)
    if anchor not in raw:raise ValueError('Missing source anchor '+rel)
    return json.JSONDecoder().raw_decode(raw.split(anchor,1)[1].lstrip())[0]
 def enrich(self,rel):
    raw=self.read(rel);a=raw.split('const supplements=',1)[1].split('\nconst norm=',1)[0].strip().rstrip(';')
    # Evaluate the static object literal only; no application code or network.
    out=subprocess.check_output(['node','-e','const vm=require("node:vm"),fs=require("node:fs");const a=fs.readFileSync(0,"utf8");console.log(JSON.stringify(vm.runInNewContext("("+a+")",{}, {timeout:1000})));'],input=a,text=True)
    manual=[dict(v,term=k) for k,v in json.loads(out).items()]
    own=json.JSONDecoder().raw_decode(raw.split('const ownerBank=',1)[1].lstrip())[0]
    return manual+own
 def row(self,r,ref,scope,form='term',audioBase='',relations=True,course=None):
    if isinstance(r,list):
        r={'term':r[0] if r else '', 'vi':r[1] if len(r)>1 else '', 'coll':[[r[2],'']] if len(r)>2 and text(r[2]) else []}
    if not isinstance(r,dict):self.bad.append((ref,'not structured row'));return
    term=text(r.get(form));vi=text(r.get('vi') or r.get('meaning'))
    if not term or not vi or not re.search(r'[A-Za-z]',term):
        self.bad.append((ref,'no authored bilingual term/definition'));
        if term and not vi:self.untranslated.append((norm(clean_term(term)),ref))
        return
    self.direct+=1;self.source[scope]+=1
    if scope.startswith('LR'):self.exam[scope]+=1
    self.direct_keys.add(norm(clean_term(term)))
    example=text(r.get('en') if form=='term' else r.get('example'))
    exampleVi=text(r.get('exampleVi'))
    if form=='en' and not example:example=text(r.get('example'))
    pairs={a:pairlist(r.get(a) or r.get(b)) for a,b in [('coll','collocations'),('syn','synonyms'),('ant','antonyms'),('family','family')]}
    if text(r.get('phrase')):add_unique(pairs['coll'],[text(r['phrase']),''])
    ent=self.get(term,vi,text(r.get('pos')),ref,scope)
    for name in ('ipa','ipaUS','ipaUK','level'):
        if text(r.get(name)):add_unique(ent.setdefault(name,[]),text(r[name]))
    if example or exampleVi:
        add_unique(ent.setdefault('examples',[]),[example,exampleVi,text(r.get('exampleFocus'))])
    for name,ps in pairs.items():
        for p in ps:
            add_unique(ent.setdefault(name,[]),p)
            if relations and p[1] and re.search(r'[A-Za-z]',p[0]):
                # Explicit relationship translation is known; no invented part of speech or sense details.
                self.related+=1;self.get(p[0],p[1],'',ref+' · '+{'coll':'cụm từ','syn':'từ gần nghĩa','ant':'từ trái nghĩa','family':'họ từ'}[name]+' của '+term,scope)
    for name in ('audioUS','audioUK','audio'):
        x=phonetic_audio(r.get(name),audioBase)
        if x:add_unique(ent.setdefault('audio',{}).setdefault(name,[]),x)
    if course:
        for day in course:add_unique(ent.setdefault('course',[]),day);self.courseDays.add(day)
 def get(self,term,vi,pos,ref,scope):
    key=norm(clean_term(term))
    if key not in self.entries:self.entries[key]={'key':key,'terms':[],'senses':{}}
    e=self.entries[key];add_unique(e['terms'],term)
    # Never replace existing definitions. Merge only same term + POS + meaning;
    # unknown POS remains separate from an explicitly typed sense.
    sk=normpos(pos)+'\0'+norm(vi)
    if sk not in e['senses']:e['senses'][sk]={'vi':vi,'pos':pos,'refs':[],'scopes':[]}
    s=e['senses'][sk];add_unique(s['refs'],ref);add_unique(s['scopes'],scope)
    if vi!=s['vi']:add_unique(s.setdefault('viVariants',[]),vi)
    if pos!=s['pos']:add_unique(s.setdefault('posVariants',[]),pos)
    return s
 def groups(self,groups,label):
    for g in groups:
        if not isinstance(g,dict):continue
        exam=g.get('exam');scope=exam if g.get('exam_type')=='LR' and isinstance(exam,str) and re.fullmatch(r'LR\d{2}',exam) else ('Kỹ năng' if g.get('exam_type') in ('S','W') or g.get('kind') in ('speaking','writing') else 'Bài luyện')
        ref=f"{label} · {exam+' · ' if exam else ''}{'Part '+str(g['part'])+' · ' if g.get('part') else ''}{g.get('id') or g.get('title') or ''}"
        for r in g.get('vocab',[]):self.row(r,ref,scope,'en','v240')
        for q in g.get('questions',[]):
            for r in q.get('vocab',[]):self.row(r,ref+' · '+text(q.get('id')),scope,'en','v240')
        skill='Nói' if g.get('exam_type')=='S' or g.get('kind')=='speaking' else 'Viết' if g.get('exam_type')=='W' or g.get('kind')=='writing' else None
        if skill:
            lines=[g.get(k,'') for k in ('prompt','model','readAloud','photoDescription','groupIntro')]
            lines.extend(x.get('en','') for x in g.get('source',[]) if isinstance(x,dict));lines.extend(g.get('requiredWords',[]) or [])
            self.skill_lines[skill].extend(x for x in lines if isinstance(x,str))
 def build(self):
    lex=self.js('study-v25.js','const lex=')
    d=self.js('compass-v27-data.js','window.EC27_DATA=')
    plans=self.json('v80-course.json')['plans'];keys=d['vocabKeys'];assert len(plans)==120
    # Actual course references align with the immutable original vocabKeys index.
    assert all(lex[i]['term']==k for i,k in enumerate(keys))
    by=collections.defaultdict(list)
    for p in plans:
        for i in p['vocab']:
            assert type(i)==int and 0<=i<len(keys);by[i].append(p['day'])
    for i,r in enumerate(lex):self.row(r,f'Kho gốc V25 · mục {i+1}','Kho gốc',course=by[i])
    for r in d['phrases']:self.row(r,'V27 · Cụm từ giao tiếp','Giao tiếp')
    for group in d['tech']:
        for r in group.get('vocab',[]):self.row(r,'V27 · Kỹ thuật · '+group['title']+' · '+text(r.get('id')),'Kỹ thuật')
    for lesson in d['sounds']:
        for r in lesson.get('existing',[]):self.row(r,'V27 · Phát âm · '+lesson['id'],'Phát âm','en')
    for v in VERS:
        raw=self.read(f'v{v}/vocab-data.js')
        anchor='window.EC240Vocabulary=' if v==240 else '.concat('
        entries=json.JSONDecoder().raw_decode(raw.split(anchor,1)[1].lstrip())[0]
        for i,r in enumerate(entries):self.row(r,f'V{v} · Từ điển chi tiết · {i+1}','Từ điển chi tiết',audioBase='v240')
    for i,r in enumerate(self.enrich('v700/vocab-enrichment.js')):self.row(r,'V700 · Bổ sung nghĩa đã biên soạn · '+str(i+1),'Từ điển chi tiết')
    bank=self.json('v86/v86-toeic.json')
    self.groups(bank['lessons'],'Kho V86')
    for rel in ['v100/bank.json']+[f'v{v}/{kind}-bank.json' for v in (120,150,180,200) for kind in ('practice','studio')]:
        self.groups(self.json(rel)['groups'],rel)
    # Existing immutable revisions are indexed as their own source references.
    rev=self.root/'v700/revision-data.js'
    if rev.is_file():
        for v in self.js('v700/revision-data.js','window.EC700Revisions=')['revisions']:
            self.groups([r['group'] for r in v['replacements']],f"Bản sửa {v['exam']} · {v['id']}")
    for g in self.js('v700/mini-listening-data.js','window.MINI_LISTENING ='):
        for r in g.get('vocab',[]):self.row(r,'V700 · Nghe nhanh · '+g['id'],'Kỹ năng')
    raw=self.read('v700/mini-reading.html');anchor='<script type="application/json" id="dataset">'
    mini=json.JSONDecoder().raw_decode(raw.split(anchor,1)[1].lstrip())[0]
    for q in mini['questions']:
        for r in q.get('vocab',[]):self.row(r,'V700 · Đọc nhanh · '+q['id'],'Kỹ năng','word')
    # Hand-authored common TOEIC and word-family forms. Never infer POS for
    # unmatched existing senses. Keep the source separate from the SRS deck.
    supplement=Path(__file__).with_name('vocab-word-families.json').read_bytes()
    self.files['v700/vocab-word-families.json']=hash_(supplement)
    for i,r in enumerate(json.loads(supplement)):
        assert r.get('term') and r.get('vi') and r.get('pos'),r
        self.row(r,f'V700 · Từ loại và họ từ bổ sung · {i+1}','Từ điển chi tiết',relations=False)
    # Require complete current published LR bank and actual catalog alignment.
    cat=self.js('v700/exam-bank.js','window.EC700ExamBank=')
    exams=cat['ids'];assert exams==[f'LR{i:02d}' for i in range(1,len(exams)+1)]
    # Some older exams have no separately authored glossary. Link already-known
    # terms/phrases to exact occurrences, without inventing contextual translations.
    # This links the headword, never asserts a particular sense in the exam.
    def toks(t):
        return re.findall(r"[a-z0-9]+(?:'[a-z]+)?",norm(t))
    tokenkeys=collections.defaultdict(list)
    for k in self.entries:
        t=tuple(toks(k))
        if t and len(t)<=12:tokenkeys[t].append(k)
    lens=sorted({len(t) for t in tokenkeys});byexam=collections.defaultdict(set);byskills=collections.defaultdict(set)
    def match_lines(lines,out):
        for line in lines:
            t=toks(line)
            for n in lens:
                if n>len(t):break
                for j in range(len(t)-n+1):
                    for k in tokenkeys.get(tuple(t[j:j+n]),[]):out.add(k)
    grouped=collections.Counter()
    for g in bank['lessons']:
        exam=g.get('exam')
        if g.get('exam_type')!='LR' or exam not in exams:continue
        grouped[exam]+=1
        lines=[s.get('en','') for s in g.get('source',[])]
        for q in g.get('questions',[]):
            lines.append(q.get('en',''));lines.extend(o.get('en','') for o in q.get('options',[]))
        match_lines(lines,byexam[exam])
    assert all(grouped[e]==103 for e in exams),'Missing original released exam groups'
    for exam in exams:
        for k in byexam[exam]:self.entries[k].setdefault('seenIn',[]).append(exam)
    for skill,lines in self.skill_lines.items():
        match_lines(lines,byskills[skill])
        for k in byskills[skill]:self.entries[k].setdefault('seenSkills',[]).append(skill)
    for k,ref in self.untranslated:
        if k in self.entries:add_unique(self.entries[k].setdefault('untranslatedRefs',[]),ref)
    rows=[]
    for k,e in sorted(self.entries.items()):
        senses=list(e['senses'].values())
        # A relationship row with no POS can merge into exactly one matching
        # typed meaning; preserve all evidence and metadata, do not choose when ambiguous.
        for unknown in list(senses):
            if normpos(unknown['pos']):continue
            targets=[x for x in senses if normpos(x['pos']) and norm(x['vi'])==norm(unknown['vi'])]
            if len(targets)!=1:continue
            target=targets[0]
            if unknown['vi']!=target['vi']:add_unique(target.setdefault('viVariants',[]),unknown['vi'])
            for key,val in unknown.items():
                if key in ('vi','pos'):continue
                if isinstance(val,list):
                    for item in val:add_unique(target.setdefault(key,[]),item)
                elif key=='audio':
                    for field,links in val.items():
                        for link in links:add_unique(target.setdefault('audio',{}).setdefault(field,[]),link)
            senses.remove(unknown)
        # Rich known meanings first; related/untyped entries do not overwrite original.
        senses.sort(key=lambda x:(not bool(x['pos']),not bool(x.get('examples')),not bool(x.get('ipa')),x['vi']))
        rows.append({'key':k,'terms':e['terms'],'senses':senses,**{k:e[k] for k in ('seenIn','seenSkills','untranslatedRefs') if e.get(k)}})
    n=sum(len(x['senses']) for x in rows)
    stats={'headwords':len(rows),'senses':n,'directHeadwords':len(self.direct_keys),'directMentions':self.direct,'relatedMentions':self.related,'sourceCounts':dict(self.source),'examCounts':{e:self.exam[e] for e in exams},'examMatchedHeadwords':{e:len(byexam[e]) for e in exams},'examsWithoutAuthoredGlossary':[e for e in exams if not self.exam[e]],'skillMatchedHeadwords':{k:len(v) for k,v in byskills.items()},'releasedExams':len(exams),'courseDays':len(self.courseDays),'sourceFiles':dict(sorted(self.files.items())),'excludedInvalidRows':self.bad}
    return {'schema':1,'stats':stats,'entries':rows}
def build(site):
    return Index(site).build()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('output',type=Path);a=p.parse_args();data=build(a.site)
 raw=(compact(data)+'\n').encode();a.output.write_bytes(raw)
 print('Index bytes',len(raw),'sha256',hash_(raw));print(json.dumps(data['stats'],ensure_ascii=False,indent=2))
