/* English Compass V700 · scaffolds based on the original tasks, not a new question bank. */
const EC700Guide = (() => {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list = a => '<ol class="ec700-steps">'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>';
  const chips = a => '<div class="ec700-phrases">'+a.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>';
  const checklist = a => '<div class="ec700-checklist">'+a.map(x=>'<label><input type="checkbox"><span>'+esc(x)+'</span></label>').join('')+'</div>';
  const detail = (title,html) => '<details class="ec700-details"><summary>'+esc(title)+'</summary><div>'+html+'</div></details>';
  const speakingSteps = {
    1:['Đọc thầm toàn đoạn, xác định dấu câu và cụm ý.','Gạch nhịp ở cụm dài, chú ý âm cuối và từ mang thông tin chính.','Đọc thành tiếng, giữ tốc độ đều; nghe lại bản thu.'],
    2:['Nêu bối cảnh chung và vị trí.','Mô tả người/vật chính và hành động đang diễn ra.','Thêm chi tiết thật sự nhìn thấy (vị trí, đồ vật, màu sắc); không suy đoán.'],
    3:['Xác định câu hỏi đang hỏi ai, việc gì, khi nào hoặc lý do.','Trả lời trực tiếp bằng một câu đầy đủ.','Nếu thời gian cho phép, thêm lý do hoặc một ví dụ ngắn.'],
    4:['Đọc bảng theo hàng, chú ý ngày giờ, địa điểm và thay đổi.','Đối chiếu câu hỏi với đúng mục thông tin.','Trả lời chính xác; nếu có hai mục cần nêu đủ cả hai.'],
    5:['Chọn một lập trường rõ ràng.','Nêu lý do thứ nhất và một ví dụ cụ thể.','Nêu lý do thứ hai hoặc giải thích sâu hơn.','Kết luận ngắn để nhắc lại lập trường.']
  };
  const speakingPhrases={
    1:['Pause at punctuation','Stress content words','Keep final sounds clear'],
    2:['In the picture, ...','There is / There are ...','... is / are + V-ing','On the left / In the background, ...'],
    3:['I usually ...','Yes, because ...','One reason is that ...','For example, ...'],
    4:['According to the schedule, ...','It will take place at ...','The first ... is ...','Actually, ...'],
    5:['In my view, ...','One reason is that ...','For example, ...','Another benefit is ...','Overall, ...']
  };
  const speakingChecks={
    1:['Tôi đọc đủ nội dung, không bỏ từ.','Tôi ngắt câu hợp lý.','Tôi nghe lại âm cuối và trọng âm.'],
    2:['Tôi mô tả bối cảnh, hành động và vị trí.','Tôi chỉ nói chi tiết quan sát được.','Tôi dùng câu hoàn chỉnh, nói rõ ràng.'],
    3:['Tôi trả lời đúng trọng tâm.','Tôi có lý do hoặc chi tiết phù hợp nếu cần.','Tôi không kéo dài quá giờ.'],
    4:['Thông tin khớp bảng.','Tôi không bỏ sót phần được hỏi.','Tôi nói rõ số, ngày, tên hoặc địa điểm.'],
    5:['Lập trường rõ và trả lời đúng đề.','Lý do có ví dụ phù hợp.','Kết luận ngắn và đúng thời gian.']
  };
  const prompts={1:['Cụm ý','Dấu câu','Từ mang trọng âm'],2:['Bối cảnh','Người / vật','Hành động','Vị trí','Chi tiết quan sát được'],3:['Câu hỏi chính','Câu trả lời trực tiếp','Lý do / ví dụ'],4:['Thời gian','Tên / địa điểm','Mục trong bảng','Số liệu'],5:['Lập trường','Lý do 1','Ví dụ','Lý do 2','Kết luận']};
  function speaking(q, phase){
    if(!q || ['read','prep','talk'].includes(phase)) return '';
    const p=q.part, topic=q.title||'Bài luyện';
    return '<section class="ec700-guide" aria-label="Hướng dẫn Nói"><p class="ec700-kicker">HƯỚNG DẪN V700</p><h3>Cách chuẩn bị câu trả lời</h3><p class="ec700-sub">Chủ đề: '+esc(topic)+'. Mở gợi ý nếu cần, sau đó tự nói trước khi xem mẫu.</p>'+
      detail('Từ khóa chuẩn bị',chips(prompts[p]||[])+ '<p class="ec700-sub">Tự tìm từ tiếng Anh liên quan ngay trong đề hoặc ảnh, không mở mẫu trước.</p>')+
      detail('1. Dàn ý từng bước',list(speakingSteps[p]||[]))+
      detail(p===1?'2. Mẹo nhịp đọc':'2. Khung câu tiếng Anh',chips(speakingPhrases[p]||[])+ '<p class="ec700-sub">Chọn cấu trúc hợp ngữ cảnh, không học thuộc máy móc.</p>')+
      detail('3. Tự kiểm tra sau khi nói',checklist(speakingChecks[p]||[]))+'</section>';
  }

  // Mini exercises use original language frames. They never submit an attempt,
  // write into the learner's response, or claim to assess free translation.
  const drills={
    1:{cloze:[['A woman ___ arranging some books.','is','Động từ to be phù hợp chủ ngữ số ít.'],['There ___ several boxes beside the desk.','are','Danh từ số nhiều.'],['The worker is standing ___ to the counter.','next','Cụm next to.']],translations:[['Một người đàn ông đang đặt một chiếc hộp lên bàn.','A man is placing a box on the table.'],['Có hai chiếc ghế gần cửa sổ.','There are two chairs near the window.']]},
    2:{cloze:[['Thank you ___ letting me know.','for','Thank you for + V-ing.'],['I would like ___ suggest another time.','to','would like to + V.'],['Could you please ___ receipt of this message?','confirm','confirm = xác nhận.']],translations:[['Cảm ơn anh/chị đã liên hệ với chúng tôi.','Thank you for contacting us.'],['Anh/chị vui lòng xác nhận thời gian phù hợp.','Could you please confirm a convenient time?'],['Tôi mong nhận được phản hồi của anh/chị.','I look forward to hearing from you.']]},
    3:{cloze:[['In my ___, flexible working hours can be helpful.','opinion','in my opinion = theo tôi.'],['For ___, employees can avoid rush-hour traffic.','example','for example = ví dụ.'],['In ___, the benefits outweigh the drawbacks.','conclusion','in conclusion = để kết luận.']],translations:[['Một lợi ích quan trọng là nhân viên có thể tiết kiệm thời gian.','One important benefit is that employees can save time.'],['Ví dụ, nhiều công ty cho phép nhân viên làm việc từ xa.','For example, many companies allow employees to work remotely.']]}
  };
  function miniQuestion(item,translation=false){
    const [prompt,answer,note]=item;
    return '<div class="ec700-mini" data-mini-answer="'+esc(answer)+'" data-mini-kind="'+(translation?'translate':'cloze')+'"><label><span>'+esc(prompt)+'</span><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="'+(translation?'Tự dịch sang tiếng Anh':'Điền từ còn thiếu')+'"></label><div class="ec700-mini-actions"><button type="button" data-mini-check>'+ (translation?'Đối chiếu mẫu':'Kiểm tra từ')+'</button><button type="button" data-mini-clear>Làm lại</button></div><p class="ec700-mini-feedback" role="status" aria-live="polite"></p>'+(note?'<small>'+esc(note)+'</small>':'')+'</div>';
  }
  function writingDrills(p){
    const d=drills[p];if(!d)return '';
    return detail('4. Điền từ · luyện mẫu câu', '<p class="ec700-sub">Bài tập khung câu riêng, không phải đáp án của đề đang làm.</p>'+d.cloze.map(x=>miniQuestion(x)).join(''))+
      detail('5. Dịch câu · đối chiếu mẫu', '<p class="ec700-sub">Tự dịch trước. Câu mẫu chỉ là một cách đúng, không tự động chấm bản dịch.</p>'+d.translations.map(x=>miniQuestion(x,true)).join(''));
  }
  function sampleDrills(sample){
    const sentences=String(sample).match(/[^.!?]+(?:[.!?]+|$)/g)||[];
    const items=[];
    for(const sentence of sentences){
      if(items.length===3)break;
      const plain=sentence.trim();const match=[...plain.matchAll(/\b[A-Za-z]{6,}\b/g)].find(m=>!/^(?:because|however|another|picture|example)$/.test(m[0].toLowerCase()));
      if(!match||plain.length>250||plain.length<20)continue;
      const prompt=plain.slice(0,match.index)+'___'+plain.slice(match.index+match[0].length);
      items.push([prompt,match[0],'Tập nhớ lại câu mẫu, sau đó nói cả câu.']);
    }
    return items.length?detail('Luyện nhớ câu mẫu · điền từ rồi nói lại','<p class="ec700-sub">Từ được lấy từ chính bài mẫu vừa mở. Không tính vào điểm Speaking.</p>'+items.map(x=>miniQuestion(x)).join('')):'';
  }
  const normalize=s=>String(s||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
  if(typeof document!=='undefined')document.addEventListener('click',event=>{
    const b=event.target.closest?.('[data-mini-check],[data-mini-clear]');if(!b)return;
    const box=b.closest('.ec700-mini');if(!box)return;
    const input=box.querySelector('input'),output=box.querySelector('.ec700-mini-feedback'),answer=box.dataset.miniAnswer;
    if(b.hasAttribute('data-mini-clear')){input.value='';output.textContent='';input.focus();return}
    const typed=normalize(input.value);
    if(!typed){output.textContent='Anh hãy thử nhập câu trả lời trước.';return}
    if(box.dataset.miniKind==='translate'){output.textContent='Câu mẫu: '+answer+' · Bản dịch khác vẫn có thể đúng.';return}
    output.textContent=typed===normalize(answer)?'Chính xác! '+answer:'Chưa khớp từ mẫu: '+answer+'. Hãy luyện lại.';
  });

  function speakingReview(q){
    if(!q || !q.sample) return '';
    const sentences=String(q.sample).match(/[^.!?]+(?:[.!?]+|$)/g)||[];
    const core=q.part===5&&sentences.length>=4?detail('Lõi mở đầu mẫu · 2 câu đầu','<p class="ec700-model">'+esc(sentences.slice(0,2).join(' ').trim())+'</p><small>Đây chỉ là phần mở đầu; mẫu đầy đủ ở trên.</small>'):'';
    const tips={
      1:'Đọc đúng nguyên văn. Đối chiếu cách ngắt và phát âm, không thêm ý.',
      2:'Từ một câu chính, thêm một câu vị trí hoặc chi tiết nhìn thấy. Không tự bịa đồ vật.',
      3:'Giữ câu trả lời trực tiếp; thêm lý do hoặc ví dụ đúng với bản thân nếu còn thời gian.',
      4:'Chỉ lấy thông tin từ đề cho sẵn. Có thể nối hai chi tiết bằng and khi câu hỏi yêu cầu.',
      5:'Phát triển luận điểm thay vì nói dài: ý chính, lý do, ví dụ, và kết luận.'
    };
    return '<div class="ec700-guide ec700-review"><h3>Phát triển từ mẫu</h3>'+core+sampleDrills(q.sample)+'<p>'+esc(tips[q.part]||'')+'</p><p class="ec700-sub">Mẫu có sẵn ở trên là tài liệu tự biên soạn; đây không phải điểm chấm phát âm.</p></div>';
  }
  const writingSteps={
    1:['Quan sát tranh rồi chọn người hoặc vật chính.','Xác định dạng đúng của cả hai từ bắt buộc.','Viết MỘT câu đủ chủ ngữ, động từ, nghĩa phù hợp ảnh.'],
    2:['Đọc vai trò người nhận, người gửi và mục đích thư.','Gạch từng yêu cầu; viết mỗi yêu cầu bằng một ý rõ ràng.','Mở thư lịch sự, trả lời đủ ý, đặt câu hỏi nếu đề yêu cầu, kết thư phù hợp.'],
    3:['Chọn lập trường và lập dàn ý trước khi viết.','Mỗi đoạn thân bài: ý chính, giải thích, ví dụ cụ thể.','Kết luận bám đề, kiểm tra liên kết ý và lỗi ngữ pháp.']
  };
  const writingPhrases={
    1:['A / The + person + is + V-ing ...','There is / are ...','... while ...','... next to / in front of ...'],
    2:['Dear [recipient],','Thank you for ...','Regarding ...','I would like to ...','Could you please confirm ...?','Best regards,'],
    3:['In my opinion, ...','First, ...','For example, ...','In addition, ...','Although ...','In conclusion, ...']
  };
  function writing(t){
    if(!t)return '';
    const p=t.part;
    const req=p===1?(t.keys||[]).map(k=>'Đã dùng dạng phù hợp của '+k):p===2?(t.criteria||[]).map(x=>'Đã trả lời: '+x):['Có lập trường rõ','Có lý do và ví dụ','Có mở bài, thân bài, kết luận'];
    req.push(p===1?'Câu hoàn chỉnh, mô tả đúng ảnh':'Đã đọc lại từ loại, chính tả và dấu câu');
    return '<section class="ec700-guide" aria-label="Hướng dẫn Viết"><p class="ec700-kicker">HƯỚNG DẪN V700</p><h3>Lập ý trước khi viết</h3><p class="ec700-sub">Tự viết trước khi mở bài mẫu. Không tự động điền nội dung vào bài của anh.</p>'+
      detail('1. Dàn ý từng bước',list(writingSteps[p]||[]))+
      detail('2. Khung câu tham khảo',chips(writingPhrases[p]||[]))+
      detail('3. Tự rà yêu cầu trước khi nộp',checklist(req))+writingDrills(p)+'</section>';
  }

  // Existing original vocab table only appears when the task's model is unlocked.
  // Keep the established SRS +Lưu action and add a separate basket action.
  function outputBasket(){
    const key='ec-v700-dict-words-v1';
    const clean=x=>String(x||'').normalize('NFKC').replace(/\s+/g,' ').trim();
    const norm=x=>clean(x).toLowerCase();
    const sayButton=(label,handler)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=handler;return b};
    function save(rows,box){
      let bag;try{bag=JSON.parse(localStorage.getItem(key)||'{}');if(!bag||typeof bag!=='object'||Array.isArray(bag))throw Error('Giỏ từ không hợp lệ')}catch{return 'Chưa lưu được giỏ từ.'}
      let added=0,existing=0;
      const kind=location.pathname.endsWith('/writing-v700.html')?'Writing':'Speaking',part=Number(new URLSearchParams(location.search).get('part'))||0;
      for(const v of rows){
        const k=norm(v.term);
        if(Object.entries(bag).some(([id,x])=>norm(id)===k||norm(x?.term)===k)){existing++;continue}
        bag[k]={...v,exam:kind,part,lineId:'goi-y-bai-noi-viet'};added++;
      }
      try{if(added)localStorage.setItem(key,JSON.stringify(bag))}catch{return 'Chưa lưu được. Không ghi đè dữ liệu cũ.'}
      return (added?'Đã thêm '+added+' từ. ':'')+(existing?existing+' từ đã có; giữ nguyên dữ liệu cũ.':'');
    }
    function scan(){
      for(const table of document.querySelectorAll('main .v25-study table[data-v700-vocab-enhanced="1"]')){
        if(!table.getClientRects().length||table.closest('.v25-study')?.querySelector('.ec700-sw-basket'))continue;
        const host=table.closest('.v25-study'),wrap=table.closest('.v25-scroll');if(!wrap||wrap.parentNode!==host)continue;
        const rows=[...table.querySelectorAll('tbody tr')].map(row=>{
          const td=row.cells[0],gloss=row.cells[1],term=clean(td?.querySelector('.v25-term')?.textContent),vi=clean(gloss?.querySelector('strong')?.textContent);
          const meta=[...td.querySelectorAll(':scope > small')].map(e=>clean(e.textContent));
          const exampleVi=clean(gloss?.querySelector('small')?.textContent);
          return {row,v:{term,vi,pos:meta[0]||'',ipa:meta[1]||'',en:clean(gloss?.querySelector('p')?.textContent),exampleVi:/chưa có dịch/i.test(exampleVi)?'':exampleVi}}
        }).filter(r=>r.v.term&&r.v.vi);
        if(!rows.length)continue;
        const panel=document.createElement('div');panel.className='ec700-sw-basket ec700-mini-actions';
        const status=document.createElement('p');status.setAttribute('role','status');status.className='ec700-sw-basket-status';
        const handles=[];
        const all=sayButton('Thêm tất cả vào giỏ ('+rows.length+')',()=>{status.textContent=save(rows.map(x=>x.v));refresh()});
        const go=document.createElement('a');go.href='./v700/vocab-study.html?scope=basket';go.textContent='Ôn giỏ từ';panel.append(all,go,status);
        for(const {row,v} of rows){
          const actions=row.querySelector('.v25-actions');if(!actions)continue;
          const add=sayButton('＋ Giỏ từ',()=>{status.textContent=save([v]);refresh()});add.dataset.ec700SwBasketTerm=norm(v.term);
          const detail=sayButton('Chi tiết',ev=>{const r=ev.currentTarget.getBoundingClientRect(),assist=window.EC260Assist;if(assist?.quick)assist.quick(v.term,{left:r.left,right:r.right,top:r.top,bottom:r.bottom});else assist?.lookup?.(v.term)});
          detail.dataset.ec700SwDetail=norm(v.term);actions.append(detail,add);handles.push([v,add]);
        }
        function refresh(){
          let bag={};try{bag=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
          const entries=Object.entries(bag);
          for(const [v,b] of handles){b.disabled=entries.some(([k,x])=>norm(k)===norm(v.term)||norm(x?.term)===norm(v.term));b.textContent=b.disabled?'✓ Trong giỏ':'＋ Giỏ từ'}
          all.disabled=handles.length>0&&handles.every(([,b])=>b.disabled);
        }
        host.insertBefore(panel,wrap);refresh();
      }
    }
    let timer;const queue=()=>{clearTimeout(timer);timer=setTimeout(scan,80)};
    const start=()=>{new MutationObserver(queue).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','data-v700-vocab-enhanced']});queue()};
    if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
  }
  if(typeof document!=='undefined'&&/\/(?:speaking-toeic-v700|writing-v700)\.html$/.test(location.pathname))outputBasket();

  return Object.freeze({speaking,speakingReview,writing});
})();
