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
    return '<div class="ec700-guide ec700-review"><h3>Phát triển từ mẫu</h3>'+core+'<p>'+esc(tips[q.part]||'')+'</p><p class="ec700-sub">Mẫu có sẵn ở trên là tài liệu tự biên soạn; đây không phải điểm chấm phát âm.</p></div>';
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
      detail('3. Tự rà yêu cầu trước khi nộp',checklist(req))+'</section>';
  }
  return Object.freeze({speaking,speakingReview,writing});
})();
