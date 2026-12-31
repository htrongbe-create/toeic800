(()=>{'use strict';const $=id=>document.getElementById(id),E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}},save=(k,val)=>{try{localStorage.setItem(k,JSON.stringify(val));return true}catch{return false}},REC='ec-v201-exam-drill-v1',REV='ec-v700-review-v1';
let bank=[],topics=[],round=[],pos=0,answers={},order={},start=0,score=0;
const goodObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
function record(){let r=read(REC,{});return goodObj(r)?{...r,groups:goodObj(r.groups)?r.groups:{},lines:goodObj(r.lines)?r.lines:{}}:{groups:{},lines:{}}}
function reviewBook(){let r=read(REV,{});return goodObj(r)?r:{}}
const key=q=>'question:'+q.id;
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const rules={
 'Từ loại':'Nhìn vị trí chỗ trống: mạo từ + tính từ + danh từ; trạng từ bổ nghĩa động từ, tính từ hoặc trạng từ khác. Kiểm tra nghĩa sau khi xác định loại từ.',
 'Giới từ':'Giới từ thường đứng trước danh từ, cụm danh từ hoặc V-ing. Đọc cụm từ đi kèm và quan hệ thời gian, nơi chốn hoặc nguyên nhân.',
 'Liên từ':'Liên từ nối mệnh đề hoặc thành phần ngang hàng. Xác định hai vế câu và quan hệ nguyên nhân, tương phản, điều kiện hoặc thời gian.',
 'Thì':'Xác định trục thời gian và dấu hiệu thời điểm. Kiểm tra các hành động diễn ra trước, trong hay sau mốc được nhắc đến.',
 'Bị động':'Dạng bị động dùng be + quá khứ phân từ. Chọn dạng be theo chủ ngữ và thời gian; khi chủ ngữ nhận tác động, xem xét bị động.',
 'Mệnh đề quan hệ':'Xác định danh từ đứng trước và thành phần còn thiếu trong mệnh đề để chọn who, which, that hoặc cách rút gọn thích hợp.',
 'Đại từ':'Kiểm tra chức năng làm chủ ngữ, tân ngữ, sở hữu hoặc phản thân và đối tượng mà đại từ thay thế.',
 'So sánh':'Xác định so sánh hơn, nhất hoặc bằng. Nhìn dấu hiệu như than, as…as, the most và kiểm tra dạng của tính từ/trạng từ.',
 'Điều kiện':'Xác định điều kiện có thật, giả định hiện tại hoặc giả định quá khứ để phối hợp đúng thì của hai mệnh đề.',
 'Hòa hợp':'Xác định danh từ chính của chủ ngữ và số ít/số nhiều, tránh bị nhiễu bởi cụm giới từ hoặc mệnh đề chen vào.',
 'Cụm danh từ':'Tìm danh từ chính và thành phần bổ nghĩa trước/sau. Kiểm tra tính đếm được và hạn định.',
 'Cụm động từ':'Đọc cụm động từ trong ngữ cảnh; kiểm tra tiểu từ đi cùng và vị trí tân ngữ.',
 'Từ vựng':'Đọc toàn câu, xác định sắc thái nghĩa và cụm từ tự nhiên. Loại đáp án sai nghĩa trước.',
 'Động từ':'Kiểm tra dạng động từ theo chủ ngữ, thì và cấu trúc đi sau: to-infinitive, bare infinitive, gerund hoặc quá khứ phân từ.',
 'Mạo từ':'A/an dùng với danh từ đếm được số ít chưa xác định; the dùng khi đối tượng đã xác định. Xem cả trường hợp không dùng mạo từ.',
 'Tính từ':'Tính từ thường bổ nghĩa cho danh từ hoặc đứng sau linking verbs như be, seem và become. Kiểm tra nghĩa chủ động hay bị động của tính từ phân từ.',
 'Trạng từ':'Trạng từ thường bổ nghĩa cho động từ, tính từ, trạng từ hoặc cả mệnh đề. Không mặc định mọi từ kết thúc -ly đều là trạng từ.',
 'Phân từ':'V-ing thường diễn tả nghĩa chủ động và đang diễn ra; V3 thường diễn tả nghĩa bị động hoặc hoàn tất. Kiểm tra chủ thể được bổ nghĩa.',
 'Đảo ngữ':'Sau một số trạng từ phủ định ở đầu câu, đảo trợ động từ đứng trước chủ ngữ rồi dùng dạng động từ phù hợp.',
 'Song song':'Các thành phần cùng vai trò nối bằng and, or hoặc cặp liên từ cần có cấu trúc ngữ pháp tương thích.',
 'Mệnh đề':'Mệnh đề cần cấu trúc chủ ngữ và động từ phù hợp; chọn từ nối theo chức năng, vị trí và nghĩa.',
 'Cấu trúc':'Xác định cấu trúc câu và yêu cầu của động từ hoặc tính từ đi trước chỗ trống; đọc lời giải để ghi nhớ mẫu cụ thể.',
 'Hỗn hợp':'Nhìn vị trí chỗ trống, đọc toàn câu, loại lựa chọn không đúng ngữ pháp rồi chọn theo nghĩa. Nhóm này chưa có nhãn chuyên đề cụ thể trong kho gốc.'
};
// Consolidate explicitly labeled subtypes only. Unlabeled questions stay mixed.
function topicFor(g){let t=String(g.topic||'').trim();if(!t||['Hoàn thành câu','Ngữ pháp & từ vựng'].includes(t))return 'Hỗn hợp';
 const groups=[
 ['Từ loại',/^(Từ loại|Dạng từ)/i],
 ['Từ vựng',/^(Từ vựng|Cụm từ|Collocation|Ngữ nghĩa|So sánh ngữ nghĩa|Thành ngữ)/i],
 ['Giới từ',/^(Giới từ|Cụm giới từ|Cấu trúc despite)/i],
 ['Mệnh đề quan hệ',/^(Mệnh đề quan hệ|Đại từ quan hệ|Rút gọn quan hệ)/i],
 ['Liên từ',/^(Liên từ|Từ nối|Cặp liên từ|Trạng từ liên kết)/i],
 ['Thì',/^Thì/i],['Bị động',/^(Bị động|Động từ bị động|Thể bị động)/i],
 ['Đại từ',/^(Đại từ|Tính từ sở hữu)/i],
 ['So sánh',/^So sánh/i],['Điều kiện',/^(Điều kiện|Câu điều kiện)/i],
 ['Hòa hợp',/^(Hòa hợp|Chủ vị|Số ít số nhiều)/i],
 ['Cụm danh từ',/^(Cụm danh từ|Danh từ số nhiều|Danh từ|Lượng từ|Định lượng|Từ chỉ lượng|Số lượng)/i],
 ['Cụm động từ',/^Cụm động từ/i],
 ['Động từ',/^(Động từ|Danh động từ|V-ing|Cấu trúc động từ)/i],
 ['Mạo từ',/^(Mạo từ|Định từ)/i],
 ['Tính từ',/^(Tính từ|Cụm tính từ)/i],
 ['Trạng từ',/^(Trạng từ|Phó từ|Cụm trạng từ)/i],
 ['Phân từ',/^(Phân từ|Mệnh đề rút gọn|Rút gọn mệnh đề)/i],
 ['Đảo ngữ',/^Đảo ngữ/i],['Song song',/^(Song song|Cấu trúc song song)/i],
 ['Mệnh đề',/^Mệnh đề/i],['Cấu trúc',/^(Cấu trúc|Trật tự từ|Bổ ngữ)/i]
 ];return groups.find(([,re])=>re.test(t))?.[0]||t}

