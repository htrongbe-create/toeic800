"""Add bidirectional question navigation without changing bank, keys, grading or history."""
from pathlib import Path
import argparse, hashlib, re
def digest(b):return hashlib.sha256(b).hexdigest()
def replace(s, old, new):
    assert s.count(old)==1, (old[:150],s.count(old))
    return s.replace(old,new,1)
def between(s,start,end,new):
    a=s.index(start);b=s.index(end,a)
    return s[:a]+new+s[b:]
def tag(html,path,js):
    pat=r'(<script\b[^>]*\bsrc=")'+re.escape(path)+r'(?:\?[^"]*)?(")'
    html,n=re.subn(pat,lambda m:m[1]+path+'?v='+digest(js.encode())[:12]+m[2],html)
    assert n==1,(path,n)
    return html
def focus(s):
    s=replace(s,'spoken=false,sessionRight=0;','spoken=false,sessionRight=0,session=new Map();')
    s=replace(s,'function render(){stop();choice=null;checked=false;r=queue[pos];','function render(){stop();r=queue[pos];let savedItem=r&&session.get(r.id);choice=savedItem?.choice??null;checked=!!savedItem?.graded;')
    s=replace(s,"$('choices').querySelectorAll('input').forEach(x=>x.onchange=()=>{if(!checked){choice=Number(x.value);$('check').disabled=false}});$('check').disabled=true;$('check').hidden=false;$('next').hidden=true;$('status').textContent='Đang luyện '+queue.length+' mục.';",
      """$('choices').querySelectorAll('input').forEach(x=>{x.checked=choice===Number(x.value);x.onchange=()=>{if(!checked){choice=Number(x.value);session.set(r.id,{choice,graded:false});$('check').disabled=false}}});$('check').disabled=choice===null||checked;$('check').hidden=checked;
 $('previous').disabled=pos===0;$('next').disabled=pos===queue.length-1;$('next').hidden=false;$('finish-round').hidden=!queue.every(q=>session.get(q.id)?.graded);
 $('status').textContent='Đã kiểm tra '+[...session.values()].filter(x=>x.graded).length+'/'+queue.length+' mục.';if(checked)feedback(savedItem);""")
    s=replace(s,'pos=0;sessionRight=0;if(!queue.length)','pos=0;sessionRight=0;session=new Map();if(!queue.length)')
    s=replace(s,"const saved=EC450.save(state);$('source').innerHTML=","const saved=EC450.save(state);let item={choice,graded:true,result,saved};session.set(r.id,item);feedback(item);stats()}\nfunction feedback(item){const {result,saved}=item,ok=result.lastCorrect;$('source').innerHTML=")
    s=replace(s,"$('check').hidden=true;$('next').hidden=false;stats()}","$('check').hidden=true;$('finish-round').hidden=!queue.every(q=>session.get(q.id)?.graded);$('status').textContent='Đã kiểm tra '+[...session.values()].filter(x=>x.graded).length+'/'+queue.length+' mục.';}")
    s=replace(s,"$('next').onclick=()=>{pos++;render()};","$('previous').onclick=()=>{if(pos>0){pos--;render()}};$('next').onclick=()=>{if(pos<queue.length-1){pos++;render()}};$('finish-round').onclick=()=>{if(queue.every(q=>session.get(q.id)?.graded)){pos=queue.length;render()}};")
    return s
def mini(s):
    s=replace(s,"checked=false,chosen=null;","checked=false,chosen=null,session=new Map();")
    s=replace(s,"checked=false;chosen=null;stop();refreshStats();","stop();refreshStats();")
    s=replace(s,"const q=current(),r=record(q);","const q=current(),r=record(q),item=session.get(q.id);chosen=item?.choice??null;checked=!!item?.graded;")
    s=replace(s,"el.checked=false;el.disabled=false","el.checked=Number(el.value)===chosen;el.disabled=checked")
    s=replace(s,"$('check').disabled=true;$('retry').hidden=true;","$('check').disabled=checked||chosen===null;$('retry').hidden=!checked;")
    s=replace(s,"setSource('all');\n}","setSource('all');if(checked)solution(q,chosen===q.correct);\n}")
    s=replace(s,"progress[q.id]={attempts:","session.set(q.id,{choice:chosen,graded:true});progress[q.id]={attempts:")
    s=replace(s,"const sol=$('solution');sol.hidden=false;","solution(q,ok);\n}\nfunction solution(q,ok){const sol=$('solution');sol.hidden=false;")
    s=replace(s,"mode=m;pool=m===","session=new Map();mode=m;pool=m===")
    s=replace(s,"chosen=Number(input.value);$('check').disabled=false","chosen=Number(input.value);session.set(current().id,{choice:chosen,graded:false});$('check').disabled=false")
    s=replace(s,"$('retry').addEventListener('click',show);","$('retry').addEventListener('click',()=>{session.delete(current().id);show()});")
    return s
