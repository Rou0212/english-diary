'use strict';
const levels=['A1','A2','B1','B2','C1'];
const profKey='englishDiary_path_v1', recallKey='englishDiary_recall_v1';
function progress(){
  const v=readData(profKey,{});
  return {level:levels.includes(v.level)?v.level:'A2',auto:v.auto!==false,
    practiced:Array.isArray(v.practiced)?v.practiced:[]};
}
function chooseLevel(level,auto) {
  const prev=progress();
  if(!levels.includes(level))return;
  return writeData(profKey,{level,auto,practiced:level===prev.level?prev.practiced:[]});
}
function suggestProgress(scene){
  const p=progress(), pos=levels.indexOf(p.level);
  if(!p.auto || scene.level!==p.level || pos===levels.length-1 || p.practiced.includes(scene.id))return '';
  if(!/^[wd]-/.test(scene.id))return '';
  p.practiced.push(scene.id);
  if(p.practiced.length>=3){
    p.level=levels[pos+1];
    p.practiced=[];
    if(writeData(profKey,p))return '下一次試試 '+p.level+' 的題目！可隨時在設定調整難度。';
  }else if(writeData(profKey,p))return '再完整錄完 '+(3-p.practiced.length)+' 組不同的每日挑戰或本週情境，就會切換到 '+levels[pos+1]+'。';
  return '';
}
function levelOptions(current){
  return levels.map((v,i)=>`<option value="${v}" ${current===v?'selected':''}>${v} · ${['入門','基礎','中級','中高級','進階'][i]}</option>`).join('');
}
function levelSelector(){
  return `<select aria-label="口說難度" id="difficulty">${levelOptions(progress().level)}</select>`;
}
function getScene(id){
  const classic=SCENES.find(s=>s.id===id);
  if(classic)return classic;
  const parts=/^([wd])-(\d{4})(\d\d)(\d\d)(?:-\d)?-(a1|a2|b1|b2|c1)$/i.exec(id);
  if(!parts)return;
  const [,kind,y,m,d,level]=parts,date=y+'-'+m+'-'+d;
  if(!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date)return;
  const items=kind==='d'?[Lessons.daily(date,level.toUpperCase())]:Lessons.week(date,level.toUpperCase());
  return items.find(v=>v.id===id);
}
function addDays(date,days){
  const d=new Date(date);
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
function reviews(){
  return readData(recallKey,[]).filter(v=>typeof v?.en==='string'&&typeof v.due==='string')
    .sort((a,b)=>a.due.localeCompare(b.due));
}
function setReview(en,zh='',kind='retry',source=''){
  const all=reviews(),old=all.find(a=>a.en===en);
  const rest=all.filter(a=>a.en!==en),today=todayStr();
  if(old&&kind==='pass'&&old.lastPass===today)return '今天已複習，下次練習日是 '+old.due+'。';
  if(kind==='remove'||(old&&kind==='pass'&&old.stage>=2)){
    if(writeData(recallKey,rest))return kind==='remove'?'已移出複習清單。':'已完成這句的三次複習。';
  }else{
    if(!old&&kind==='pass')return '';
    const stage=kind==='pass'?old.stage+1:0;
    const due=addDays(today,[1,3,7][stage]);
    const next={en,zh:zh||old?.zh||'',source:source||old?.source||'',stage,due,lastPass:kind==='pass'?today:''};
    if(writeData(recallKey,[next,...rest]))return stage?'下次複習日是 '+due+'。':'已安排明天複習。';
  }
  return '';
}
function rememberAttempt(s,answer){
  if(s.scene&&!s.drill)return;
  const line=s.items[s.index], en=s.drill?line.sample:line.en;
  if(!en || !answer.text || !tokenizeSentence(answer.text).length)return;
  const diff=computeWordDiff(tokenizeSentence(en),tokenizeSentence(answer.text));
  const missing=diff.some(x=>x.type!=='match');
  if(s.live)return; // Private conversation content is never queued without a choice.
  const notice=setReview(en,s.drill?'':line.zh,missing?'retry':'pass',s.entry?.id||'');
  if(notice)answer.review=notice;
}
function reviewPage(){
  const items=reviews(),due=items.filter(v=>v.due<=todayStr());
  main.classList.add('narrow');
  main.innerHTML=`${back('home','今日練習')}
    <h1>個人複習</h1>
    <p class="sub">跟讀時，辨識文字有差異的句子會在明天出現。複習通過後隔 3 天、7 天再練，第三次通過就移出清單。語音辨識也可能聽錯，你可以自己調整。</p>
    ${!items.length?`<section class="paper empty">${icon('check',32)}<h3>還沒有待複習的句子</h3><p>從每日一句開始。即使不開啟語音辨識，也能在回聽後選擇明天再練。</p><a class="secondary" href="#daily">練每日一句</a></section>`:
    `<div class="row heading"><h2>今天到期 ${due.length} 句</h2>${btn('review-due',due.length?'開始複習':'提前練習','mic','primary small')}</div>
    ${items.map(({en,due,stage},i)=>`<article class="paper"><span class="kicker">${due<=todayStr()?'今天複習':esc(due)} · 已通過 ${stage} 次</span>
      <h3 lang="en">${esc(en)}</h3>
      <div class="actions">${listen(en,'聽示範','plain')}${btn('review-one','跟讀','mic','secondary small',i)}${btn('unqueue','移除','close','plain',i)}</div></article>`).join('')}`}`;
}
function reviewControls(s,line,a){
  const en=s.drill?line.sample:line.en;
  const queued=reviews().find(r=>r.en===en);
  return `<div class="reviewControls"><p class="fine">${esc(a.review||'回聽後，決定是否再練這句。')}</p>
    <div class="actions">${btn('repeat-tomorrow','明天再練','retry','plain')}
      ${queued?btn('pass','這句已熟悉','check','plain'):''}
    </div></div>`;
}
function handleReviews(action,val){
  const all=reviews();
  if(action==='unqueue'&&all[val]){
    setReview(all[val].en,'','remove');
    reviewPage();
  }
  if(action==='review-due'||action==='review-one'){
    const due=all.filter(v=>v.due<=todayStr());
    startSession(action==='review-one'?[all[val]]:due.length?due:all,{kind:'recall',label:'個人複習',hidden:true});
  }
  if((action==='pass'||action==='repeat-tomorrow')&&session){
    const s=session,line=s.items[s.index],a=s.drill?s.drillAnswer:s.answers[s.index];
    a.review=setReview(s.drill?line.sample:line.en,s.drill?'':line.zh,action==='pass'?'pass':'retry',s.entry?.id||'');
    drawPractice();
  }
}
function shortcuts(){
  const due=reviews().filter(v=>v.due<=todayStr()).length;
  return `<div class="shortcuts">
    <a href="#chat"><span>${icon('chat',23)}</span><div><b>自由對話</b><small>自選話題或 AI 追問</small></div>${icon('right',18)}</a>
    <a href="#chat/diary"><span>${icon('book',23)}</span><div><b>日記延伸對話</b><small>從一段日記聊起</small></div>${icon('right',18)}</a>
    <a href="#review"><span>${icon('retry',23)}</span><div><b>個人複習</b><small>${due?'今天到期 '+due+' 句':reviews().length?'已安排 '+reviews().length+' 句':'重練卡住的句子'}</small></div>${icon('right',18)}</a>
  </div>`;
}
