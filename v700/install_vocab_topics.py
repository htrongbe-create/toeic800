"""Independently curate a 3,420-learner-term set from the site's verified local dictionary.
No source dictionary entries changed, no commercial book content, no fabricated examples.
Run after the current dictionary index/detail shards are assembled.
"""
import argparse, collections, hashlib, json, re, shutil, unicodedata
from pathlib import Path
SRC=Path(__file__).resolve().parent
LIMIT=3420
PUBLIC_ADDED={'v700/vocab-topics.html','v700/vocab-topics.css','v700/vocab-topics.js','v700/vocab-topics-data.json'}
PUBLIC_CHANGED={'v700/app.js','v700/index.html','v700/vocab-study.html'}
ASSETS=('vocab-topics.html','vocab-topics.css','vocab-topics.js')
FAMILIES=[
 ('work','Công việc & hội họp',('office','meeting')),
 ('career','Nhân sự & đào tạo',('hr','training')),
 ('travel','Du lịch & lưu trú',('travel','hotel')),
 ('transport','Đi lại & giao thông',('transport',)),
 ('logistics','Giao nhận & kho vận',('logistics',)),
 ('sales','Mua sắm & bán hàng',('sales',)),
 ('finance','Tài chính & kế toán',('finance',)),
 ('legal','Hợp đồng & quy định',('contracts',)),
 ('service','Dịch vụ khách hàng',('service',)),
 ('marketing','Tiếp thị & truyền thông',('marketing',)),
 ('it','Công nghệ & thiết bị',('it',)),
 ('operations','Sản xuất, bảo trì & an toàn',('facility','production')),
 ('daily','Đời sống, ẩm thực & y tế',('food','health')),
 ('general','Từ chung & nhiều ngữ cảnh',('general-verbs','general-nouns','general-adj','general-adv','general-connectors','general-phrases','general-other')),
]
# Strong anchors for conservative, explainable topical tags. Broad/general
# words remain General unless direct source contexts offer a clear signal.
ANCHORS={
 'office':('office,administrat,colleague,department,receptionist,stationery,photocopi,memo,workload,document,file cabinet,mailroom,workplace,supervisor','văn phòng,hành chính,đồng nghiệp,phòng ban,lễ tân,văn thư,tài liệu,khối lượng công việc'),
 'hr':('recruit,employment,applicant,interview,personnel,payroll,salary,wage,pension,retirement,workforce,vacancy,job offer,human resources,staff turnover,probation,employee benefit','tuyển dụng,nhân sự,phỏng vấn,ứng viên,nhân viên,lương,hưu trí,thăng chức,việc làm,thất nghiệp'),
 'meeting':('conference,meeting,seminar,workshop,event venue,keynote,agenda,convention,symposium,auditorium,participant,panel discussion,conference attendee,exhibition','hội nghị,cuộc họp,hội thảo,biên bản họp,khán phòng,diễn giả,triển lãm'),
 'travel':('airport,airline,aircraft,airfare,boarding,flight,passport,baggage,luggage,itinerary,sightseeing,travel agency,tour guide,excursion,layover,customs clearance','máy bay,sân bay,chuyến bay,hộ chiếu,hành lý,du lịch,tham quan,lịch trình,visa'),
 'hotel':('hotel,lodging,guest room,housekeeping,concierge,room rate,room reservation,room service,check-out,checkout time,overnight stay,amenity','khách sạn,chỗ ở,buồng phòng,nhận phòng,trả phòng,lưu trú,phòng nghỉ,tiện nghi khách'),
 'logistics':('shipping,shipment,freight,warehouse,logistics,delivery,courier,dispatch,pallet,container,loading dock,inventory,packaging,parcel,tracking number,distribution center,stockroom,unload','giao hàng,vận chuyển,lô hàng,kho hàng,kiện hàng,kiểm kê,hàng tồn,đóng gói,bốc dỡ'),
 'transport':('traffic,commut,vehicle,parking,railway,railroad,bus stop,train station,shuttle,subway,detour,intersection,pedestrian,highway,taxi,driving,transportation,rush hour','giao thông,đỗ xe,bãi xe,tàu hỏa,xe buýt,taxi,người đi bộ,đường bộ,phương tiện'),
 'sales':('retail,wholesale,checkout counter,merchandise,purchase order,sales associate,cash register,discount,coupon,voucher,sales receipt,storefront,shopping,store clerk','bán lẻ,bán buôn,mua sắm,giảm giá,phiếu mua,đơn hàng,thu ngân,đồ mua'),
 'finance':('invoice,accounting,accountant,budget,expenditure,expense,profit,revenue,payable,receivable,taxation,mortgage,loan,interest rate,financial,bank account,balance sheet,cash flow,fiscal,payment,transaction','hóa đơn,ngân sách,kế toán,tài chính,doanh thu,lợi nhuận,thuế,thanh toán,lãi suất,giao dịch,chi phí'),
 'contracts':('contract,agreement,negotiation,clause,obligation,liability,regulation,legislation,legal,license,compliance,stipulat,arbitration,breach,signatory,confidentiality,penalty,patent','hợp đồng,thỏa thuận,điều khoản,nghĩa vụ,pháp lý,quy định,tuân thủ,giấy phép,vi phạm,đàm phán'),
 'service':('customer service,customer support,customer complaint,complain,refund,warranty,guarantee,customer satisfaction,help desk,hotline,reimbursement,apolog,defective item,service representative','khách hàng,khiếu nại,bồi hoàn,hoàn tiền,bảo hành,xin lỗi,phản hồi,đền bù'),
 'marketing':('marketing,advertis,brand,publicity,public relations,press release,sponsor,brochure,flyer,newsletter,market research,promotional,product launch,market share,competitor','tiếp thị,quảng cáo,thương hiệu,truyền thông,tài trợ,tờ rơi,khuyến mãi,nghiên cứu thị trường,cạnh tranh'),
 'it':('software,hardware,website,database,computer,laptop,wireless,internet,network,upload,download,username,password,server,operating system,keyboard,printer,scanner,cable,tech support','phần mềm,phần cứng,máy tính,trang web,mạng máy,mật khẩu,dữ liệu,máy chủ,máy in,kết nối mạng,bàn phím'),
 'facility':('building maintenance,construction,renovation,renovat,refurbish,inspection,fire extinguisher,emergency exit,evacuat,plumbing,ventilation,air condition,electrician,escalator,elevator,protective equipment,hazard,safety,security guard','xây dựng,cải tạo,bảo trì,an toàn,thoát hiểm,bình chữa cháy,điện lạnh,thang máy,thợ điện,cơ sở vật chất'),
 'food':('restaurant,cafeteria,catering,caterer,chef,cuisine,menu,buffet,beverage,appetizer,dessert,ingredient,dietary,recipe,food safety,waiter,waitress,breakfast,lunch,dinner','nhà hàng,căn tin,thực đơn,đầu bếp,món ăn,đồ uống,ẩm thực,nguyên liệu,nấu ăn,bữa sáng,bữa trưa,bữa tối'),
 'training':('education,training,trainee,instructor,lecture,lecturer,curriculum,tuition,scholarship,academic,university,classroom,student,enrollment,graduation,textbook,learning,certificate,diploma','đào tạo,giáo dục,giảng viên,học viên,học phí,học bổng,sinh viên,tốt nghiệp,chứng chỉ,lớp học'),
 'health':('healthcare,hospital,medical,clinic,physician,dental,dentist,prescription,pharmacy,medication,diagnosis,patient,health insurance,injury,symptom,doctor,nurse,illness','y tế,sức khỏe,bệnh viện,bệnh nhân,bác sĩ,phòng khám,thuốc,điều trị,bảo hiểm y tế,chấn thương'),
 'production':('manufactur,production line,assembly line,quality control,quality assurance,raw material,machinery,factory,procurement,calibration,production capacity,tolerance,industrial,assembly,production','sản xuất,nhà máy,dây chuyền,kiểm soát chất lượng,nguyên vật liệu,máy móc,công nghiệp,lắp ráp'),
}
def text_norm(t):
    return unicodedata.normalize('NFKC',str(t or '')).casefold().replace('’',"'").replace('–','-').replace('‑','-')