def grammar(s):
    s=replace(s,"<button id=\"next\" class=\"primary\" '+(!done?'disabled':'')+'>'+(pos===round.length-1?'Xem kết quả':'Câu sau →')+'</button>","<button id=\"next\" class=\"primary\" '+(pos===round.length-1?'disabled':'')+'>Câu sau →</button><button id=\"finish-round\" '+(at!==round.length?'disabled':'')+'>Xem kết quả</button>")
    s=replace(s,"$('next').onclick=()=>{if(done){pos++;draw()}};","$('next').onclick=()=>{if(pos<round.length-1){pos++;draw()}};$('finish-round').onclick=()=>{if(at===round.length){pos=round.length;draw()}};")
    return s
def guided(s):
    # Save per-group in-memory draft/checked view; only explicit Làm lại clears it.
    s=replace(s,"function resetGroup(){answers={};submitted=false;resetLine()}","const questionSessions=new Map();\nfunction saveQuestionSession(){if(mode==='questions'&&g())questionSessions.set(g().id,{answers:{...answers},submitted})}\nfunction restoreQuestionSession(){if(mode==='questions'&&questionSessions.has(g().id)){let t=questionSessions.get(g().id);answers={...t.answers};submitted=t.submitted}}\nfunction resetGroup(){answers={};submitted=false;resetLine()}")
    s=replace(s,"function navigate(ng,nl=0,ci=0){stop();gi=","function navigate(ng,nl=0,ci=0){saveQuestionSession();stop();gi=")
    s=replace(s,"resetGroup();renderDrill();window.scrollTo({top:0,behavior:'instant'})}","resetGroup();restoreQuestionSession();renderDrill();window.scrollTo({top:0,behavior:'instant'})}")
    s=replace(s,"if($('retry'))$('retry').onclick=()=>{resetGroup();renderDrill()};return}","if($('retry'))$('retry').onclick=()=>{questionSessions.delete(x.id);resetGroup();renderDrill()};return}")
    # mode controls preserve question session on mode switch and never reveal user answers until check.
    for old in ["mode=b.dataset.mode;resetGroup();renderDrill()"]:
        assert s.count(old)>=1
        s=s.replace(old,"saveQuestionSession();mode=b.dataset.mode;resetGroup();restoreQuestionSession();renderDrill()")
    s=replace(s,"<section class=\"question\">'+reviewButton","<section class=\"question\" data-nav-question=\"'+i+'\">'+reviewButton")
    s=replace(s,"</details>':'')+'</section>'}","</details>':'')+'<div class=\"ec-question-nav\" style=\"display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:12px 0\"><button type=\"button\" data-previous-question=\"'+i+'\" '+(i===0&&gi===0?'disabled':'')+'>← Câu trước</button><button type=\"button\" data-next-question=\"'+i+'\" '+(i===x.questions.length-1&&gi===pool.length-1?'disabled':'')+'>Câu sau →</button></div></section>'}")
    s=replace(s,"bindReview();if(isQ){M.querySelectorAll('[data-q]')","bindReview();if(isQ){const jumpQuestion=(i,d)=>{let target=i+d;if(target<0){if(gi===0)return;navigate(gi-1);target=g().questions.length-1}else if(target>=x.questions.length){if(gi===pool.length-1)return;navigate(gi+1);target=0}const hit=M.querySelector('[data-nav-question=\"'+target+'\"]');hit?.scrollIntoView({block:'start'});hit?.querySelector('h3')?.setAttribute('tabindex','-1');hit?.querySelector('h3')?.focus({preventScroll:true})};M.querySelectorAll('[data-previous-question]').forEach(b=>b.onclick=()=>jumpQuestion(+b.dataset.previousQuestion,-1));M.querySelectorAll('[data-next-question]').forEach(b=>b.onclick=()=>jumpQuestion(+b.dataset.nextQuestion,1));M.querySelectorAll('[data-q]')")
    return s
