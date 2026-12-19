'use strict';
let session=null, capture=null, clock=null;
function finishSession(){
  cancelCapture();
  stopSounds();
  for(const a of session?.answers||[]) if(a?.url) URL.revokeObjectURL(a.url);
  if(session?.drillAnswer?.url)URL.revokeObjectURL(session.drillAnswer.url);
  session=null;
}
function cancelCapture(){
  for(const b of document.querySelectorAll("header button"))b.disabled=false;
  clearInterval(clock);
  capture?.cancel();
  capture=null;
}
function startTalk(id,entryId){
  const scene=getScene(id);
  const entry = id==='day' && getEntries().find(e=>e.id===entryId);
  startSession(scene.turns,{label:scene.title,kind:'talk',scene,entry});
}
function startSession(items,{label,kind='line',scene=null,start=0,hidden=false,entry=null,live=null}){
  if(!items.length)return;
  finishSession();
  let from=location.hash.slice(1)||'home';
  if(kind==='daily') from='home';
  else if(kind==='talk') from=entry?'entry/'+entry.id:scene.id.startsWith('d-')?'home':'scenes';
  else history.pushState(null,'','#practice');
  session={items,label,kind,scene,index:start,hidden,answers:[],from,hideOnNext:hidden,summary:false,entry,live};
  drawPractice();
  window.scrollTo(0,0);
}
function compareSpeech(en,text){
  const tokens=tokenizeSentence(en),spoken=tokenizeSentence(text);
  if (!tokens.length || !spoken.length) return '';
  const ops=computeWordDiff(tokens,spoken);
  const extras=ops.filter(op=>op.type==='extra').map(op=>op.word);
  const misses=ops.filter(op=>op.type==='missing');
  return `<div class="diff">
    <strong>${misses.length?'點底線單字，放慢聽一次':'原句中的字都有辨識到'}</strong>
    <div lang="en">${ops.map(o=>o.type==='extra'?'':o.type==='match'?esc(o.word):btn('slow',o.word,'','missing',o.word)).join(' ')}</div>
    ${extras.length?'<p>另外辨識到 '+esc(extras.join(' · '))+'</p>':''}
    <p class="fine">這裡比對的是文字，口音、縮寫或背景聲都可能影響辨識結果。</p>
  </div>`;
}
function soundResult(a){
  return `${a.url?`<audio aria-label="回聽我的錄音" preload="metadata" controls src="${esc(a.url)}"></audio>`:''}
    ${a.text?`<p class="heard" lang="en">${esc(a.text)}</p>`:''}
    ${a.error?`<p class="fine">${esc(a.error)}</p>`:''}`;
}
// Use optional transcript cues to suggest one improvement, never grade a free answer.
function coaching(scene,index,text){
  if(!text) return '';
  const words=tokenizeSentence(text);
  const cue={
    cafe:[
      [/\b(please|could|may|can|like)\b/i,'再試著用 Could I get …, please?，把點單說得更客氣。'],
      [/\b(small|medium|large|regular|tall|grande|venti)\b/i,'可以補上大小，例如 a medium 或 a large。'],
      [/\b(here|go|away|in|out)\b/i,'再加上 for here 或 to go，讓店員知道要內用還是外帶。'],
      [/\b(thanks|thank|please)\b/i,'結尾加上 thanks 或 please，再說一次。']
    ],
    day:[
      [/\b(because|so|when|then|and)\b/i,'說完感受後，用 because 接一件具體的事。'],
      [/\b(when|how|where|what|that|at|in|on)\b/i,'試著加上 when 或 where，讓朋友更容易想像當時的情景。'],
      [/\bbecause\b/i,'用 I feel … because … 連起心情和原因。'],
      [/\b(morning|afternoon|evening|night|after|before|at)\b/i,'可以補上 before work 或 after lunch，讓計畫更具體。']
    ],
    travel:[
      [/\b(check|reservation|booking|room)\b/i,'用 check in 或 reservation 說明來意。'],
      [/\bunder\b/i,'可以試試 It’s under …，接著說練習用的化名。'],
      [/\bnights?\b/i,'試著在數字後加上 night 或 nights。'],
      [/\b(what|when|where|how|can|could|is|do|are|no)\b/i,'可以用 What time …? 問問早餐或退房的時間。']
    ]
  }[scene.id]?.[index];
  if(!words.length)return '';
  if(cue&&!cue[0].test(text))return cue[1];
  if(scene.id==='work'&&words.length<6)return '再加一個細節，說明你預計什麼時候完成，或需要哪種協助。';
  if(scene.id==='food'&&!/\b(thank|thanks|please|could|would|may)\b/i.test(text))return '在句尾補上 please，或用 Could I have …? 提出請求。';
  if(scene.id==='plans'&&index===0&&!/\b(about|let|could|should|want)\b/i.test(text))return '試試 How about 加上動名詞，把這個活動變成邀請。';
  return '';
}
function inputOptions(s,isTalk,a){
  const mic=Voice.canRecord(), text=Voice.canTranscribe();
  const failed=s.tryRecognitionOnly||!!(a&&!a.typed&&a.transcribed&&(!a.text||a.partial));
  const options=[];
  if(mic&&text)options.push(['recognize',a?'再錄音＋辨識':'錄音＋辨識']);
  if(text)options.push(['speech-only','只辨識']);
  if(mic)options.push(['record','只錄音']);
  if(!mic&&!text)options.push(['type',isTalk?'打字回答':'鍵盤聽寫']);
  const preferred=failed?'speech-only':prefs.recordMode||'recognize';
  const i=options.findIndex(([k])=>k===preferred);
  if(i>0)options.unshift(...options.splice(i,1));
  const shortcuts=options.map(([k,label],n)=>btn(k,label,n===0?(k==='type'?'edit':'mic'):'',n===0?'primary':'secondary small'));
  const note=text
    ? '辨識時，瀏覽器可能將語音送至辨識服務。'
    : '這個瀏覽器無法直接辨識。可用手機英文鍵盤上的麥克風聽寫，或改用 Safari、Chrome 開啟。';
  return `<div id="micOptions">
    ${failed&&text&&mic&&!s.tryRecognitionOnly?`<p class="reason">沒聽完整？按「只辨識」再說一次，讓辨識功能單獨使用麥克風。</p>`:''}
    <p class="fine">${note}</p>
    <div class="actions micActions">${shortcuts.join('')}</div>
    <div class="actions micLinks">
      ${mic||text?btn('type',isTalk?'打字回答':'鍵盤聽寫','edit','plain'):''}
      ${s.drill?btn('respond','回去自己回答','chat','secondary small'):a&&!s.live?btn('next',s.index===s.items.length-1?'完成練習':'下一'+(s.scene?'輪':'句'),'check','secondary small'):''}
    </div></div>`;
}
function drawPractice(){
  const s=session;
  if(!s)return;
  stopSounds();
  const line=s.items[s.index], isTalk=!!s.scene&&!s.drill;
  const a=s.drill?s.drillAnswer:s.answers[s.index];
  main.className='wrap narrow';
  if(s.summary) return drawSummary();
  const prompt=isTalk?line.q:s.drill?line.sample:line.en;
  const translation=s.drill?'':line.zh;
  const prev=s.entry||getEntries()[0];
  const artIndex=s.scene?.art??SCENES.indexOf(s.scene);
  const total=s.live?5:s.items.length;
  const hidden=s.hidden&&!isTalk;
  const last=s.index===s.items.length-1;
  const step=s.scene?'輪':'句';
  const tip=isTalk&&coaching(s.scene,s.index,a?.text);
  main.innerHTML=`
    <div class="row">
      ${back(s.from,'返回')}
      <span class="meta">${s.index+1} / ${total} ${step}</span>
    </div>
    <div class="row sceneHeading">
      <div><h1>${esc(s.label)}</h1>${isTalk?'<p>'+esc(s.scene.goal)+'</p>':s.drill?'<p>先照著範例說一遍，再回到原來的問題。</p>':''}</div>
      ${isTalk?`<div class="thumb"><div class="art a${artIndex}"></div></div>`:''}
    </div>
    <div class="progress"><div style="width:${(s.index+1)/total*100}%"></div></div>
    ${s.live?.notice?`<p role="status" class="reason">${esc(s.live.notice)}</p>`:''}
    ${s.live&&s.index&&!s.drill?`<p class="lastReply" lang="en">${esc(s.live.history.at(-1).answer)}</p>`:''}
    <section class="paper practice">
      <div class="row"><span class="kicker">${icon(isTalk?'chat':'volume',19)}${isTalk?esc(s.scene.role):s.drill?'範例跟讀':line.original?'參考修正版':'聽完後，換你說說看'}</span>
        ${hidden?'':favorite(prompt,translation)}</div>
      <h2 class="target" lang="en">${hidden?'• • • • •':esc(prompt)}</h2>
      <p>${esc(translation||(hidden?'先聽示範，再試著不看文字說一次。':s.drill?line.tip:''))}</p>
      ${line.original&&!hidden?`<p class="fine">日記原句　${esc(line.original)}</p>`:''}
      <div class="actions playback">${listen(prompt,isTalk?'聽問題':'聽示範')}
        ${btn('slow','慢速','clock','secondary',prompt)}
        ${isTalk?'':btn('hide',hidden?'看英文':'遮住英文','eye','plain')}
        ${btn('settings','換聲音','settings','plain')}
      </div>
      ${isTalk?`<details ${a&&!s.live?'open':''}><summary>${icon('bulb',18)}回答提示與示範</summary>
        <p>${esc(line.hint)}</p>
        ${s.scene.id==='day'&&prev&&s.index===0?`<p class="fine">試著用 ${esc(prev.date)} 的日記回答</p><p lang="en">${esc(linesForEntry(prev)[0]?.en||'')}</p>`:''}
        <div class="row"><strong lang="en">${esc(line.sample)}</strong><div class="actions">${listen(line.sample,'','square')}${favorite(line.sample)}</div></div>
        <p class="fine">${esc(line.tip)}</p>
        ${btn('drill','跟讀範例','mic','secondary small')}
      </details>`:''}
      <div id="captureBox">
        ${a?`<div class="result"><strong>${a.typed?'我的文字回答':a.url?'我的錄音':'語音辨識結果'}</strong>${hidden?'':soundResult(a)}
          ${tip?`<p class="reason"><b>換個說法</b>　${esc(tip)}</p>`:''}
          ${!hidden&&!isTalk&&a.text&&!a.partial?compareSpeech(prompt,a.text):''}
          ${!a.text&&!a.error?'<p class="fine">這次只錄音，沒有轉成文字。</p>':''}
          ${!isTalk?reviewControls(s,line,a):''}</div>`:''}
        ${s.live&&a&&!s.drill?liveButtons(s,a):''}
        <div id="error" role="alert"></div>
        ${inputOptions(s,isTalk,a)}
      </div>
    </section>
    ${s.drill?'':s.live?(s.index&&!a?btn('chat-end','先結束，看前面幾輪的回饋','check','plain'):''):`<div class="row stepper">
      ${s.index?btn('prev','上一'+step,'left','plain'):'<span></span>'}
      ${!a?btn('skip',last?'結束練習':'先跳過這一'+step,'','plain'):''}
    </div>`}`;
  if($('#transcript'))$('#transcript').oninput=e=>{a.text=e.target.value;};
  $('audio')?.addEventListener('play',stopNarration);
}
function beginRecording(mode){
  if(capture||!session)return;
  stopSounds();
  const box=$('#captureBox');
  const s=session;
  const index=s.index;
  const only=mode==='speech-only', transcribe=mode!=='record';
  const verb=only?'辨識':'錄音';
  box.innerHTML=`<div class="actions"><b id="micStatus" role="status">正在開啟麥克風…</b>${btn('cancel','取消','','secondary')}</div>`;
  for (const b of document.querySelectorAll('header button, main button:not(#captureBox button)'))b.disabled=true;
  function unlock(){for(const b of document.querySelectorAll('header button'))b.disabled=false;}
  const control=capture=Voice.start({
    lang:prefs.lang,transcribe,recognitionOnly:only,
    onStatus(message){
      const status=$('#micStatus');
      if(control===capture&&status)status.textContent=message;
    },
    onTranscript(text){
      const preview=$('#liveWords');
      if(control===capture&&preview)preview.textContent=text;
    },
    onReady(){
      if(control!==capture)return;
      box.innerHTML=`<div class="listening"><p role="status" id="micStatus">${transcribe?'請開始說英文。':'正在錄音，不會轉成文字。'}</p>
        <p id="liveWords" lang="en" dir="auto"></p></div>
        <div class="actions">${btn('stop','停止'+verb,'stop','primary filled')}<strong id="timer">0 / 60 秒</strong>${btn('cancel','取消','','plain')}</div>`;
      box.scrollIntoView({block:'nearest'});
      const start=Date.now();
      clock=setInterval(()=>{
        const t=$('#timer');
        if(t) t.textContent=Math.min(60,Math.floor((Date.now()-start)/1000))+' / 60 秒';
      },500);
    },
    onDone({blob,text,error,seconds,partial}){
      if(capture!==control || s!==session)return;
      clearInterval(clock);
      capture=null;
      unlock();
      const old=s.drill?s.drillAnswer:s.answers[index];
      if(old?.url)URL.revokeObjectURL(old.url);
      const answer={url:blob?URL.createObjectURL(blob):'',text,error,seconds,partial,transcribed:transcribe};
      if(s.drill)s.drillAnswer=answer;
      else s.answers[index]=answer;
      s.tryRecognitionOnly=false;
      s.hidden=false;
      recordPractice(s.kind,seconds);
      if(!partial)rememberAttempt(s,answer);
      drawPractice();
      $('.result')?.scrollIntoView({block:'nearest'});
    },
    onError(msg){
      if(capture!==control)return;
      clearInterval(clock);
      capture=null;
      s.tryRecognitionOnly=transcribe&&!only;
      unlock();drawPractice();
      $('#error').textContent=msg+(transcribe&&!only?' 可改按「只辨識」再說一次。':only?' 也可以用英文鍵盤聽寫。':'');
      $('#error').scrollIntoView({block:'nearest'});
    }
  });
  box.scrollIntoView({block:'nearest'});
}
function practiceAction(action,value){
  const s=session;
  if(!s||s.busy)return;
  if(action==='stop'){
    clearInterval(clock);
    const box=$('#captureBox');
    if(!capture||!box)return;
    const preview=$('#liveWords')?.textContent;
    box.innerHTML=`<p role="status">正在整理結果…</p><p lang="en" id="liveWords">${esc(preview)}</p>${btn('cancel','取消','','plain')}`;
    capture?.stop();
  }
  if(action==='cancel'){
    cancelCapture();
    drawPractice();
  }
  if(capture)return;
  if(action==='drill'||action==='respond'){
    if(s.drillAnswer?.url)URL.revokeObjectURL(s.drillAnswer.url);
    s.drillAnswer=null;
    s.drill=action==='drill';
    s.hidden=false;
    drawPractice();
    window.scrollTo(0,0);
  }
  if(['record','recognize','speech-only'].includes(action))beginRecording(action);
  if(action==='hide'){s.hidden=!s.hidden;drawPractice();}
  if(action==='type'){
    stopSounds();
    const previous=s.drill?s.drillAnswer:s.answers[s.index];
    $('#captureBox').innerHTML=`<p class="fine">可切換到英文鍵盤，按鍵盤上的麥克風聽寫。鍵盤可能使用自己的辨識服務。</p><label>先打下你想說的英文<textarea id="typed" rows="3" maxlength="800" lang="en">${previous?.typed?esc(previous.text):''}</textarea></label>
      <div class="actions">${btn('answer','確認回答','check','primary')}${btn('cancel','取消','','plain')}</div><p class="fine">打字可預演對話，不計入口說次數。</p>`;
    $('#typed').focus();
  }
  if(action==='answer'){
    const text=$('#typed').value.trim();
    if(!/[a-z]/i.test(text))return showToast('請先用英文回答。');
    const old=s.drill?s.drillAnswer:s.answers[s.index];
    if(old?.url) URL.revokeObjectURL(old.url);
    if(s.drill)s.drillAnswer={typed:true,text};
    else s.answers[s.index]={typed:true,text};
    s.hidden=false;
    drawPractice();
  }
  if(['prev','next','skip','again'].includes(action)){
    s.tryRecognitionOnly=false;
    if(action==='again'){s.index=0;s.summary=false;}
    else if(action==='prev')s.index=Math.max(0,s.index-1);
    else if(s.index+1<s.items.length)s.index++;
    else{
      s.summary=true;
      if(s.scene && s.items.every((_,i)=>s.answers[i]&&!s.answers[i].typed)){
        recordPractice('scene',0,s.scene.id);
        s.upgrade=suggestProgress(s.scene);
      }
    }
    s.hidden=s.hideOnNext&&!s.answers[s.index];
    drawPractice();
    window.scrollTo(0,0);
  }
  if(action==='redo'){
    s.index=Number(value);
    s.summary=false;
    s.hidden=false;
    drawPractice();
    window.scrollTo(0,0);
  }
}
function drawSummary(){
  const s=session;
  const done=s.answers.filter(Boolean).length, recordings=s.answers.filter(a=>a&&!a.typed).length;
  main.innerHTML=`${back(s.from,'返回')}
    <h1>${esc(s.label)} · 練習回顧</h1>
    ${s.upgrade?`<p class="reason">${esc(s.upgrade)}</p>`:''}
    <p class="sub">共 ${s.items.length} 題，開口 ${recordings} 題，打字 ${done-recordings} 題，跳過 ${s.items.length-done} 題。離開練習後，錄音與回答會清除。</p>
    ${finalFeedback(s)}
    ${s.items.map((line,i)=>{
      const a=s.answers[i],prompt=line.en||line.q;
      return `<article class="paper"><div class="row"><h3 lang="en">${esc(prompt)}</h3>${listen(prompt,'','square')}</div>
        ${a?soundResult(a):'<p>這一題還沒練習。</p>'}
        ${line.sample?`<p class="fine">參考回答</p><div class="row"><span lang="en">${esc(line.sample)}</span>${favorite(line.sample)}</div>`:''}
        ${s.live?'':btn('redo','回到這題','retry','plain',i)}</article>`;
    }).join('')}
    <div class="actions">${s.live?`<a class="secondary" href="#${esc(s.from)}">再聊一次</a>`:btn('again','從頭複習','retry','secondary')}<a class="primary" href="#${s.scene?'scenes':'talk/day'}">${s.scene?'其他情境':'和朋友聊今天'}</a></div>`;
  document.querySelectorAll('audio').forEach(audio=>audio.onplay=()=>{
    document.querySelectorAll('audio').forEach(a=>{if(a!==audio)a.pause();});
    stopNarration();
  });
}
