'use strict';
const $ = selector => document.querySelector(selector);
const main = $('#main');
const esc = escapeHtml;
const paths = {
  home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z',
  chat:'M13 16H8l-5 4 1.5-5A7.5 7.5 0 1 1 13 16Zm4-7a6 6 0 0 1 3 9l1 4-4-2a6 6 0 0 1-6-3',
  book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15',
  chart:'M4 20v-6m7 6V9m7 11V4',
  save:'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z',
  edit:'M5 6H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M8 16l1-5L18 2a2 2 0 0 1 3 3l-9 9zM16 4l3 3',
  mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8',
  volume:'M11 4 6 9H2v6h4l5 5zM15 9q3 3 0 6m3-9q6 6 0 12',
  stop:'M5 5h14v14H5z',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',
  check:'m4 13 5 5L20 6', close:'m6 6 12 12M6 18 18 6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v5l3 2',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  plus:'M5 12h14M12 5v14',retry:'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  settings:'M3 7h3m6 0h9M3 17h10m6 0h2M6 7a3 3 0 1 1 6 0 3 3 0 1 1-6 0M13 17a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  bulb:'M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM10 22h4',
  flame:'M12 2c6 5 9 9 8 14A8 8 0 0 1 4 14c0-3 1-5 3-7l2 4c2-2 3-5 3-9Z',
  play:'M6 4v16l13-8z',pause:'M7 5v14M17 5v14',
  bin:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7'
};
function icon(name, size=20, filled=false) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled?'currentColor':'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
function btn(action, label, symbol='', cls='plain', value='', title='') {
  return `<button type="button" class="${cls}" data-do="${action}" data-val="${esc(value)}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${symbol?icon(symbol,20,cls.includes('filled')):''}${esc(label)}</button>`;
}
const back = (to,label) => `<a class="back" href="#${esc(to)}">${icon('left',18)}${esc(label)}</a>`;
const PREFS='englishDiary_preferences_v2';
const prefs={lang:'en-US',transcribe:false,online:false,...readData(PREFS,{})};
const getFavs=()=>readData('englishDiary_favorites_v1',[]);
const getLog=()=>readData('englishDiary_speaking_v1',{});
const getEntries=()=>loadEntries().sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt-a.updatedAt);
function showToast(message) {
  const toast=$('#toast');
  clearTimeout(showToast.timer);
  toast.textContent=message;
  toast.classList.add('show');
  showToast.timer=setTimeout(()=>toast.classList.remove('show'),3500);
}
function recordPractice(kind,seconds,scene) {
  const log=getLog(), key=todayStr();
  const day=log[key] ||= {attempts:0,seconds:0,scenes:[]};
  if(kind==='scene') {
    if (!day.scenes.includes(scene)) day.scenes.push(scene);
  } else {
    day.attempts++;
    day.seconds+=Math.round(seconds);
    if(kind==='daily') markDailyTaskDone(key);
  }
  writeData('englishDiary_speaking_v1',log);
}
function favorite(en,zh='') {
  const saved=getFavs().some(f=>f.en===en);
  return `<button type="button" data-do="fav" data-val="${esc(en)}" data-zh="${esc(zh)}" class="square fav" aria-pressed="${saved}" title="${saved?'取消收藏':'收藏句子'}" aria-label="${saved?'取消收藏':'收藏句子'}">${icon('save',22,saved)}</button>`;
}
function toggleFav(button) {
  const {val:en,zh}=button.dataset;
  const list=getFavs(), found=list.some(f=>f.en===en);
  if(!writeData('englishDiary_favorites_v1',found?list.filter(f=>f.en!==en):[{en,zh},...list])) return;
  document.querySelectorAll('[data-do="fav"]').forEach(b=>{if(b.dataset.val===en) b.outerHTML=favorite(en,b.dataset.zh);});
  showToast(found?'已移除收藏':'已加入收藏，可以遮住英文再練一次。');
}
let speech, speakingButton;
function stopSounds() {
  if (speech) {
    speech=null;
    window.speechSynthesis?.cancel();
  }
  speakingButton?.classList.remove('playing');
  speakingButton=null;
  document.querySelectorAll('audio').forEach(a=>a.pause());
}
function speak(text,slow=false,button) {
  const toggled=button && speakingButton===button;
  stopSounds();
  if (toggled) return;
  if(!window.speechSynthesis || !window.SpeechSynthesisUtterance) return showToast('這個瀏覽器沒有朗讀功能，請改用 Chrome 或 Safari。');
  const synth=window.speechSynthesis;
  const voices=synth.getVoices();
  const voice=voices.find(v=>v.lang.replace('_','-')===prefs.lang);
  const chunks=text.match(/[^.!?\n]{1,170}(?:[.!?]+|\s+|$)|.{1,170}/g)||[text];
  speakingButton=button;
  button?.classList.add('playing');
  function next(){
    const line=chunks.shift();
    if(!line) return stopSounds();
    const u=speech=new SpeechSynthesisUtterance(line);
    u.lang=prefs.lang;
    if(voice) u.voice=voice;
    u.rate=slow?0.68:0.95;
    u.onend=()=>{if(speech===u) next();};
    u.onerror=()=>{if(speech===u){stopSounds();showToast('無法朗讀，請確認裝置已安裝英文語音。');}};
    synth.speak(u);
  }
  next();
}
function listen(text,label='聽示範',cls='secondary') {
  return btn('say',label,'volume',cls,text,label?'':'聽英文示範');
}
function settings(){
  const dialog=$('#preferences');
  dialog.innerHTML=`<div class="row"><h2 id="prefHeading">練習設定</h2>${btn('close','','close','square','','關閉')}</div>
    <label>示範口音<select id="accent"><option value="en-US">美式英文</option><option value="en-GB">英式英文</option></select></label>
    <p class="fine">朗讀使用裝置可用的英文語音。若沒有指定口音，瀏覽器可能改用預設聲音。</p>
    <label>口說難度<select id="prefLevel">${levelOptions(progress().level)}</select></label>
    <label class="choice"><input id="autoLevel" type="checkbox" ${progress().auto?'checked':''}> 逐步提高難度</label>
    <p class="fine">每完整錄完 3 組不同的當級每日挑戰或本週情境，下一組提高一級，最高 C1。這是課程進度，不代表能力檢定結果。經典情境保留原難度。</p>
    <label class="choice"><input type="checkbox" id="transcribe" ${prefs.transcribe?'checked':''} ${Voice.canTranscribe()?'':'disabled'}> 語音轉文字</label>
    <p class="fine">${Voice.canTranscribe()?'開啟後，瀏覽器可能把語音傳給語音辨識服務，提供逐字比對。':'此瀏覽器不支援語音辨識。'}本站不保存錄音，離開本次練習就會清除。</p>
    <label class="choice"><input type="checkbox" id="online" ${prefs.online?'checked':''}> AI 文法檢查</label>
    <p class="fine">開啟後按「檢查英文」，會將標題、心情與內文送至原有的文法服務（english-diary.onrender.com）交由 Claude 處理。關閉時只用本機規則。</p>
    ${btn('pref-save','儲存設定','check','primary')}`;
  $('#accent').value=prefs.lang;
  dialog.showModal();
}
