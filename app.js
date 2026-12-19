'use strict';
const navItems=[
  ['home','home','今日練習'],['scenes','chat','情境對話'],['journal','book','我的日記'],
  ['saved','save','句子收藏'],['stats','chart','學習紀錄']
];
$('#nav').innerHTML=navItems.map(([id,s,label])=>`<a href="#${id}">${icon(s)}${label}</a>`).join('');
$('#tools').innerHTML=`${btn('settings','','settings','square','','練習設定')}<a class="primary small" href="#write">${icon('edit',18)}寫日記</a>`;

function heading(title,right=''){
  return `<div class="row heading"><h2>${title}</h2>${right}</div>`;
}
function sceneCards(limit=6) {
  const done=new Set(Object.values(getLog()).flatMap(day=>day.scenes));
  return `<div class="sceneGrid">${SCENES.slice(0,limit).map((s,i)=>`
    <a class="scene" href="#talk/${s.id}">
      <div class="picture"><div class="art a${i}"></div><span class="tag">${s.level}</span></div>
      <div class="caption">
        <div><h3>${s.title}</h3><span class="meta">${icon('chat',16)}${s.turns.length} 輪對話${done.has(s.id)?'　已練習':''}</span></div>
        <span class="launch">${icon('play',16,true)}</span>
      </div>
    </a>`).join('')}</div>`;
}
function home(){
  const daily=getTodaySentence(), log=loadDailyTaskLog(), done=log[todayStr()];
  const recent=getEntries().slice(0,3);
  const streak=calcDailyTaskStreak(log);
  main.innerHTML=`<section class="hero">
    <div class="heroArt"></div>
    <div class="heroContent">
      <div class="heroLabel">${icon(done?'check':'sun',21)}${done?'今日跟讀完成':'每日一句'} <span>${streak?'已連續跟讀 '+streak+' 天':new Intl.DateTimeFormat('zh-TW',{month:'long',day:'numeric',weekday:'short'}).format(new Date())}</span></div>
      <h1 lang="en">${esc(daily.en)}</h1>
      <p>${daily.zh}</p>
      <div class="actions">
        <a class="primary" href="#daily">${icon('mic')}${done?'再次跟讀':'開始跟讀'}</a>
        ${listen(daily.en,'聽示範','white')}${favorite(daily.en,daily.zh)}
      </div>
    </div></section>
    ${heading('情境對話','<a href="#scenes">查看全部 '+icon('right',18)+'</a>')}
    ${sceneCards(3)}
    ${heading('我的日記','<a href="#journal">全部日記 '+icon('right',18)+'</a>')}
    ${recent.length?entryList(recent):journalPrompt()}`;
}
function library(){
  main.innerHTML=`<h1>情境對話</h1><p class="sub">選一個場景，聽對方說完後，用自己的話回答。想不到怎麼說時，可以打開提示。</p>${sceneCards()}`;
}
function saved(){
  const list=getFavs();
  main.innerHTML=`<div class="row"><h1>句子收藏</h1>${list.length?btn('review','遮住英文練習','eye','primary small'):''}</div>
    <p class="sub">把日記裡的好句、每日一句和情境範例收在一起。</p>
    ${list.length?list.map(({en,zh})=>`<section class="paper row saved">
      <div><h3 lang="en">${esc(en)}</h3><p>${esc(zh)}</p></div>
      <div class="actions">${listen(en,'','square')}${btn('practice','跟讀','mic','secondary',en)}${favorite(en,zh)}</div>
    </section>`).join(''):`<div class="paper empty">${icon('save',32)}<h3>還沒有收藏句子</h3><p>試著點一下每日一句旁的書籤，之後就能從這裡複習。</p><a href="#home" class="secondary">回到每日一句</a></div>`}`;
}
function stats(){
  const entries=loadEntries(),daily=loadDailyTaskLog(), log=getLog();
  const days=Object.values(log);
  const errors=calcGrammarStats(entries),words=calcLearnedWords(entries);
  const week=Array.from({length:7},(_,i)=>{
    const d=new Date();
    d.setDate(d.getDate()+i-6);
    const date=d.toLocaleDateString('sv-SE');
    return {d,n:log[date]?.attempts||0};
  });
  const peak=Math.max(1,...week.map(x=>x.n));
  const metrics=(pairs)=>`<div class="metrics">${pairs.map(([num,label])=>`<div><strong>${num}</strong>${label}</div>`).join('')}</div>`;
  main.innerHTML=`<h1>學習紀錄</h1>
  ${heading('口說練習')}
  <section class="paper">
    ${metrics([[days.reduce((n,d)=>n+d.attempts,0),'口說次數'],[calcDailyTaskStreak(daily),'連續跟讀天數'],[Object.values(daily).filter(Boolean).length,'累積跟讀天數'],[new Set(days.flatMap(d=>d.scenes)).size+' / 6','完成情境']])}
    <h3>近七天口說次數</h3>
    <div class="week">${week.map(({d,n})=>`<div><b>${n}</b><i style="height:${Math.max(3,n/peak*65)}px"></i>${d.getMonth()+1}/${d.getDate()}</div>`).join('')}</div>
    <p class="fine">口說次數包含每次完成的錄音或語音辨識。連續跟讀以每日一句計算。</p>
  </section>
  ${heading('英文日記')}
  <section class="paper">
  ${metrics([[entries.length,'總篇數'],[calcStreak(entries),'連續寫作天數'],[entries.filter(e=>['ai','local'].includes(e.correctionsSource)).length,'已檢查篇數'],[getFavs().length,'收藏句數']])}
  <h3>常見文法問題</h3>${errors.map(([k,n])=>`<div class="row issue"><span>${esc(k)}</span><b>${n} 次</b></div>`).join('')||'<p>檢查英文並儲存日記後，會在這裡統計修正過的句型。</p>'}
  <h3>已學單字與片語</h3><div class="actions">${words.map(w=>listen(w.en,w.en+' · '+w.zh)).join('')||'<p>日記的自然說法出現詞庫中的片語時，會在這裡顯示。</p>'}</div>
  </section>`;
}
function route(){
  if(typeof finishSession==='function')finishSession();
  stopSounds();
  const [page,id='',entryId='']=location.hash.slice(1).split('/');
  const section=({talk:'scenes',write:'journal',entry:'journal',daily:'home'})[page]||page||'home';
  document.querySelectorAll('nav a').forEach(el=>{
    if(el.hash==='#'+section) el.setAttribute('aria-current','page');
    else el.removeAttribute('aria-current');
  });
  main.className='wrap';
  if(page==='scenes') library();
  else if(page==='journal') journal();
  else if(page==='write') editor(id);
  else if(page==='entry') detail(id);
  else if(page==='stats') stats();
  else if(page==='saved') saved();
  else if(page==='daily') startSession([getTodaySentence()],{kind:'daily',label:'每日一句'});
  else if(page==='talk'&&SCENES.some(s=>s.id===id)) startTalk(id,entryId);
  else home();
  main.focus({preventScroll:true});
  window.scrollTo(0,0);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(!b || b.disabled) return;
  const {do:action,val}=b.dataset;
  if(action==='settings') settings();
  else if(action==='close') $('#preferences').close();
  else if(action==='pref-save'){
    Object.assign(prefs,{transcribe:$('#transcribe').checked,lang:$('#accent').value,online:$('#online').checked});
    $('#preferences').close();
    if(writeData(PREFS,prefs)) showToast('已儲存練習設定');
    if($('#mode')) $('#mode').textContent=modeText();
    if(session && !capture) drawPractice();
  } else if(action==='say'||action==='slow') speak(val,action==='slow',b);
  else if(action==='fav') {
    toggleFav(b);
    if(!session && location.hash==='#saved') saved();
  } else if(action==='practice') startSession([{en:val,zh:getFavs().find(x=>x.en===val)?.zh}],{label:'單句跟讀'});
  else if(action==='review') startSession(getFavs(),{label:'收藏複習',hidden:true});
  else if(action==='use-entry') practiceEntry(val);
  else practiceAction(action,val);
});
window.addEventListener('hashchange',route);
window.addEventListener('pagehide',()=>{stopSounds();finishSession();});
window.addEventListener('pageshow',e=>{if(e.persisted)route();});
route();
