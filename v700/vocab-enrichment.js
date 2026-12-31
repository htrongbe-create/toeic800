/* V700 vocabulary add-on: never writes storage, replaces no questions/audio. */
(function(root){
'use strict';
if(root.ECV700Vocab) return;
const supplements={
  several:{pos:'det',vi:'một vài, vài',en:'Several passengers are waiting.',exampleVi:'Một vài hành khách đang chờ.',coll:[['several customers','một vài khách hàng'],['several minutes','vài phút'],['several of the applicants','một số ứng viên']],syn:[['a number of','một số (từ gần nghĩa)']],none:['ant','family']},
  customer:{pos:'n',vi:'khách hàng',en:'The customer asked about the delivery.',exampleVi:'Khách hàng hỏi về việc giao hàng.',coll:[['customer service','dịch vụ khách hàng'],['a regular customer','khách quen'],['customer satisfaction','sự hài lòng của khách hàng']],syn:[['client','khách hàng (thường trong dịch vụ chuyên môn)'],['patron','khách quen, người sử dụng dịch vụ']],none:['ant','family']},
  wait:{pos:'v',vi:'chờ',en:'Please wait at the loading dock.',exampleVi:'Vui lòng chờ ở khu vực bốc dỡ hàng.',coll:[['wait for a bus','chờ xe buýt'],['wait in line','xếp hàng chờ'],['wait for confirmation','chờ xác nhận']],syn:[['hold on','chờ một lát (văn nói)']],family:[['waiting (n.)','sự chờ đợi'],['await (v.)','chờ đợi (trang trọng)']],none:['ant']},
  counter:{pos:'n',vi:'quầy, mặt bàn bếp',en:'The customer is standing at the counter.',exampleVi:'Khách hàng đang đứng ở quầy.',coll:[['service counter','quầy phục vụ'],['checkout counter','quầy thanh toán'],['behind the counter','phía sau quầy']],syn:[['service desk','quầy phục vụ (tùy ngữ cảnh)']],family:[['countertop (n.)','mặt bàn, mặt quầy (từ ghép)']],none:['ant']},
  woman:{pos:'n',vi:'phụ nữ',en:'A woman is arranging the books.',exampleVi:'Một người phụ nữ đang sắp xếp các cuốn sách.',coll:[['a young woman','một phụ nữ trẻ'],['a woman in a uniform','một phụ nữ mặc đồng phục']],syn:[['adult female','người nữ trưởng thành (cách gọi khái quát)']],family:[['womanhood (n.)','tuổi trưởng thành của phụ nữ; nữ giới']],none:['ant']},
  slide:{pos:'n',vi:'trang trình chiếu',en:'The presentation slides are ready.',exampleVi:'Các trang trình chiếu đã sẵn sàng.',coll:[['a presentation slide','một trang trình chiếu'],['the next slide','trang trình chiếu tiếp theo'],['a slide deck','một bộ trang trình chiếu']],syn:[['presentation page','trang của bản trình chiếu (cách diễn đạt tương đương)']],family:[['slideshow (n.)','bản chiếu các slide (từ ghép)']],none:['ant']}
};
const norm=x=>String(x||'').normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
const pos=x=>norm(x).replace(/[.\s]/g,'');
const ident=r=>[norm(r.term),pos(r.pos),norm(r.vi)].join('\u0000');
const sameSense=(a,b)=>pos(a.pos)===pos(b.pos)&&norm(a.vi)===norm(b.vi);
const missing=x=>x==null||(typeof x==='string'&&!x.trim())||(Array.isArray(x)&&!x.length);
const validPairs=x=>Array.isArray(x)&&x.every(p=>Array.isArray(p)&&p.length>=2&&p[0]&&p[1]);
let stats={manualTerms:0,reusedTerms:0,reusedFields:0};
const S=root.CompassStudy25;
const known=new Map;
// Exact-sense entries reused from the owner's original exercise vocabulary, editorially screened.
const ownerBank=[{"term":"accounting","pos":"n","vi":"kế toán","coll":[["accounting department","phòng kế toán"],["accounting records","hồ sơ kế toán"]],"syn":[["bookkeeping","ghi sổ kế toán (hẹp hơn)"]],"family":[["accountant","kế toán viên"]]},{"term":"allocate","pos":"v.","vi":"phân bổ","ant":[["withhold","giữ lại, không cấp (trong ngữ cảnh nguồn lực)"]]},{"term":"reminder","pos":"n","vi":"lời nhắc","coll":[["send a reminder","gửi nhắc nhở"],["appointment reminder","lời nhắc lịch hẹn"]],"syn":[["notification","thông báo (nghĩa rộng)"]],"family":[["remind (v.)","nhắc nhở"]]},{"term":"seminar","pos":"n","vi":"hội thảo","coll":[["attend a seminar","dự hội thảo"],["training seminar","hội thảo đào tạo"]],"syn":[["workshop","hội thảo thực hành (gần nghĩa)"]]},{"term":"departure","pos":"n.","vi":"sự khởi hành","syn":[["leaving","việc rời đi"]]},{"term":"stationery","pos":"n","vi":"văn phòng phẩm","coll":[["office stationery","văn phòng phẩm"],["stationery supplies","đồ văn phòng phẩm"]],"syn":[["office supplies","đồ dùng văn phòng"]]},{"term":"reserve","pos":"v","vi":"đặt trước","coll":[["reserve a seat","giữ chỗ"],["reserve a room","đặt phòng"]],"syn":[["book","đặt trước"]],"ant":[["cancel a reservation","hủy chỗ đã đặt (hành động đối lập)"]],"family":[["reservation (n.)","việc đặt trước"],["reserved (adj.)","đã giữ chỗ"]]},{"term":"retain","pos":"v","vi":"giữ lại","coll":[["retain records","giữ hồ sơ"],["retain access","duy trì truy cập"]],"syn":[["keep","giữ"]],"ant":[["discard","loại bỏ"]],"family":[["retention","sự duy trì"]]},{"term":"consecutive","pos":"adj","vi":"liên tiếp","coll":[["consecutive weeks","các tuần liên tiếp"]],"syn":[["successive","liên tiếp"]],"ant":[["nonconsecutive","không liên tiếp"]],"family":[["consecutively","một cách liên tiếp"]]},{"term":"detailed","pos":"adj","vi":"chi tiết","coll":[["detailed description","mô tả chi tiết"],["detailed account","bản trình bày chi tiết"]],"syn":[["thorough","kỹ lưỡng"]],"ant":[["brief","ngắn gọn"]],"family":[["detail","chi tiết"]]},{"term":"feasible","pos":"adj","vi":"khả thi","coll":[["financially feasible","khả thi về tài chính"],["feasible alternative","phương án khả thi"]],"syn":[["practicable","có thể thực hiện"]],"ant":[["infeasible","không khả thi"]],"family":[["feasibility (n.)","tính khả thi"],["feasibility study","nghiên cứu tính khả thi"]]},{"term":"stable","pos":"adj","vi":"ổn định","coll":[["stable prices","giá ổn định"],["remain stable","giữ ổn định"]],"syn":[["steady","ổn định"]],"ant":[["unstable","bất ổn"]],"family":[["stability (n)","sự ổn định"],["stabilize (v)","ổn định hóa"]]},{"term":"sufficient","pos":"adj","vi":"đủ","coll":[["sufficient space","đủ chỗ"],["sufficient funds","đủ kinh phí"]],"syn":[["adequate","đủ"]],"ant":[["insufficient","không đủ"]],"family":[["sufficiency","sự đầy đủ"]]},{"term":"automatically","pos":"adv","vi":"tự động","coll":[["shut automatically","tự đóng"],["update automatically","tự cập nhật"]],"ant":[["manually","thủ công"]],"family":[["automatic","tự động"],["automation","tự động hóa"]]},{"term":"adapter","pos":"n","vi":"bộ chuyển đổi","coll":[["power adapter","bộ chuyển nguồn"],["travel adapter","đầu chuyển du lịch"]],"family":[["adapt","điều chỉnh"]]},{"term":"envelope","pos":"n","vi":"phong bì","coll":[["seal an envelope","dán phong bì"],["addressed envelope","phong bì ghi địa chỉ"]]},{"term":"tray","pos":"n","vi":"khay","coll":[["paper tray","khay giấy"],["serving tray","khay phục vụ"]],"syn":[["receptacle","vật chứa (ngữ cảnh phù hợp)"]]},{"term":"parcel","pos":"n","vi":"bưu kiện","coll":[["deliver a parcel","giao bưu kiện"],["collect a parcel","lấy bưu kiện"]],"syn":[["package","kiện hàng"]]},{"term":"caption","pos":"n","vi":"chú thích","coll":[["photo caption","chú thích ảnh"],["write a caption","viết chú thích"]],"syn":[["description","lời mô tả (nghĩa rộng)"]],"family":[["caption (v.)","thêm chú thích"],["captioned (adj.)","có chú thích"]]},{"term":"timetable","pos":"n","vi":"lịch trình","coll":[["train timetable","lịch tàu"],["revised timetable","lịch đã sửa"]],"syn":[["schedule","lịch trình"]]}];
for(const d of [...(root.EC240Vocabulary||[]),...ownerBank]) if(d?.term&&d?.pos&&d?.vi){
 let key=ident(d);if(!known.has(key))known.set(key,[]);known.get(key).push(d);
}
function mergeBasic(dst,donor){
 let count=0;
 if(!dst||!donor||!sameSense(dst,donor))return count;
 // Bilingual example translation must correspond to the exact source example.
 if(missing(dst.exampleVi)&&!missing(donor.exampleVi)&&norm(dst.en)===norm(donor.en)){dst.exampleVi=donor.exampleVi;count++}
 for(const k of ['coll','syn','ant','family'])if(missing(dst[k])&&validPairs(donor[k])&&donor[k].length){
   dst[k]=donor[k].map(p=>[...p]);count++;
 }
 return count;
}
if(S?.lex&&S?.row){
 for(const r of S.lex){
   const entry=S.row(r.term);const manual=supplements[norm(r.term)];
   let count=0;
   if(manual&&sameSense(r,manual)){
      const n=mergeBasic(r,manual);count+=n;
      if(entry&&entry!==r)mergeBasic(entry,manual);
      if(n)stats.manualTerms++;
   }
   const donors=known.get(ident(r))||[];let n=0;
   for(const donor of donors){n+=mergeBasic(r,donor);if(entry&&entry!==r)mergeBasic(entry,donor)}
   if(n){stats.reusedTerms++;stats.reusedFields+=n}
 }
}
const G=root.ECGlossary86;
const fieldPairs={collocations:'coll',synonyms:'syn',antonyms:'ant',family:'family'};
if(G?.render){
 const old=G.render;
 G.render=function(entries,options){
  if(!Array.isArray(entries))return old(entries,options);
  return old(entries.map(r=>{
    if(!r||!r.en)return r;
    const base=S?.row?.(r.en),manual=supplements[norm(r.en)];
    const donors=[manual,base,...(known.get(ident({term:r.en,pos:r.pos,vi:r.vi}))||[])].filter(d=>d&&sameSense(r,d));
    if(!donors.length)return r;
    const copy={...r};
    for(const d of donors){
     if(missing(copy.exampleVi)&&norm(copy.example)===norm(d.en)&&!missing(d.exampleVi))copy.exampleVi=d.exampleVi;
     for(const [k,p] of Object.entries(fieldPairs))if(missing(copy[k])&&validPairs(d[p])&&d[p].length)
       copy[k]=d[p].map(x=>x[0]+' — '+x[1]).join('; ');
    }
    return copy;
  }),options);
 };
}
// Original renderers can show "—" or a missing-data flag. Explain absence honestly,
// only claim no conventional pair for the six manually enriched exact senses.
function enhanceTable(table){
 if(table.dataset.v700VocabEnhanced)return;
 table.dataset.v700VocabEnhanced='1';
 const rows=table.querySelectorAll('tbody tr');
 for(const tr of rows){
   const cells=Array.from(tr.children);if(cells.length!==6)continue;
   const term=norm(cells[0].querySelector('.v25-term,.glossary-head')?.textContent);
   const def=norm(cells[1].querySelector('strong,b')?.textContent);
   const manual=supplements[term],senseOK=manual&&norm(manual.vi)===def;
   const keys=['coll','syn','ant','family'];
   for(let j=2;j<6;j++){
      const el=cells[j].querySelector('.v25-muted,.glossary-unfilled');
      if(!el||!['—','chưa có dữ liệu',''].includes(norm(el.textContent)))continue;
      el.classList.add('v700-vocab-missing');
      el.textContent=senseOK&&manual.none?.includes(keys[j-2])?'Không có cặp thông dụng theo nghĩa này':'Chưa có dữ liệu phù hợp';
   }
 }
 const wrapper=table.closest('.v25-scroll,.glossary-wrap');
 if(wrapper&&!wrapper.parentElement.querySelector(':scope > .v700-vocab-label')){
    const note=document.createElement('small');note.className='v700-vocab-label';
    note.textContent='Từ gần nghĩa có thể khác sắc thái. Chỗ chưa có dữ liệu được giữ rõ, không tự gán từ trái nghĩa.';
    wrapper.before(note);
 }
}
function scan(node){
 if(!node||!node.querySelectorAll)return;
 if(node.matches?.('.v25-table,.ec-glossary table'))enhanceTable(node);
 node.querySelectorAll('.v25-table,.ec-glossary table').forEach(enhanceTable);
}
if(typeof document!=='undefined'){
  scan(document);
  let queued=false;
  new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;scan(document)})}})
    .observe(document.documentElement,{childList:true,subtree:true});
}
root.ECV700Vocab=Object.freeze({stats:Object.freeze(stats)});
})(globalThis);


