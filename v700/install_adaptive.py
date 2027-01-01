"""Install the V700 adaptive diagnostics overlay from the assembled real LR bank.
No changes to the bank, audio, legacy strict results, scoring or storage format.
Run after install_ec50.py and the vocabulary/grammar overlays.
"""
import argparse, hashlib, json, re, shutil
from collections import defaultdict
from pathlib import Path
SRC=Path(__file__).resolve().parent
PART_COUNTS={1:6,2:25,3:39,4:30,5:30,6:16,7:54}
ASSETS=('adaptive-study.html','adaptive-study.js','adaptive-study.css')
PUBLIC_ADDED={f'v700/{x}' for x in (*ASSETS,'adaptive-index.json')}
PUBLIC_CHANGED={'v700/app.js','v700/index.html','v700/grammar-practice.js','v700/grammar-practice.html'}
# Same explicit Part 5 grouping as grammar-practice.js. Do not infer a grammar
# category from a question stem or a vague label.
GRAMMAR=[
 ('Từ loại',r'^(Từ loại|Dạng từ)'),
 ('Từ vựng',r'^(Từ vựng|Cụm từ|Collocation|Ngữ nghĩa|So sánh ngữ nghĩa|Thành ngữ)'),
 ('Giới từ',r'^(Giới từ|Cụm giới từ|Cấu trúc despite)'),
 ('Mệnh đề quan hệ',r'^(Mệnh đề quan hệ|Đại từ quan hệ|Rút gọn quan hệ)'),
 ('Liên từ',r'^(Liên từ|Từ nối|Cặp liên từ|Trạng từ liên kết)'),
 ('Thì',r'^Thì'),('Bị động',r'^(Bị động|Động từ bị động|Thể bị động)'),
 ('Đại từ',r'^(Đại từ|Tính từ sở hữu)'),('So sánh',r'^So sánh'),
 ('Điều kiện',r'^(Điều kiện|Câu điều kiện)'),
 ('Hòa hợp',r'^(Hòa hợp|Chủ vị|Số ít số nhiều)'),
 ('Cụm danh từ',r'^(Cụm danh từ|Danh từ số nhiều|Danh từ|Lượng từ|Định lượng|Từ chỉ lượng|Số lượng)'),
 ('Cụm động từ',r'^Cụm động từ'),
 ('Động từ',r'^(Động từ|Danh động từ|V-ing|Cấu trúc động từ)'),
 ('Mạo từ',r'^(Mạo từ|Định từ)'),('Tính từ',r'^(Tính từ|Cụm tính từ)'),
 ('Trạng từ',r'^(Trạng từ|Phó từ|Cụm trạng từ)'),
 ('Phân từ',r'^(Phân từ|Mệnh đề rút gọn|Rút gọn mệnh đề)'),
 ('Đảo ngữ',r'^Đảo ngữ'),('Song song',r'^(Song song|Cấu trúc song song)'),
 ('Mệnh đề',r'^Mệnh đề'),('Cấu trúc',r'^(Cấu trúc|Trật tự từ|Bổ ngữ)'),
]
GENERIC={'photographs','mô tả ảnh','question-response','hỏi đáp','conversations','hội thoại','talks','bài nói','hoàn thành đoạn','text completion','đọc hiểu','single passage','multiple passages','reading','listening','ngữ pháp/từ vựng'}
def topic(g):
    t=str(g.get('topic') or '').strip()
    if g['part']==5:
        if t in ('','Hoàn thành câu','Ngữ pháp & từ vựng'): return 'Hỗn hợp'
        return next((name for name,pattern in GRAMMAR if re.search(pattern,t,re.I)),t)
    return '' if not t or t.casefold() in GENERIC else t
def ids(g):
    return [g['id'],*[q['id'] for q in g['questions']],*[s['id'] for s in g['source']]]
def row(g,group,start):
    p=g['part'];qid=[]
    for i,q in enumerate(g['questions']):
        o=len(q['options'])
        assert q['part']==p and o==(3 if p==2 else 4) and type(q['correct']) is int and 0<=q['correct']<o
        qid.append([q['id'],q['correct'],o,start+i+1])
    return [g['id'],p,group,topic(g),qid,[s['id'] for s in g['source']]]
