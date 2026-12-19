// Each attempt owns its stream, recognizer and timers. No audio is persisted.
(() => {
  'use strict';
  const speechAPI = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  const canRecord = () => window.isSecureContext !== false &&
    !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const canTranscribe = () => window.isSecureContext !== false && !!speechAPI();
  const noSpeech = '沒有聽到聲音，請靠近麥克風再試一次。';
  const denied = '麥克風權限未開啟。請允許這個網站使用麥克風後重試。';
  const noMic = '找不到可用的麥克風。請確認裝置連線，並關閉其他使用麥克風的程式。';
  const noText = '這次沒有辨識到英文，請等辨識開始後再開口。';
  const incomplete = '文字可能不完整，請先確認。';
  const noAudio = '這次只能辨識文字，無法回放錄音。';
  let current;

  // Optional silence check. A suspended or missing AudioContext must not block recording.
  function monitor(stream) {
    let context, timer, samples = 0, audible = false;
    const close = () => {
      clearInterval(timer);
      context?.close?.()?.catch(() => {});
      return samples >= 3 && !audible;
    };
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return close;
      context = new Audio();
      const analyser = context.createAnalyser();
      analyser.fftSize = 4096;
      context.createMediaStreamSource(stream).connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      timer = setInterval(() => {
        if (context.state !== 'running') return;
        analyser.getFloatTimeDomainData(data);
        samples++;
        // Reject digital silence, not soft voices or a short syllable between samples.
        if (data.some(x => Math.abs(x) >= 1 / 32768)) {
          audible = true;
          clearInterval(timer);
        }
      }, 30);
    } catch { /* Playback is still possible without a level meter. */ }
    return close;
  }

  function start({lang = 'en-US', transcribe = false, recognitionOnly = false,
    onReady, onDone, onError, onTranscript, onStatus}) {
    current?.cancel();
    const wantsText = transcribe || recognitionOnly;
    let stream, recorder, recognition, stopMonitor, limit, timeout, listenTimeout;
    let started = null, seconds = 0, stopping = false, closed = false;
    let audioPending = false, speechPending = false, silent = false;
    let audioWarning = '', speechWarning = '';
    let text = '', interim = false, interrupted = false, listening = false;
    const chunks = [];

    function release() {
      if (stopMonitor) silent = stopMonitor();
      stopMonitor = null;
      stream?.getTracks().forEach(track => track.stop());
      stream = null;
    }
    function abortSpeech() {
      if (!speechPending) return;
      speechPending = false;
      interrupted = true;
      if (!text) speechWarning ||= '等待辨識結果逾時，請確認網路後重試。';
      try { recognition.abort(); } catch { /* already ended */ }
    }
    function close() {
      closed = true;
      current = null;
      clearTimeout(timeout);
      clearTimeout(limit);
      clearTimeout(listenTimeout);
      if (audioPending) {
        try { recorder.stop(); } catch { /* already stopped */ }
      }
      abortSpeech();
      release();
    }
    function fail(message) {
      if (closed) return;
      close();
      onError(message);
    }
    function ready() {
      if (closed || started !== null) return;
      clearTimeout(timeout);
      started = performance.now();
      limit = setTimeout(stop, 60000);
      onReady?.();
    }
    function finish() {
      if (closed || !stopping || audioPending || speechPending) return;
      const blob = chunks.length
        ? new Blob(chunks, {type: chunks[0].type || recorder.mimeType}) : null;
      if (!text && !blob) return fail(speechWarning || audioWarning || (wantsText ? noText : noSpeech));
      if (!text && silent) return fail(speechWarning || noSpeech);
      if (!text && seconds < 0.4) return fail('錄音太短了，請等錄音開始後再說一次。');
      const partial = !!text && (interim || interrupted);
      const error = (!blob && !recognitionOnly ? noAudio : '') +
        (speechWarning || (wantsText && !text ? noText : '')) + (partial ? incomplete : '');
      close();
      onDone({blob, text, error, seconds, partial});
    }
    function stop() {
      if (closed || stopping) return;
      stopping = true;
      if (started === null) return fail('錄音尚未開始，請再試一次。');
      seconds = (performance.now() - started) / 1000;
      clearTimeout(limit);
      clearTimeout(listenTimeout);
      // Wait for final dataavailable/result events, but don't hang if the service stalls.
      timeout = setTimeout(() => {
        abortSpeech();
        audioPending = false;
        finish();
      }, speechPending ? 6000 : 2500);
      // Ask the recognizer to finalize before releasing the phone's microphone.
      if (speechPending) {
        try { recognition.stop(); } catch { abortSpeech(); }
      }
      if (audioPending && recorder.state !== 'inactive') {
        try { recorder.stop(); } catch { audioPending = false; }
      }
      release();
      finish();
    }

    function heard(event) {
      if (closed || !speechPending) return;
      speechReady();
      // Results are a snapshot: interim slots are replaced (and can disappear)
      // between events. Do not append every partial as if it were new speech.
      const words = [];
      let draft = false;
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const phrase = result[0]?.transcript?.trim();
        if (!phrase) continue;
        if (result.isFinal === false) draft = true;
        // Some mobile engines repeat the last phrase in the next result slot.
        if (words.at(-1) !== phrase) words.push(phrase);
      }
      const next = words.join(' ');
      // A final empty event must not erase the only preview before onend.
      if (!next) return;
      interim = draft;
      if (next === text) return;
      text = next;
      onTranscript?.(text);
    }
    function speechReady() {
      if (closed || !speechPending || stopping || listening) return;
      listening = true;
      clearTimeout(listenTimeout);
      ready();
      onStatus?.('正在辨識英文，請開始說話。');
    }
    function startSpeech() {
      if (!wantsText) return;
      if (!canTranscribe()) {
        speechWarning = '此瀏覽器不支援語音辨識，請用 Safari 或 Chrome 開啟網站。';
        return;
      }
      try {
        recognition = new (speechAPI())();
        recognition.lang = lang;
        recognition.continuous = !recognitionOnly;
        recognition.interimResults = true;
        recognition.onstart = speechReady;
        recognition.onaudiostart = speechReady;
        recognition.onresult = heard;
        recognition.onerror = event => {
          if (closed || !speechPending) return;
          speechWarning = ({
            'not-allowed': '請在瀏覽器允許使用麥克風及語音辨識。',
            'service-not-allowed': '裝置未開放語音辨識，請確認系統聽寫設定。',
            'audio-capture': '辨識無法取得麥克風，請關閉占用麥克風的程式再試。',
            'network': '語音辨識無法連線，請確認網路後再試。',
            'language-not-supported': '此裝置無法辨識所選口音，請切換英文口音再試。',
            'aborted': '這次語音辨識中斷了。',
            'no-speech': noText
          })[event.error] || '語音辨識暫時無法使用。';
          recognition.onend();
        };
        recognition.onend = () => {
          if (closed || !speechPending) return;
          speechPending = false;
          clearTimeout(listenTimeout);
          interrupted = !!speechWarning || (!stopping && audioPending);
          if (!stopping && audioPending) {
            speechWarning ||= text ? '語音辨識已提早結束。' : noText;
            ready();
            onStatus?.(speechWarning + '錄音仍在進行。');
          }
          if (!stopping && !audioPending) {
            if (started === null) fail(speechWarning || noSpeech);
            else stop();
          } else finish();
        };
        speechPending = true;
        onStatus?.('正在啟動英文辨識，請稍候。');
        recognition.start();
        if (audioPending && speechPending && !listening) {
          listenTimeout = setTimeout(() => {
            if (closed || stopping || listening || !speechPending || !audioPending) return;
            ready();
            onStatus?.('錄音已開始，仍在等候語音辨識。');
          }, 5000);
        }
      } catch {
        speechPending = false;
        speechWarning = '無法啟動語音辨識。';
      }
    }

    async function begin() {
      if (closed) return;
      if (window.isSecureContext === false) return fail('請用 HTTPS 網址開啟網站，才能使用麥克風。');
      timeout = setTimeout(() => fail('等待麥克風逾時，請檢查權限後再試。'), 45000);
      if (!recognitionOnly && canRecord()) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({audio: true});
          if (closed) return release(); // A permission prompt can outlive the practice view.
          recorder = new window.MediaRecorder(stream);
          recorder.ondataavailable = event => {
            if (!closed && audioPending && event.data?.size) chunks.push(event.data);
          };
          // The phone can close MediaRecorder when speech recognition takes
          // over the mic. Never abort a working recognizer for that reason.
          function audioLost(message) {
            if (closed || !audioPending) return;
            audioPending = false;
            if (speechPending || text) {
              chunks.length = 0;
              release();
              if (speechPending && !stopping) {
                onStatus?.('錄音中斷，仍在辨識英文。');
                return;
              }
              if (stopping) finish();
              else stop();
            } else fail(message);
          }
          recorder.onstop = () => {
            if (closed || !audioPending) return;
            if (!stopping && speechPending) return audioLost(noMic);
            audioPending = false;
            if (!stopping) stop();
            else finish();
          };
          recorder.onerror = () => audioLost('錄音中斷，請檢查麥克風後再試。');
          stream.getTracks().forEach(track => track.addEventListener('ended', () => {
            if (!stopping) audioLost(noMic);
          }));
          recorder.start();
          audioPending = true;
          stopMonitor = monitor(stream);
        } catch (e) {
          if (closed) return;
          release();
          if (['NotAllowedError', 'SecurityError'].includes(e.name)) return fail(denied);
          if (['NotFoundError', 'NotReadableError'].includes(e.name)) return fail(noMic);
          audioWarning = '無法啟動錄音，請檢查麥克風後重試。';
        }
      }
      startSpeech();
      if (closed || speechPending) return;
      if (audioPending) {
        ready();
        if (speechWarning) onStatus?.(speechWarning + '錄音仍在進行。');
      } else fail(speechWarning || audioWarning || '無法開始錄音，請檢查麥克風並使用支援錄音的瀏覽器。');
    }

    const controller = {
      stop: () => queueMicrotask(stop),
      cancel: () => { if (!closed) close(); }
    };
    current = controller;
    queueMicrotask(begin);
    return controller;
  }

  window.Voice = {canRecord, canTranscribe, start};
})();