def timed(s):
    s=replace(s,"g.questions.forEach((q,i)=>host.append(options(g,q,number+i+1)));","""g.questions.forEach((q,i)=>host.append(options(g,q,number+i+1)));
 const min=0,max=active.groups.length-1;
 const jump=(i,d)=>{let target=i+d;if(target<0){if(playing||position<=min)return;go(position-1);target=active.groups[position].questions.length-1}else if(target>=g.questions.length){if(playing||position>=max)return;go(position+1);target=0}const h=$('group').querySelectorAll('.question')[target]?.querySelector('h3');if(h){h.tabIndex=-1;h.scrollIntoView({block:'start'});h.focus({preventScroll:true})}};
 [...host.querySelectorAll('.question')].forEach((row,i)=>{const bar=node('div','','ec-question-nav');bar.style.cssText='display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:12px';for(let d of [-1,1]){const b=node('button',d<0?'← Câu trước':'Câu sau →');b.type='button';b.dataset.questionStep=String(d);b.disabled=d<0?i===0&&(position===min||playing):i===g.questions.length-1&&(position===max||playing);b.onclick=()=>jump(i,d);bar.append(b)}row.append(bar)});""")
    return s
def strict(s):
    # Use existing phase/unlocked group handlers as the single authorization gate.
    start=s.index('function draw()')
    end=s.index('function showReview()',start)
    chunk=s[start:end]
    old=' renderSheet();'
    assert chunk.count(old)==1
    chunk=chunk.replace(old,""" const host=$('question'),rows=[...host.querySelectorAll('fieldset')];
 const jump=(i,d)=>{if(core.phase(record.start,Date.now())!==phase){tick();return}let target=i+d;if(target<0||target>=rows.length){const arrow=$(d<0?'prev':'next');if(!arrow||arrow.disabled)return;const before=current;arrow.click();if(before===current)return;target=d<0?host.querySelectorAll('fieldset').length-1:0}const legend=host.querySelectorAll('fieldset')[target]?.querySelector('legend');if(legend){legend.tabIndex=-1;legend.scrollIntoView({block:'start'});legend.focus({preventScroll:true})}};
 rows.forEach((row,i)=>{const bar=document.createElement('div');bar.className='ec-question-nav';bar.style.cssText='display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:12px';for(let d of [-1,1]){const b=document.createElement('button');b.type='button';b.dataset.questionStep=String(d);b.textContent=d<0?'← Câu trước':'Câu sau →';b.disabled=d<0?i===0&&$('prev').disabled:i===rows.length-1&&$('next').disabled;b.onclick=()=>jump(i,d);bar.append(b)}row.append(bar)});
 renderSheet();""")
    return s[:start]+chunk+s[end:]

def install(site):
    changed={}
    def patch(jsfile,fn,htmlfile=None,htmltransform=lambda x:x):
        old=(site/jsfile).read_text();js=fn(old);assert js!=old;changed[jsfile]=js
        if htmlfile:
            html=(site/htmlfile).read_text();new=tag(htmltransform(html),Path(jsfile).name,js);assert new!=html;changed[htmlfile]=new
    def focus_html(s):
        s=replace(s,'<div class="controls"><button id="check" class="primary" disabled>Kiểm tra</button><button id="next" hidden>Câu tiếp →</button></div>',
          '<div class="controls" role="group" aria-label="Điều hướng câu hỏi"><button type="button" id="previous" disabled>← Câu trước</button><button type="button" id="check" class="primary" disabled>Kiểm tra</button><button type="button" id="next">Câu sau →</button><button type="button" id="finish-round" hidden>Kết thúc buổi</button></div>')
        return s
    patch('v450/focus.js',focus,'v450/focus.html',focus_html)
    patch('v700/mini-listening.js',mini,'v700/mini-listening.html')
    patch('v700/grammar-practice.js',grammar,'v700/grammar-practice.html')
    patch('v201/v700-app.js',guided)
    patch('v700/timed-practice.js',timed,'v700/timed-practice.html')
    patch('v600/strict.js',strict,'v600/strict.html')
    # Generated V700 practice entry points refer to shared script with varying cache tokens.
    for p in ['v201/v700.html']:
        html=(site/p).read_text()
        pat=r'(<script\b[^>]*\bsrc=")([^"]*v700-app\.js)(?:\?[^"]*)?(")'
        new,n=re.subn(pat,lambda m:m[1]+m[2]+'?v='+digest(changed['v201/v700-app.js'].encode())[:12]+m[3],html)
        assert n==1,(p,n);changed[p]=new
    before={p.relative_to(site).as_posix():(p.stat().st_size,digest(p.read_bytes())) for p in site.rglob('*') if p.is_file()}
    for k,v in changed.items():(site/k).write_text(v)
    after={p.relative_to(site).as_posix():(p.stat().st_size,digest(p.read_bytes())) for p in site.rglob('*') if p.is_file()}
    assert before.keys()==after.keys() and {p for p in before if before[p]!=after[p]}==set(changed)
    assert sum(x[0] for x in after.values())<980_000_000
    print('PASS question navigation: 12 UI payloads only; all banks/audio/score keys unchanged',sorted(changed))
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('site',type=Path);install(a.parse_args().site)