def srs_norm(t):
    return re.sub(r'\s+',' ',re.sub(r"[^a-z0-9' ]",' ',str(t).lower().replace('’',"'").replace('‘',"'"))).strip()
def cmp_vi(t):
    return ''.join(c for c in unicodedata.normalize('NFD',text_norm(t).replace('đ','d')) if unicodedata.category(c)!='Mn')
def words(t): return re.findall(r"[a-z]+(?:['-][a-z]+)*",text_norm(t))
def is_candidate(e):
    k=e['key'];tokens=words(k)
    return bool(tokens) and 1<=len(tokens)<=5 and len(k)<=68 and bool(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9 '\-’–‑]*",k)) and srs_norm(k) not in ('','constructor','prototype','proto')
def valid(s):
    return isinstance(s.get('vi'),str) and bool(s['vi'].strip()) and isinstance(s.get('pos'),str) and bool(s['pos'].strip())
def example(s):
    rows=[r for r in s.get('examples',[]) if isinstance(r,list) and len(r)>=2 and isinstance(r[0],str) and r[0].strip()]
    # Bilingual example first. Preserve source text verbatim, no invented translation.
    return next((r[:2] for r in rows if isinstance(r[1],str) and r[1].strip()),rows[0][:2] if rows else ['',''])
def direct_lr(s):
    return len(set(re.findall(r'\bLR[0-9]{2}\b',' '.join(r for r in s.get('refs',[]) if ' · cụm từ của ' not in r and ' · từ liên quan ' not in r))))
def score_sense(s):
    ex=example(s)
    return (4*bool(ex[0] and ex[1])+bool(ex[0])+bool(s.get('ipa'))+bool(s.get('audio'))+bool(s.get('family'))+bool(s.get('coll'))+min(3,direct_lr(s)),bool(s.get('course')),len(s.get('refs',[])))
# Preserve this exact selected meaning across later additive source reviews;
# otherwise a later source reference could alter the saved-sense comparison.
SENSE_PINS={'lockable':('có thể khóa','adj.'),'time slot':('khung giờ','n. phrase')}
def sense(e,hint=''):
    ss=[s for s in e['senses'] if valid(s) and (not hint or cmp_vi(hint) in cmp_vi(s['vi']))]
    if not hint and e['key'] in SENSE_PINS:
        pin=SENSE_PINS[e['key']]
        pinned=[s for s in ss if (s['vi'],s['pos'])==pin]
        assert len(pinned)==1,(e['key'],'previous source sense missing')
        return pinned[0]
    return max(ss,key=score_sense) if ss else None
def curate():
    topics={};rows=[];priority=[];reviewed=[]
    for raw in (SRC/'vocab-topics-curation.txt').read_text().splitlines():
        line=raw.strip()
        if not line or line.startswith('#'): continue
        if line.startswith(('!','@')):
            t,k,pos,*hint=line[1:].split('|',3)
            assert pos in ('n','v','adj','adv','prep','conj','phrase')
            (reviewed if line.startswith('!') else priority).append((t,text_norm(k),pos,hint[0] if hint else ''))
            continue
        if line.startswith('['):
            assert line.endswith(']')
            id,label,desc=line[1:-1].split('|'); assert id not in topics
            topics[id]={'id':id,'label':label,'description':desc};continue
        assert topics
        for x in line.split(';'):
            t,*h=x.strip().split('|',1)
            if t:rows.append((id,text_norm(t),h[0] if h else ''))
    for id,label in [('general-verbs','Động từ phổ dụng'),('general-nouns','Danh từ phổ dụng'),('general-adj','Tính từ phổ dụng'),('general-adv','Trạng từ phổ dụng'),('general-connectors','Từ nối, giới từ & từ chức năng'),('general-phrases','Cụm từ & kết hợp từ'),('general-other','Từ nhiều loại & từ chức năng')]:topics[id]={'id':id,'label':label,'description':'Từ gặp trong nhiều tình huống; chưa đủ căn cứ để gắn một chủ đề riêng.'}
    assert {x for _,_,ts in FAMILIES for x in ts}==set(topics)
    assert all(t in topics or t=='general' for t,_,_,_ in priority+reviewed)
    return topics,rows,priority,reviewed
def hashes(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def load_dict(site):
    folder=site/'v700';index=json.loads((folder/'vocab-search-index.json').read_text())
    assert index['schema']==1 and index['stats']['headwords']==len(index['entries']) and len(index['details'])==32
    entries={}
    for b,sha in index['details'].items():
        p=folder/f'vocab-search-details-{b}.json'
        assert hashes(p)==sha,(b,'detail hash mismatch')
        d=json.loads(p.read_text());assert d['schema']==1 and d['bucket']==b
        for e in d['entries']:
            assert e['key'] not in entries
            entries[e['key']]=e
    assert {e['key'] for e in index['entries']}==set(entries)
    assert sum(len(e['senses']) for e in entries.values())==index['stats']['senses']
    return index,entries
def context_titles(site):
    d=json.loads((site/'v86/v86-toeic.json').read_text());groups=d['lessons']
    p=site/'v700/revision-data.js'
    if p.is_file():
        rev=json.loads(p.read_text().split('window.EC700Revisions=',1)[1].strip().removesuffix(';'))
        groups=groups+[r['group'] for v in rev['revisions'] for r in v['replacements']]
    return {g['id']:' '.join([str(g.get('title','')),str(g.get('topic',''))]) for g in groups if g.get('exam_type')=='LR'}
# Full-token/phrase anchors, with only explicitly intended English morphological
# prefixes. No source-title/example-only topic guesses.
STEMS={'administrat','photocopi','recruit','interview','commut','advertis','promotional','stipulat','apolog','renovat','refurbish','evacuat','manufactur'}
def matcher(xs,english=False):
    variants=[]
    for n in sorted(set(xs),key=lambda n:(-len(n),n)):
        suffix='' if english and n in STEMS else (r'(?:s|es)?(?![a-z])' if english else r'(?![a-z])')
        variants.append(re.escape(n)+suffix)
    return re.compile(r'(?<![a-z])(?:'+'|'.join(variants)+')')
PAT={t:(matcher([text_norm(x) for x in en.split(',')],True),matcher([cmp_vi(x) for x in vi.split(',')])) for t,(en,vi) in ANCHORS.items()}
def count_hits(txt,pattern): return len(set(pattern.findall(txt)))
def classify(e,s,titles=None):
    key=text_norm(e['key']);meaning=cmp_vi(s['vi']);scores=[]
    for t,(en,vi) in PAT.items():
        word=count_hits(key,en);me=count_hits(meaning,vi)
        score=word*12+me*9
        if score:scores.append((score,t,'lexical'))
    scores.sort(reverse=True)
    if not scores or (len(scores)>1 and scores[0][0]-scores[1][0]<3):return 'general','general'
    return scores[0][1],scores[0][2]
def safeaudio(s,accent):
    audio=s.get('audio',{});paths=audio.get(accent,[])
    if accent=='audioUS' and not paths:paths=audio.get('audio',[])
    for p in paths:
        if isinstance(p,str) and re.fullmatch(r'[a-zA-Z0-9_-]+(?:/[a-zA-Z0-9_.-]+)+\.mp3',p) and '..' not in p.split('/') and not p.startswith('/'):return p
    return ''
AUDIO_REUSE_SHA='129fa4273a81cf18ea9783690c297a44520bf904d7a959b441e91c657aa12232'
def load_audio_reuse(site,entries):
    """Exact original term and audioUS record, independently confirmed audio.
    The original bank is immutable; current dictionary shards may gain refs.
    load_dict already validates each regenerated shard against its index hash.
    The private manifest is build-only and must match the audited source pin.
    """
    site=Path(site);p=SRC/'vocab-topic-audio-reuse.json'
    assert hashes(p)==AUDIO_REUSE_SHA,'Pronunciation audit pin does not match'
    audit=json.loads(p.read_bytes())
    assert audit['schema']==1 and audit['existingRecordingsOnly'] is True and audit['noNewAudioBytesRequired'] is True
    mappings=audit['confirmedMappings'];assert len(mappings)==11 and len({x['key'] for x in mappings})==11 and len({x['proposedAudioUS'] for x in mappings})==11
    original={};out={}
    for m in mappings:
        key=m['key'];rel=m['originalSourceFile'];src=m['sourceRecord'];path=m['proposedAudioUS']
        assert m['expectedTerm']==key==src['term'] and m['existingAudioUSBefore']==''
        assert re.fullmatch(r'[a-f0-9]{64}',m['actualAudioSHA256']) and m['audioBytes']>0
        assert re.fullmatch(r'v(?:240|400|600)/audio/[A-Za-z0-9_-]+\.mp3',path)
        assert m['localASR']['exact'] is True and m['localASR']['recognized'].lower().strip().rstrip('.')==key
        assert m['publicURL']=='https://htrongbe-create.github.io/toeic800/'+path
        assert rel in ('v86/v86-toeic.json','v240/vocab-data.js','v400/vocab-data.js')
        if rel not in original:
            assert hashes(site/rel)==m['originalSourceSHA256'],rel
            raw=(site/rel).read_text()
            if rel.endswith('.json'):
                original[rel]={g['id']:g.get('vocab',[])+[r for q in g.get('questions',[]) for r in q.get('vocab',[])] for g in json.loads(raw)['lessons']}
            else:
                anchor='window.EC240Vocabulary=' if rel.startswith('v240/') else '.concat('
                original[rel]=json.JSONDecoder().raw_decode(raw.split(anchor,1)[1].lstrip())[0]
        source_rows=original[rel][src['group']] if 'group' in src else original[rel]
        found=[r for r in source_rows if (r.get('term') or r.get('en'))==src['term'] and all(r.get(k)==src[k] for k in ('vi','pos','audioUS'))]
        assert len(found)==1,(key,'original audioUS record mismatch')
        if src['audioUS'].startswith('../'):canonical=src['audioUS'][3:]
        elif src['audioUS'].startswith('audio/'):canonical=rel.split('/')[0]+'/'+src['audioUS']
        else:canonical=''
        assert canonical==path,(key,'original relative path mismatch')
        donor=[x for x in entries[key]['senses'] if x['vi']==src['vi'] and x['pos']==src['pos'] and path in x.get('audio',{}).get('audioUS',[])]
        assert len(donor)==1,(key,'exact donor sense lacks audited US recording')
        target=[x for x in entries[key]['senses'] if x['vi']==m['expectedMeaning'] and x['pos']==m['expectedPOS']]
        assert len(target)==1 and not safeaudio(target[0],'audioUS'),(key,'exact target changed or already has audio')
        out[key]=m
    assert sum(m['audioBytes'] for m in mappings)==audit['totalVerifiedExistingBytes']==75028
    return out
def apply_audio_reuse(selected,audited):
    for key,m in audited.items():
        r=selected[key]
        assert (r['term'],r['pos'],r['vi'],r['audioUS'])==(m['expectedTerm'],m['expectedPOS'],m['expectedMeaning'],m['existingAudioUSBefore'])
        r['audioUS']=m['proposedAudioUS']
def general_topic(e,s):
    if len(words(e['key']))>1:return 'general-phrases'
    p=text_norm(s['pos']).replace('.','').strip()
    if '/' in p:return 'general-other'
    if re.match(r'^adj\b',p):return 'general-adj'
    if re.match(r'^adv\b',p):return 'general-adv'
    if re.match(r'^(prep|conj|pron|det|aux|modal|interj)\b',p):return 'general-connectors'
    if re.match(r'^v\b',p):return 'general-verbs'
    if re.match(r'^n\b',p):return 'general-nouns'
    return 'general-other'
def record(e,s,t,basis,frequency):
    if t=='general':t=general_topic(e,s)
    ex=example(s)
    pairs=lambda rows:[[str(r[0]),str(r[1]) if len(r)>1 else ''] for r in rows if isinstance(r,list) and r and str(r[0]).strip()]
    return {'key':e['key'],'term':e['key'],'vi':s['vi'],'pos':s['pos'],'topic':t,'basis':basis,'frequency':frequency,
            'ipa':(s.get('ipa') or [''])[0],'ipaUS':(s.get('ipaUS') or [''])[0],
            'example':ex[0],'exampleVi':ex[1] or '', 'family':pairs(s.get('family',[]))[:10],
            'coll':pairs(s.get('coll',[]))[:8],'refs':s.get('refs',[])[:4], 'audioUS':safeaudio(s,'audioUS'),'audioUK':safeaudio(s,'audioUK')}
def build(site):
    index,entries=load_dict(site);topics,candidates,priority,reviewed=curate()
    selected={};lost=[];used=set()
    # Topic terms selected explicitly; keep one unambiguous headword/SRS key.
    for t,k,hint in candidates:
        e=entries.get(k)
        if not e or not is_candidate(e):lost.append(k);continue
        s=sense(e,hint)
        if not s:lost.append(k);continue
        n=srs_norm(k)
        if k in selected or n in used:continue
        selected[k]=record(e,s,t,'curated',len(e.get('seenIn',[])));used.add(n)
    # Business/general headwords selected for usefulness and existing
    # local POS/meaning, after an independent reference-coverage comparison.
    # Do not import reference definitions or an exhaustive book list.
    priority_count=0;review_count=0
    for reviewed_flag,(t,k,pos,hint) in [(True,x) for x in reviewed]+[(False,x) for x in priority]:
        e=entries.get(k)
        if not e or not is_candidate(e) or k in selected:continue
        n=srs_norm(k)
        if n in used:continue
        def compatible(s):
            p=text_norm(s.get('pos')).replace('.','').strip()
            ps=set(re.findall(r'\b(?:n|v|adj|adv|prep|conj)\b',p))
            if p=='np':ps.add('n')
            if p=='pv':ps.add('v')
            if p=='phrase':ps.add('phrase')
            return pos in ps
        ss=[s for s in e['senses'] if valid(s) and compatible(s) and (not hint or cmp_vi(hint) in cmp_vi(s['vi']))]
        if not ss:continue
        chosen=max(ss,key=score_sense)
        selected[k]=record(e,chosen,t,'curated',len(e.get('seenIn',[])));used.add(n)
        if reviewed_flag:review_count+=1
        else:priority_count+=1
    c=[]
    for k,e in entries.items():
        if k in selected or srs_norm(k) in used or not is_candidate(e):continue
        s=sense(e)
        if not s:continue
        # Prefer exact headwords with course/direct exam evidence and repeated
        # appearance. Frequency is local-bank occurrence, NOT official ETS.
        frequent=len(e.get('seenIn',[]));lr=direct_lr(s);course=bool(s.get('course'))
        if not (frequent or lr or course):continue
        t,basis=classify(e,s)
        richness=score_sense(s)[0]
        rank=frequent*4+lr*5+course*8+richness*4+(t!='general')*22+(len(words(k))==1)*10+12*bool(example(s)[0] and example(s)[1])
        c.append((-rank,k,e,s,t,basis,frequent))
    for rank,k,e,s,t,basis,frequent in sorted(c,key=lambda r:(r[0],r[1])):
        n=srs_norm(k)
        if n in used:continue
        selected[k]=record(e,s,t,basis,frequent);used.add(n)
        if len(selected)==LIMIT:break
    assert len(selected)==LIMIT,(len(selected),len(c))
    apply_audio_reuse(selected,load_audio_reuse(site,entries))
    stats=collections.Counter(r['topic'] for r in selected.values())
    families=[{'id':id,'label':label,'topics':[topics[t] for t in ts],'count':sum(stats[t] for t in ts)} for id,label,ts in FAMILIES]
    data={'schema':1,'count':LIMIT,'sourceHeadwords':index['stats']['headwords'],'sourceSenses':index['stats']['senses'],
          'dictionarySha':hashes(site/'v700/vocab-search-index.json'),
          'families':families,'rows':sorted(selected.values(),key=lambda x:x['key']),
          'stats':{'byTopic':dict(stats),'priorityRefinement':priority_count,'reviewedThemeCorrections':review_count,'curated':sum(r['basis']=='curated' for r in selected.values()),
          'bilingual':sum(bool(r['example'] and r['exampleVi']) for r in selected.values()),
          'ipa':sum(bool(r['ipa'] or r['ipaUS']) for r in selected.values()),'audio':sum(bool(r['audioUS'] or r['audioUK']) for r in selected.values()),
          'family':sum(bool(r['family']) for r in selected.values()),'singleWords':sum(len(words(r['term']))==1 for r in selected.values())}}
    print('Selected',LIMIT,'source-supported unique headwords from dictionary:',data['stats'])
    return data
def patch_once(s,anchor,added,id):
    if id in s:
        assert s.count(id)==1
        return s
    assert s.count(anchor)==1,(anchor,s.count(anchor))
    return s.replace(anchor,anchor+added,1)
def patch_app(s):
    # Place topic entry BEFORE the original contiguous dictionary/SRS anchors,
    # so subsequent dictionary installers and idempotence tests still match.
    anchor='<a class="primary" href="vocab-study.html">Mở phòng học từ →</a>'
    link='<a class="primary" href="vocab-topics.html" data-topic-vocab-link>Học 3.420 từ theo chủ đề →</a>'
    if 'data-topic-vocab-link' in s:
        assert s.count('data-topic-vocab-link')==1 and link+anchor in s
        return s
    assert s.count(anchor)==1
    return s.replace(anchor,link+anchor,1)
def patch_study(s):
    return patch_once(s,'<button type="button" data-full-vocab>Mở Tra từ · toàn bộ kho từ vựng</button>','<a class="btn" href="vocab-topics.html" data-topic-vocab-link>Học 3.420 từ theo chủ đề →</a>','data-topic-vocab-link')
def pin(s,app):
    v=hashlib.sha256(app.encode()).hexdigest()[:12]
    s,n=re.subn(r'(<script\s+defer\s+src="app\.js)(?:\?v=[A-Za-z0-9_-]+)?("></script>)',lambda m:m[1]+'?v=topics-'+v+m[2],s);assert n==1
    return s
def install(site):
    site=Path(site);folder=site/'v700'
    data=build(site)
    app=patch_app((folder/'app.js').read_text())
    study=patch_study((folder/'vocab-study.html').read_text())
    html=pin((folder/'index.html').read_text(),app)
    # Data and its loader cache pins are coupled. The public JSON keeps its
    # original URL/path, but a new content hash always forces a versioned fetch.
    raw=(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    data_hash=hashlib.sha256(raw).hexdigest()
    js=(SRC/'vocab-topics.js').read_text()
    assert js.count('__TOPIC_DATA_HASH__')==1
    js=js.replace('__TOPIC_DATA_HASH__',data_hash[:12])
    js_hash=hashlib.sha256(js.encode()).hexdigest()
    topic_html=(SRC/'vocab-topics.html').read_text()
    assert topic_html.count('__ASSIST_HASH__')==1
    topic_html=topic_html.replace('__ASSIST_HASH__',hashes(site/'v260/assist.js')[:12])
    topic_html,n=re.subn(r'(<script defer src="vocab-topics\.js)(?:\?v=[A-Za-z0-9_-]+)?("></script>)',lambda m:m[1]+'?v='+js_hash[:12]+m[2],topic_html)
    assert n==1
    topic_html,n=re.subn(r'(<link rel="stylesheet" href="vocab-topics\.css)(?:\?v=[A-Za-z0-9_-]+)?(">)',lambda m:m[1]+'?v='+hashes(SRC/'vocab-topics.css')[:12]+m[2],topic_html)
    assert n==1
    shutil.copyfile(SRC/'vocab-topics.css',folder/'vocab-topics.css')
    (folder/'vocab-topics.js').write_text(js)
    (folder/'vocab-topics.html').write_text(topic_html)
    (folder/'vocab-topics-data.json').write_bytes(raw)
    for name,s in [('app.js',app),('index.html',html),('vocab-study.html',study)]: (folder/name).write_text(s)
    return data
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('--build-only',action='store_true');a=p.parse_args()
    data=build(a.site) if a.build_only else install(a.site)
    print('Vocabulary topics:',len(data['rows']),'terms, 13 situation families + General')

