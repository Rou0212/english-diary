'use strict';
const moods=['開心','平靜','疲累','難過','生氣'];
const moodSymbols=['😊','🙂','😪','😢','😠'];
const moodLabel=m=>moods.includes(m)?moodSymbols[moods.indexOf(m)]+' '+m:'';
function journalPrompt(){
  return `<section class="paper row prompt"><div><h3>今天想記錄什麼？</h3><p>寫一段英文，挑一句練習說出來。</p></div><a class="secondary" href="#write">${icon('edit',18)}開始寫日記</a></section>`;
}
function entryList(entries){
  return `<div class="entries">${entries.map(e=>`<a class="paper" href="#entry/${esc(e.id)}">
    <div class="meta">${esc(e.date)}　${moodLabel(e.mood)}</div>
    <h3>${esc(e.title || '無標題')}</h3><p>${esc(e.content)}</p>
  </a>`).join('')}</div>`;
}
function journal(){
  main.innerHTML=`<h1>我的日記</h1><p class="sub">日記只存在這個瀏覽器。打開一篇，就能用自己的句子練口說。</p>
    <div class="actions filters">${['全部',...moods].map(m=>btn('filter',moodLabel(m)||m,'','secondary small',m)).join('')}</div>
    <div id="entries"></div>`;
  const update=(filter)=>{
    const entries=getEntries().filter(e=>filter==='全部'||e.mood===filter);
    document.querySelectorAll('[data-do="filter"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===filter)));
    $('#entries').innerHTML=entries.length?entryList(entries):filter==='全部'?journalPrompt():'<p>這個心情還沒有日記。</p>';
  };
  $('.filters').onclick=e=>{
    const b=e.target.closest('button');
    if(b) update(b.dataset.val);
  };
  update('全部');
}
function checkInfo(entry) {
  if(!entry?.corrections && !entry?.encouragement) return null;
  return {corrections:entry.corrections||[],encouragement:entry.encouragement,source:entry.correctionsSource || 'mock',notice:entry.notice};
}
function suggestions(result){
  if(!result)return '';
  if(result.source==='mock')return '<p class="fine">舊版的示範例句已隱藏。請編輯日記並重新檢查，取得與內文相符的建議。</p>';
  const line=(label,text,practice)=>text?`<div class="suggest"><div><span class="meta">${label}</span><div lang="en">${esc(text)}</div></div><div class="actions">${listen(text,'','square')}${practice?btn('practice','跟讀','mic','secondary small',text)+favorite(text):''}</div></div>`:'';
  return `<section class="paper checks">
    <h3>${result.source==='ai'?'AI':'本機'}檢查結果</h3>
    <p>${esc(result.encouragement || '')}</p>
    ${result.corrections.length?result.corrections.map(r=>`<article>
      ${line('原句',r.original,false)}${line('修正版',r.corrected,true)}
      <p class="reason"><b>${esc(r.grammarType)}</b>　${esc(r.explanation)}</p>
      ${r.natural!==r.corrected?line('更自然的說法',r.natural,true):''}
    </article>`).join(''):'<p>這次沒有找到需要修改的地方。</p>'}
    <p class="fine">${esc(result.notice||'')}</p></section>`;
}
function modeText(){return prefs.online?'使用 AI 檢查，會傳送標題、心情與內文至文法服務。':'目前使用本機規則。可到練習設定開啟 AI 檢查。';}
function editor(id){
  const entry=loadEntries().find(e=>e.id===id);
  if(id && !entry) return journal();
  const key='englishDiary_draft_v1_'+(id||'new');
  const draft=readData(key,{});
  const d=draft.content!=null ? draft : entry||{};
  let mood=d.mood || '', result=checkInfo(d), revision=0;
  main.classList.add('narrow');
  main.innerHTML=`${back(id?'entry/'+id:'journal',id?'日記內容':'我的日記')}<h1>${entry?'編輯日記':'寫日記'}</h1>
    <section class="paper form">
      <label>日期<input type="date" id="date" value="${esc(d.date||todayStr())}"></label>
      <div><b>今天的心情</b>
        <div class="actions moods">${moods.map(m=>btn('mood',moodLabel(m),'','secondary small',m)).join('')}</div></div>
      <label>標題<input id="title" value="${esc(d.title||'')}" placeholder="給今天取個標題（選填）"></label>
      <label>英文日記<textarea lang="en" id="content" placeholder="Today, I …" rows="7">${esc(d.content||'')}</textarea></label>
      <div class="row fine"><span id="mode">${modeText()}</span>${btn('settings','練習設定','settings','plain')}</div>
      <div class="actions">
        ${btn('grammar','檢查英文','check','secondary')}${btn('draft-practice','逐句跟讀','mic','secondary')}${btn('save-entry','儲存日記','book','primary')}
      </div>
    </section><div id="feedback" aria-live="polite">${suggestions(result)}</div>`;
  const form=$('.form'), feedback=$('#feedback'),content=$('#content'),title=$('#title'),date=$('#date');
  const snapshot=()=>({date:date.value||todayStr(),mood,title:title.value,content:content.value,
    corrections:result?.corrections??null,correctionsSource:result?.source??null,encouragement:result?.encouragement??null,notice:result?.notice||''});
  function changed(){
    revision++;
    result=null;
    feedback.innerHTML='';
    writeData(key,snapshot());
  }
  form.oninput=changed;
  const selectMood=()=>form.querySelectorAll('[data-do="mood"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===mood)));
  selectMood();
  form.onclick=async e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const action=b.dataset.do;
    if(action==='mood'){mood=b.dataset.val;selectMood();changed();return;}
    if(action==='settings')return;
    const values=snapshot();
    values.content=values.content.trim();values.title=values.title.trim();
    if(!values.content){showToast('請先寫一點英文。');content.focus();return;}
    if(action==='grammar'){
      const token=revision;
      b.disabled=true;
      feedback.innerHTML='<p>正在檢查英文…</p>';
      try {
        const response=await DiaryGrammar.check(values,{online:prefs.online});
        if(token!==revision||!form.isConnected) return;
        result=response;
        writeData(key,snapshot());
        feedback.innerHTML=suggestions(result);
        feedback.scrollIntoView({block:'nearest'});
      } finally {b.disabled=false;}
    }
    if(action==='draft-practice') practiceSentences(values);
    if(action==='save-entry'){
      if(!mood) return showToast('請選擇今天的心情。');
      const entries=loadEntries(), now=Date.now();
      const data={...entry,...values,id:id||uid(),createdAt:entry?.createdAt||now,updatedAt:now};
      const n=entries.findIndex(e=>e.id===id);
      if(n>=0)entries[n]=data; else entries.push(data);
      if(!saveEntries(entries))return;
      try{localStorage.removeItem(key);}catch{}
      showToast('日記已儲存');
      location.hash='entry/'+data.id;
    }
  };
}
function linesForEntry(e){
  const results=checkInfo(e);
  const corrections=results?.source==='mock'?[]:results?.corrections||[];
  return DiaryGrammar.sentences(e.content).filter(t=>/[a-z]/i.test(t)).map(original=>{
    const fixed=corrections.find(c=>c.original===original)?.corrected;
    return {en:fixed||original,zh:'',original:fixed&&fixed!==original?original:''};
  });
}
function practiceSentences(e,start=0){
  const lines=linesForEntry(e);
  if(!lines.length)return showToast('請先寫一個英文句子。');
  startSession(lines,{label:'日記跟讀',start});
}
function practiceEntry(id){
  const e=loadEntries().find(x=>x.id===id);
  if(e)practiceSentences(e);
}
function detail(id){
  const e=loadEntries().find(x=>x.id===id);
  if(!e)return journal();
  const lines=linesForEntry(e);
  main.classList.add('narrow');
  main.innerHTML=`${back('journal','我的日記')}
    <section class="paper detail">
    <div class="row"><span class="meta">${esc(e.date)}　${moodLabel(e.mood)}</span><a class="plain" href="#write/${esc(id)}">${icon('edit',18)}編輯</a></div>
    <h1>${esc(e.title || '無標題')}</h1>
    <p class="original" lang="en">${esc(e.content)}</p>
    <div class="actions"><a href="#chat/diary/${esc(id)}" class="primary">${icon('chat')}日記延伸對話</a>${btn('use-entry','逐句跟讀','mic','secondary',id)}${listen(e.content,'朗讀全文')}<a href="#talk/day/${esc(id)}" class="plain">${icon('chat')}固定問答</a></div>
    </section>
    ${suggestions(checkInfo(e))}
    ${lines.length?heading('挑一句練口說')+lines.map((l,i)=>`<section class="paper saved row">
      <div>${l.original?'<span class="meta">修正版</span>':''}<h3 lang="en">${esc(l.en)}</h3></div>
      <div class="actions">${listen(l.en,'','square')}${btn('line','跟讀','mic','secondary small',i)}${favorite(l.en)}</div>
    </section>`).join(''):''}
    ${btn('remove','刪除日記','bin','plain danger')}`;
  document.querySelectorAll('[data-do="line"]').forEach(b=>b.onclick=()=>practiceSentences(e,Number(b.dataset.val)));
  $('[data-do="remove"]').onclick=()=>{
    if(!confirm('確定刪除這篇日記和它的草稿嗎？另外收藏或排入複習的句子仍可能保留。'))return;
    if(!saveEntries(loadEntries().filter(x=>x.id!==id)))return;
    writeData(recallKey,reviews().filter(r=>r.source!==id));
    try{localStorage.removeItem('englishDiary_draft_v1_'+id);}catch{}
    location.hash='journal';
  };
}
