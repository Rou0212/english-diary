'use strict';
const talkEndpoint='https://english-diary.onrender.com/api/conversation';
let pendingChat=null;
function stopConversation(){
  pendingChat?.abort();
  pendingChat=null;
}
function conversationForm(type,id){
  const diaryMode=type==='diary', entries=diaryMode?getEntries():[];
  const entry=entries.find(v=>v.id===id)||entries[0];
  main.classList.add('narrow');
  main.innerHTML=`${back(id&&entry?'entry/'+entry.id:'scenes',id?'我的日記':'情境對話')}
    <h1>${diaryMode?'日記延伸對話':'自由對話'}</h1>
    <p class="sub">用英文回答，最多五輪，結束後看看哪些說法可以更自然。</p>
    <section class="paper chatSetup">
      ${diaryMode?`${entries.length?`<label>從日記挑一篇<select id="pickDiary">${entries.map((e,i)=>`<option value="${i}" ${e===entry?'selected':''}>${esc(e.date)} · ${esc(e.title||e.content.slice(0,32))}</option>`).join('')}</select></label>`:'<p>還沒有儲存的日記？可以先貼上一小段英文試試看。</p>'}
        <label>這次想聊的片段<textarea lang="en" id="chatInput" rows="4" maxlength="2000" placeholder="I went shopping with my friends today.">${esc(entry?.content.slice(0,2000)||'')}</textarea></label>
        <p class="fine">最多取前 2,000 字。你可以改寫或刪除私人內容，不會更動原本的日記。</p>`:
        `<label>今天想聊什麼？<input id="chatInput" maxlength="300" placeholder="例：週末跟朋友去逛街"></label>
         <div class="actions">${['購物','我的工作','旅行計畫','喜歡的食物','最近的心情'].map(v=>btn('chat-topic',v,'','secondary small',v)).join('')}</div>`}
      <label>這次的口說難度<select id="chatLevel">${levelOptions(progress().level)}</select></label>
      <label class="choice"><input id="useCloud" type="checkbox">這次使用雲端 AI 追問</label>
      <p class="fine" id="chatPrivacy">預設用關鍵字搭配內建問題。勾選後，開始及每次送出時會將${diaryMode?'上方日記片段':'話題'}與本次問答文字交給網站的 Claude 服務，可能消耗站主的 API 額度。對話服務不接收音檔。</p>
      ${btn('chat-start','開始對話','chat','primary')}
      <p role="status" id="chatError"></p>
    </section>`;
  if($('#pickDiary'))$('#pickDiary').onchange=e=>{$('#chatInput').value=entries[Number(e.target.value)].content.slice(0,2000);};
  $('#useCloud').onchange=e=>{$('[data-do="chat-start"]').lastChild.textContent=e.target.checked?'送出並開始 AI 對話':'開始對話';};
}
function validTalk(result,history,finish){
  const plain=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n&&!/[<>]/.test(s);
  if(!result)return false;
  if(finish)return plain(result.feedback,1000)&&Array.isArray(result.corrections)&&result.corrections.length<=3&&
    result.corrections.every(r=>r&&plain(r.original,800)&&history.some(h=>h.answer.includes(r.original))&&plain(r.corrected,1000)&&plain(r.explanation,1000)&&(!r.natural||plain(r.natural,1000)));
  return ['q','zh','hint','sample','tip'].every(k=>plain(result[k],k==='sample'?800:500))&&
    !history.some(h=>h.q===result.q);
}
async function turnFor(live,finish=false){
  const body={mode:live.mode,topic:live.topic,diary:live.diary,level:live.level,history:live.history,finish};
  if(live.cloud){
    const ctrl=pendingChat=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),30000);
    let problem='無法連上 AI 服務。';
    try{
      const response=await fetch(talkEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(body),credentials:'omit',redirect:'error',signal:ctrl.signal});
      if(!response.ok) {
        const detail=await response.json().catch(()=>null);
        const reasons=new Map([
          ['auth','網站的 AI 服務驗證失敗。'],['permission','網站尚未取得 AI 模型使用權。'],
          ['billing','網站的 AI 額度或付款設定需要確認。'],['model','網站設定的 AI 模型已無法使用。'],
          ['format','AI 回覆格式不符。'],['timeout','AI 回覆逾時。'],['busy','AI 服務忙碌中。'],
          ['request','AI 服務無法處理本次內容。']
        ]);
        problem=reasons.get(detail?.reason)||({429:'已達每小時練習上限。',503:'AI 服務暫時未開放。',400:'請確認對話文字長度。'})[response.status]||'這次未取得 AI 回覆。';
        throw Error('unavailable');
      }
      problem='AI 回覆格式不符。';
      const result=await response.json();
      if(pendingChat!==ctrl)return null;
      if(!validTalk(result,live.history,finish))throw Error('malformed');
      return result;
    }catch{
      if(pendingChat!==ctrl)return null;
      live.cloud=false;
      live.notice=(ctrl.signal.aborted?'已停止等候 AI 回覆。':problem)+'已改用本機引導，後續回答不再送出。';
    }finally{
      clearTimeout(timer);
      if(pendingChat===ctrl)pendingChat=null;
    }
  }
  return finish?Guided.finish(body):Guided.next(body);
}
function waiting(live,finish=false){
  stopSounds();
  main.innerHTML=`<section class="paper empty" aria-live="polite"><h2>${finish?'正在整理回饋':'正在準備問題'}…</h2>
    <p>${live.cloud?'第一次連線可能需要一點時間。':'正在整理本機題目。'}</p>
    ${live.cloud?btn('chat-local','改用本機引導','','secondary'):''}</section>`;
  window.scrollTo(0,0);
}
function roleFor(live){return live.cloud?'AI 口說夥伴':'本機引導';}
async function launchConversation(){
  const raw=$('#chatInput').value.trim(), isDiary=location.hash.startsWith('#chat/diary');
  if(!raw){$('#chatError').textContent=isDiary?'請輸入一小段日記。':'先選一個話題或輸入你的想法。';$('#chatInput').focus();return;}
  const live={mode:isDiary?'diary':'free',topic:isDiary?'':raw,diary:isDiary?raw:'',level:$('#chatLevel').value,
    cloud:$('#useCloud').checked,history:[],notice:''};
  const from=location.hash.slice(1);
  waiting(live);
  const first=await turnFor(live);
  if(!first||location.hash.slice(1)!==from)return;
  const title=isDiary?'日記延伸對話':'自由對話';
  const scene={id:'chat',title,role:roleFor(live),level:live.level,art:isDiary?1:0,goal:live.level+' · '+(isDiary?'聊聊日記裡的事':raw)};
  startSession([first],{kind:'conversation',label:title,scene,live});
}
function liveButtons(s,a){
  const last=s.index===4;
  const textOK=!!a.text&&/[a-z]/i.test(a.text);
  return `<div class="chatReplies">
    ${!a.typed?`<label>確認你剛才說的話<textarea id="transcript" maxlength="800" rows="2" lang="en" placeholder="可在這裡補上回答，讓下一題接著問。">${esc((a.text||'').slice(0,800))}</textarea></label>`:''}
    <p class="fine">${!textOK?'沒有文字時，可用英文鍵盤聽寫，或重新辨識。 ':''}${s.live.cloud?'按下送出後，AI 會收到這次的問答文字。':'本機依回答中的關鍵字選擇下一題。'}</p>
    <div class="actions">${!last?btn('chat-next','送出並繼續','chat','primary'):''}
      ${btn('chat-finish','送出並看回饋','check',last?'primary':'secondary')}</div>
    <p role="status" id="liveError"></p></div>`;
}
async function advanceConversation(s,finish,includeAnswer=true){
  if(!s?.live||s.busy||capture||s.summary)return;
  const live=s.live;
  if(includeAnswer){
    const a=s.answers[s.index];
    const answer=($('#transcript')?.value??a?.text??'').trim();
    if(!/[a-z]/i.test(answer)||answer.length>800){
      $('#liveError').textContent='請用英文補上你的回答，再送出。';
      $('#transcript')?.focus();return;
    }
    a.text=answer;
    live.history.push({q:s.items[s.index].q,answer});
  }
  if(!live.history.length)return;
  s.busy=true;
  waiting(live,finish);
  const result=await turnFor(live,finish);
  if(s!==session||!result)return;
  s.busy=false;
  s.scene.role=roleFor(live);
  if(finish){
    s.items.length=live.history.length;
    s.summary=true;
    s.report=result;
  }else{
    s.items.push(result);
    s.index++;
  }
  drawPractice();window.scrollTo(0,0);
}
function chatAction(action,val){
  if(action==='chat-topic')$('#chatInput').value=val;
  if(action==='chat-start')launchConversation();
  if(action==='chat-local')pendingChat?.abort();
  if(action==='chat-next')advanceConversation(session,false);
  if(action==='chat-finish')advanceConversation(session,true);
  if(action==='chat-end')advanceConversation(session,true,false);
  if(action==='chat-queue'){
    const r=session?.report?.corrections?.[Number(val)];
    if(r?.corrected)showToast(setReview(r.corrected,'','retry'));
  }
}
function finalFeedback(s){
  const report=s.report;
  if(!report)return '';
  return `<section class="paper"><h2>${s.live.cloud?'AI':'本機'}口說回饋</h2>
    <p class="fine">${esc(s.live.notice)}</p><p>${esc(report.feedback)}</p>
    ${report.corrections.map((r,i)=>`<article class="correction"><span class="meta">我的回答</span>
    <p lang="en">${esc(r.original)}</p>
    <span class="meta">試著這樣說</span>
    <div class="row"><strong lang="en">${esc(r.corrected)}</strong>${listen(r.corrected,'','square')}</div>
    <p class="reason">${esc(r.explanation)}</p>
    ${r.natural&&r.natural!==r.corrected?`<div class="row"><span lang="en">${esc(r.natural)}</span>${listen(r.natural,'','square')}</div>`:''}
    ${btn('chat-queue','安排明天複習','retry','secondary small',i)}</article>`).join('')}
    <p class="fine">回饋根據回答文字整理，沒有評估音準或口音。</p></section>`;
}
