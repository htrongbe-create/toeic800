"""Extract licensed, single-word EN–VI Wiktionary entries into small local gzip shards.
Data source: viwiktionary 2026-12-02, Wiktextract 859b685/76598f8 via Kaikki.
No remote API used in the study application; source text remains attributed.
"""
from pathlib import Path
from collections import defaultdict,Counter
import argparse,gzip,hashlib,json,re,unicodedata,string
SRC_SHA='6b25aeaf710bb39f8f2a9bf70749ce045308c6788dbcd75b263719123f4f93c0'
SOURCE='https://kaikki.org/viwiktionary/raw-wiktextract-data.jsonl.gz'
POS={'noun':'n','verb':'v','adj':'adj','adv':'adv','intj':'intj','pron':'pron','det':'det','article':'art','prep':'prep','conj':'conj','num':'num'}
WORD=re.compile(r"[a-z]+(?:[-'][a-z]+)*\Z")
def norm(v):return unicodedata.normalize('NFKC',v).lower().replace('’',"'").strip()
def clean(v):
    s=' '.join(v.split()).strip()
    if not s or len(s)>1200 or '{{' in s or '[[' in s or '<ref' in s:return ''
    return s
# Original, learner-friendly primary definitions for greetings and other very
# common words; keep source glosses as additional senses.
BASICS={
 'hi':{'intj':['Xin chào!; chào bạn! (thân mật)']},
 'hello':{'intj':['Xin chào! (lời chào khi gặp hoặc nghe điện thoại)']},
 'hey':{'intj':['Chào!; này! (gọi để gây chú ý)']},
 'goodbye':{'intj':['Tạm biệt!']},
 'thanks':{'intj':['Cảm ơn!'], 'n':['Lời cảm ơn']},
 'please':{'adv':['Xin vui lòng; làm ơn'], 'v':['Làm hài lòng']},
 'yes':{'adv':['Vâng; có; đúng'], 'intj':['Vâng!; đúng rồi!']},
 'no':{'adv':['Không'], 'det':['Không có; không một'], 'intj':['Không!']},
 'okay':{'adj':['Ổn; được'], 'adv':['Một cách ổn thỏa'], 'intj':['Được rồi!']},
 'night':{'n':['Đêm; ban đêm']},
 'apple':{'n':['Quả táo']},
 'dog':{'n':['Chó; con chó']},
 'cat':{'n':['Mèo; con mèo']},
 'happy':{'adj':['Vui vẻ; hạnh phúc; hài lòng']},
 'sad':{'adj':['Buồn; đau buồn']},
 'red':{'adj':['Đỏ; màu đỏ'], 'n':['Màu đỏ']},
 'blue':{'adj':['Xanh dương; buồn bã'], 'n':['Màu xanh dương']},
 'green':{'adj':['Xanh lá; thân thiện với môi trường'], 'n':['Màu xanh lá']},
 'several':{'det':['Vài; một số (nhiều hơn hai nhưng không nhiều)']},
 'customer':{'n':['Khách hàng']},
 'wait':{'v':['Chờ; đợi'], 'n':['Sự chờ đợi; thời gian chờ']},
 'counter':{'n':['Quầy giao dịch; quầy thu ngân; bộ đếm'], 'v':['Phản bác; chống lại'], 'adj':['Trái ngược'], 'adv':['Ngược lại']},
 'woman':{'n':['Người phụ nữ']},
 'slide':{'v':['Trượt; đẩy trượt'], 'n':['Trang chiếu; cầu trượt; sự trượt']},
 'workshop':{'n':['Hội thảo thực hành; buổi tập huấn; xưởng']},
 'removal':{'n':['Sự loại bỏ; việc tháo hoặc di dời']},
}
BASIC_IPA={'hi':'/haɪ/','hello':'/həˈloʊ/','hey':'/heɪ/','goodbye':'/ˌɡʊdˈbaɪ/','thanks':'/θæŋks/','please':'/pliːz/','yes':'/jes/','no':'/noʊ/','okay':'/ˌoʊˈkeɪ/','night':'/naɪt/','apple':'/ˈæpəl/','dog':'/dɔːɡ/','cat':'/kæt/','happy':'/ˈhæpi/','sad':'/sæd/','red':'/red/','blue':'/bluː/','green':'/ɡriːn/','several':'/ˈsevərəl/','customer':'/ˈkʌstəmər/','wait':'/weɪt/','counter':'/ˈkaʊntər/','woman':'/ˈwʊmən/','slide':'/slaɪd/','workshop':'/ˈwɜːrkʃɑːp/','removal':'/rɪˈmuːvəl/'}
def pack(data,outdir):
    outdir.mkdir(parents=True,exist_ok=True)
    manifests={}
    counts=Counter();total_senses=0
    for letter in string.ascii_lowercase:
        shard={}
        for k in sorted(x for x in data if x.startswith(letter)):
            ipa,groups=data[k]
            rows=[]
            for pos,(defs,refs) in groups.items():
                if defs or refs:
                    rows.append([pos,defs,refs])
                    counts[pos]+=1;total_senses+=len(defs)
            if rows:shard[k]=[ipa,rows]
        raw=json.dumps(shard,ensure_ascii=False,separators=(',',':')).encode()+b'\n'
        buf=gzip.compress(raw,compresslevel=9,mtime=0)
        file=letter+'.bin';(outdir/file).write_bytes(buf)
        manifests[letter]={'file':file,'sha256':hashlib.sha256(buf).hexdigest(),'bytes':len(buf),'rawBytes':len(raw),'words':len(shard)}
    meta={'schema':1,'source':'Wiktionary tiếng Việt / Kaikki / Wiktextract','license':'CC BY-SA 4.0','dump':'2026-12-02','extract':'2026-12-19','sourceURL':SOURCE,'sourceSHA256':SRC_SHA,'count':sum(x['words'] for x in manifests.values()),'senses':total_senses,'posCounts':dict(counts),'shards':manifests,'changes':'Single-token English entries, valid glosses and explicit form references; normalized format, duplicate senses removed, selected common definitions augmented editorially. No audio from Wiktionary.'}
    (outdir/'manifest.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    return meta
def build(src,outdir):
    assert hashlib.sha256(src.read_bytes()).hexdigest()==SRC_SHA
    data={}
    def group(k,pos):
        item=data.setdefault(k,['',{}])
        return item,item[1].setdefault(pos,[[],[]])
    for word,groups in BASICS.items():
        for pos,defs in groups.items():group(word,pos)[1][0].extend(defs)
    with gzip.open(src,'rt',encoding='utf-8') as f:
        for line in f:
            x=json.loads(line)
            if x.get('lang_code')!='en' or x.get('pos') not in POS:continue
            word=norm(x.get('word',''))
            if not WORD.fullmatch(word) or len(word)>80:continue
            pos=POS[x['pos']]
            item,(defs,refs)=group(word,pos)
            for sense in x.get('senses',[]):
                if 'no-gloss' in sense.get('tags',[]):continue
                # Preserve the sense order and leaf meaning; explicitly marked
                # offensive/obsolete meanings are not the default learner gloss.
                labels=[k for k in sense.get('tags',[]) if k in ('dated','archaic','obsolete','slang','offensive','vulgar','derogatory')]
                vi_tags={'dated':'cách dùng cũ','archaic':'cổ','obsolete':'lỗi thời','slang':'tiếng lóng','offensive':'có thể xúc phạm','vulgar':'thô tục','derogatory':'miệt thị'}
                gl=[clean(y) for y in sense.get('glosses',[]) if isinstance(y,str)]
                gl=[g for g in gl if g]
                if gl:
                    g=gl[-1]
                    # In gloss hierarchies keep parent context, but avoid duplication.
                    if len(gl)>1 and gl[-2] not in g and len(gl[-2])+len(g)<500:g=gl[-2]+' — '+g
                    if labels:g='('+', '.join(vi_tags[z] for z in labels)+') '+g
                    if g.casefold() not in {d.casefold() for d in defs}:defs.append(g)
                    # Some older Wiktionary inflection entries explicitly state
                    # the base in the gloss but do not supply a structured form_of.
                    linked=re.match(r"^(?:dạng|số nhiều|số ít|quá khứ|phân từ|động từ quá khứ)[^.;]{0,90} của ([a-z]+(?:[-'][a-z]+)*)[.]?$",g,re.I)
                    if linked:
                        v=norm(linked.group(1))
                        if v!=word and v not in refs:refs.append(v)
                for y in sense.get('form_of',[]):
                    v=norm(y.get('word',''))
                    if WORD.fullmatch(v) and v!=word and v not in refs:refs.append(v)
            if not item[0]:
                for sound in x.get('sounds',[]):
                    v=clean(sound.get('ipa',''))
                    if v and len(v)<=80:item[0]=v;break
    for word,ipa in BASIC_IPA.items():data[word][0]=ipa
    meta=pack(data,outdir)
    assert meta['count']>100000 and all(meta['posCounts'].get(p,0)>0 for p in POS.values())
    return meta
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('source',type=Path);ap.add_argument('output',type=Path)
    a=ap.parse_args();m=build(a.source,a.output);print(json.dumps({k:v for k,v in m.items() if k!='shards'},ensure_ascii=False,indent=2));print('compressed bytes',sum(x['bytes'] for x in m['shards'].values()))