def unique(a): return len(a)==len(set(a))
def build(site):
    bankfile=site/'v86/v86-toeic.json'
    revfile=site/'v700/revision-data.js'
    raw=bankfile.read_bytes()
    bank=json.loads(raw)['lessons']
    groups=defaultdict(list)
    for g in bank:
        if g.get('track')=='toeic' and g.get('exam_type')=='LR':
            assert re.fullmatch(r'LR[0-9]{2}',g['exam'])
            groups[g['exam']].append(g)
    exam_ids=sorted(groups)
    assert exam_ids==[f'LR{i:02d}' for i in range(1,51)],exam_ids
    allids=[i for gs in groups.values() for g in gs for i in ids(g)]
    assert unique(allids)
    used=set(allids);manifest={};base_anchor={}
    for exam in exam_ids:
        count=defaultdict(int);parts=defaultdict(int);result=[];num=0
        assert [g['part'] for g in groups[exam]]==sorted(g['part'] for g in groups[exam]),exam
        for g in groups[exam]:
            p=g['part'];count[p]+=1;parts[p]+=len(g['questions'])
            r=row(g,count[p],num);num+=len(g['questions']);base_anchor[g['id']]=(exam,len(result),g,r)
            result.append(r)
        assert dict(parts)==PART_COUNTS and num==200
        manifest[exam]={'active':'base','base':result,'revisions':{}}
    revraw=revfile.read_bytes()
    rev=json.loads(revraw.decode('utf-8').split('window.EC700Revisions=',1)[1].strip().removesuffix(';'))
    assert rev['schema']==1
    latest={}
    for v in rev['revisions']:
        exam=v['exam'];item=manifest[exam];parent=v['parent'];assert item['active']==parent and re.fullmatch(r'r[1-9][0-9]*',v['id'])
        replacement=[]
        for p in v['replacements']:
            ex,i,old,b=base_anchor[p['baseGroupId']];assert ex==exam
            g=p['group'];previous=latest.get(p['baseGroupId'],old);assert previous['id']==p['replacesId']
            assert g['exam']==exam and g['part']==old['part'] and len(g['questions'])==len(old['questions']) and len(g['source'])==len(old['source'])
            ident=ids(g);assert unique(ident) and not (used&set(ident));used.update(ident)
            replacement.append([i,row(g,b[2],b[4][0][3]-1)])
            latest[p['baseGroupId']]=g
        assert unique([x[0] for x in replacement]) and replacement
        item['revisions'][v['id']]={'parent':parent,'replace':replacement}
        item['active']=v['id']
    return {'schema':1,'exams':manifest,'bankSha':hashlib.sha256(raw).hexdigest(),'revisionSha':hashlib.sha256(revraw).hexdigest(),'questions':50*200}
def once(s,a,b):
    if b in s:
        assert s.count(b)==1,(b,'duplicate patch')
        return s
    assert s.count(a)==1,(a,s.count(a))
    return s.replace(a,b,1)
def patch_app(s):
    a='[450,550,650,750,850,900,950,990]';b='[450,550,650,750,800,850,900,950,990]'
    if a in s:
        assert s.count(a)==2
        s=s.replace(a,b)
    assert s.count(b)==2
    s=once(s,'Mục tiêu tự chọn, không phải điểm dự đoán. Dùng chẩn đoán V600 để xác định phần cần tập trung.','Mục tiêu tự chọn, không phải điểm dự đoán. Lộ trình cá nhân dùng kết quả đã lưu, ưu tiên phần còn yếu.')
    s=once(s,"${action('diagnostics-550','Chẩn đoán điểm yếu','primary')}","<a class=\"primary\" href=\"adaptive-study.html\">Phân tích lỗi &amp; lộ trình →</a>${action('diagnostics-550','Chẩn đoán chi tiết V600')}")
    s=once(s,"${action('diagnostics-550','Phân tích kết quả','primary')}","<div class=\"actions\"><a class=\"primary\" href=\"adaptive-study.html?source=strict\">Phân tích đề đã làm →</a>${action('diagnostics-550','Chẩn đoán V600')}</div>")
    s=once(s,"${action('diagnostics-550','Chẩn đoán 7 ngày','primary')}","<div class=\"actions\"><a class=\"primary\" href=\"adaptive-study.html#plan\">Lộ trình cá nhân 7 ngày →</a>${action('diagnostics-550','Chẩn đoán V600')}</div>")
    return s
def patch_grammar(s):
    anchor=" $('topic').onchange=filters;$('filter').onchange=filters;"
    extra=" // V700 adaptive deep links: only accept options actually in the current bank.\n const route=new URLSearchParams(location.search),requestedTopic=route.get('topic'),requestedFilter=route.get('filter');if([...$('topic').options].some(o=>o.value===requestedTopic))$('topic').value=requestedTopic;if([...$('filter').options].some(o=>o.value===requestedFilter))$('filter').value=requestedFilter;\n"+anchor
    return once(s,anchor,extra)
def pin(html,script,src):
    h=hashlib.sha256(src.encode()).hexdigest()[:12]
    pattern=r'(<script\s+defer\s+src="'+re.escape(script)+r')(?:\?v=[A-Za-z0-9_-]+)?("></script>)'
    html,n=re.subn(pattern,lambda m:m[1]+'?v=adaptive-'+h+m[2],html)
    assert n==1,script
    return html
def install(site):
    root=site/'v700'
    assert root.is_dir()
    index=build(site)
    app=patch_app((root/'app.js').read_text())
    grammar=patch_grammar((root/'grammar-practice.js').read_text())
    html=pin((root/'index.html').read_text(),'app.js',app)
    gh=pin((root/'grammar-practice.html').read_text(),'grammar-practice.js',grammar)
    for name in ASSETS:
        assert (SRC/name).is_file()
        shutil.copyfile(SRC/name,root/name)
    (root/'adaptive-index.json').write_text(json.dumps(index,ensure_ascii=False,separators=(',',':'))+'\n')
    for name,s in [('app.js',app),('index.html',html),('grammar-practice.js',grammar),('grammar-practice.html',gh)]:(root/name).write_text(s)
    print('Installed adaptive analysis: 50 exams, 10,000 base questions, '+str(sum(len(x['revisions']) for x in index['exams'].values()))+' revision slots; compact metadata '+str((root/'adaptive-index.json').stat().st_size)+' bytes.')
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('site',type=Path)
    install(parser.parse_args().site)