function valid(g){return g?.track==='toeic'&&g.exam_type==='LR'&&g.part===5&&/^LR\d{2}$/.test(g.exam)&&Array.isArray(g.questions)&&g.questions.length===1&&typeof g.questions[0].id==='string'&&Array.isArray(g.questions[0].options)&&g.questions[0].options.length===4&&Number.isInteger(g.questions[0].correct)&&g.questions[0].correct>=0&&g.questions[0].correct<4}
function stats(){const r=record(),rev=reviewBook();$('stat-total').textContent=bank.length;$('stat-done').textContent=bank.filter(x=>r.groups[x.g.id]?.done).length;$('stat-wrong').textContent=bank.filter(x=>rev[key(x.q)]?.wrong).length}
function pool(){const r=record(),b=reviewBook(),topic=$('topic').value,filter=$('filter').value;return bank.filter(x=>(topic==='all'||x.topic===topic)&&(filter==='all'||filter==='new'&&!r.groups[x.g.id]?.done||filter==='wrong'&&b[key(x.q)]?.wrong||filter==='marked'&&b[key(x.q)]?.marked))}
function filters(){const n=pool().length;$('selected-count').textContent=n+' câu phù hợp';$('start-round').disabled=n===0;stats();$('topics').innerHTML='<button data-topic="all" class="'+($('topic').value==='all'?'active':'')+'">Tổng hợp <b>'+bank.length+'</b></button>'+topics.map(([t,c])=>'<button data-topic="'+E(t)+'" class="'+($('topic').value===t?'active':'')+'">'+E(t)+' <b>'+c+'</b></button>').join('');$('topics').querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>{$('topic').value=b.dataset.topic;filters()})}
function updateReview(x,changes){const b=reviewBook(),id=key(x.q),old=b[id]||{},item={...old,kind:'question',id:x.q.id,exam:x.g.exam,part:5,group:x.group,line:1,updated:Date.now(),...changes};if(item.wrong||item.marked)b[id]=item;else delete b[id];return save(REV,b)}
function persistAnswer(x,selected){const r=record(),ok=selected===x.q.correct;r.groups[x.g.id]={...r.groups[x.g.id],done:true,correct:Number(ok),total:1,last:Date.now(),answers:{[x.q.id]:selected}};const recOK=save(REC,r),revOK=updateReview(x,{wrong:!ok});return recOK&&revOK}
function begin(){const rows=pool(),quantity=Number($('quantity').value);if(!rows.length){$('notice').textContent='Không có câu phù hợp.';return}round=shuffle(rows).slice(0,quantity);pos=0;answers={};order=Object.fromEntries(round.map(x=>[x.q.id,shuffle([0,1,2,3])]));score=0;start=Date.now();$('notice').textContent='Đã tạo '+round.length+' câu khác nhau trong lượt, đảo vị trí đáp án.';draw()}
function theory(t){return rules[t]||'Xác định cấu trúc hoặc cụm từ đang được kiểm tra. Đọc giải thích của câu sau khi trả lời để ghi nhớ quy tắc áp dụng.'}
function summary(){const count=Object.keys(answers).length,mins=Math.round((Date.now()-start)/60000);$('practice').innerHTML='<h2>Kết quả lượt luyện</h2><div class="feedback"><b>'+score+'/'+count+' câu đúng</b><p>'+Math.round(score/Math.max(1,count)*100)+'% · '+mins+' phút · lỗi đã lưu để luyện lại.</p></div><div class="toolbar"><button id="again" class="primary">Lượt câu mới</button><button id="onlywrong">Mở câu cần ôn</button><a class="btn" href="../v201/v700.html?skill=reading&part=5&review=1">Ôn lỗi V700</a></div>';$('again').onclick=begin;$('onlywrong').onclick=()=>{$('filter').value='wrong';filters();if(pool().length)begin();else $('notice').textContent='Không còn câu sai trong bộ lọc này.'};filters()}
function draw(){if(!round.length){$('practice').innerHTML='<h2>Sẵn sàng luyện Part 5</h2><p class="muted">Chọn chuyên đề và số câu phía trên, rồi bắt đầu. Đáp án, lời giải và từ vựng chỉ hiện sau khi trả lời.</p>';return}if(pos>=round.length)return summary();const x=round[pos],q=x.q,selected=answers[q.id],done=typeof selected==='number',marked=!!reviewBook()[key(q)]?.marked,seq=order[q.id],at=Object.keys(answers).length;
 let options=seq.map((original,display)=>'<button data-answer="'+display+'" '+(done?'disabled':'')+' class="'+(done?original===q.correct?'correct':original===selected?'wrong':'':'')+'"><span class="option-badge">'+String.fromCharCode(65+display)+'</span><span>'+E(q.options[original].en)+(done&&q.options[original].vi?'<small class="muted" style="display:block">'+E(q.options[original].vi)+'</small>':'')+'</span></button>').join('');
 let words=done?EC201.suggest(q.en+' '+q.options[q.correct].en,[],4):[];
 $('practice').innerHTML='<div class="titlebar"><div><span class="tag">'+E(x.topic)+'</span> <span class="muted">'+E(x.g.exam)+' · Part 5 · '+E(x.g.topic||'Không nhãn')+'</span></div><button id="mark" aria-pressed="'+marked+'">'+(marked?'★ Đã đánh dấu':'☆ Đánh dấu')+'</button></div><progress class="progress" value="'+at+'" max="'+round.length+'"></progress><p class="muted">Câu '+(pos+1)+'/'+round.length+' · '+score+'/'+at+' đúng</p><details class="topic-card"><summary>Quy tắc cần nhớ</summary><p>'+E(theory(x.topic))+'</p></details><p class="question" lang="en">'+E(q.en)+'</p><div class="option-list">'+options+'</div>'+(done?'<div class="feedback '+(selected===q.correct?'':'bad')+'"><b>'+(selected===q.correct?'Chính xác!':'Chưa đúng')+' · '+String.fromCharCode(65+seq.indexOf(q.correct))+'. '+E(q.options[q.correct].en)+'</b><p>'+E(q.why||q.focus||'Đáp án từ kho gốc.')+'</p><p><b>Dịch câu:</b> '+E(q.vi||'Chưa có bản dịch riêng.')+'</p></div>'+(words.length?'<h3>Từ vựng nên học</h3>'+words.map(v=>'<div class="list-item"><b>'+E(v.en)+'</b><span>'+E(v.vi||'')+' · '+E(v.pos||'')+'</span> '+EC201.button(v.en)+'</div>').join('')+'<a class="btn" href="vocab-study.html">Mở học từ vựng</a>':''):'<p class="muted">Chọn một đáp án để xem giải thích.</p>')+'<div class="navfoot"><button id="prev" '+(pos===0?'disabled':'')+'>← Câu trước</button><a class="btn" href="../v201/v700.html?skill=reading&amp;exam='+E(x.g.exam)+'&amp;part=5&amp;mode=questions&amp;group='+x.group+'">Mở câu trong đề gốc</a><button id="next" class="primary" '+(!done?'disabled':'')+'>'+(pos===round.length-1?'Xem kết quả':'Câu sau →')+'</button></div>';
 $('mark').onclick=()=>{if(updateReview(x,{marked:!marked})){draw();stats()}else $('notice').textContent='Không lưu được dấu sao.'};
 $('practice').querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>{if(done)return;let answer=seq[Number(b.dataset.answer)];if(!Number.isInteger(answer))return;answers[q.id]=answer;if(answer===q.correct)score++;$('notice').textContent=persistAnswer(x,answer)?'Đã lưu kết quả vào tiến độ V700.':'Không lưu được trên thiết bị.';draw();stats()});
 $('prev').onclick=()=>{if(pos>0){pos--;draw()}};$('next').onclick=()=>{if(done){pos++;draw()}};
}
$('theme-toggle').onclick=()=>{let t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;save('ec-v201-theme',t)};document.documentElement.dataset.theme=read('ec-v201-theme','light')==='dark'?'dark':'light';
fetch('../v86/v86-toeic.json').then(r=>{if(!r.ok)throw Error('Không tải được kho');return r.json()}).then(d=>{
 const groups=d.lessons.filter(valid),counters={},seen=new Set();bank=groups.map(g=>{const group=(counters[g.exam]||0)+1;counters[g.exam]=group;return {g,q:g.questions[0],group,topic:topicFor(g)}}).filter(x=>{if(seen.has(x.q.id))return false;seen.add(x.q.id);return true});
 const count={};for(let x of bank)count[x.topic]=(count[x.topic]||0)+1;topics=Object.entries(count).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 $('topic').innerHTML='<option value="all">Tổng hợp Part 5</option>'+topics.map(([t,c])=>'<option value="'+E(t)+'">'+E(t)+' ('+c+')</option>').join('');
 $('topic').onchange=filters;$('filter').onchange=filters;$('quantity').onchange=filters;$('start-round').onclick=begin;filters();draw();
}).catch(e=>{$('practice').textContent='Không tải được ngân hàng Part 5. '+e.message;$('start-round').disabled=true});
})();
