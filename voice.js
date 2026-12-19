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
  const noText = '這次沒有辨識到文字，可以回聽錄音再試一次。';
  const partial = '語音辨識提早結束，文字可能不完整。';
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
      analyser.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      timer = setInterval(() => {
        if (context.state !== 'running') return;
        analyser.getFloatTimeDomainData(data);
        samples++;
        if (data.some(x => Math.abs(x) > 0.003)) {
          audible = true;
          clearInterval(timer);
        }
      }, 50);
    } catch { /* Playback is still possible without a level meter. */ }
    return close;
  }

  function start({lang = 'en-US', transcribe = false, onReady, onDone, onError}) {
    current?.cancel();
    let stream, recorder, recognition, stopMonitor, limit, timeout;
    let started = null, seconds = 0, stopping = false, closed = false;
    let audioPending = false, speechPending = false, silent = false;
    let audioWarning = '', speechWarning = '';
    const chunks = [], transcript = [];

    function release() {
      if (stopMonitor) silent = stopMonitor();
      stopMonitor = null;
      stream?.getTracks().forEach(track => track.stop());
      stream = null;
    }
    function abortSpeech() {
      if (!speechPending) return;
      speechPending = false;
      if (transcript.length) speechWarning ||= partial;
      try { recognition.abort(); } catch { /* already ended */ }
    }
    function close() {
      closed = true;
      current = null;
      clearTimeout(timeout);
      clearTimeout(limit);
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
      const text = transcript.join(' ').trim();
      const blob = chunks.length
        ? new Blob(chunks, {type: chunks[0].type || recorder.mimeType}) : null;
      if (!text && !blob) return fail(speechWarning || audioWarning || noSpeech);
      if (!text && silent) return fail(noSpeech);
      if (!text && seconds < 0.4) return fail('錄音太短了，請等錄音開始後再說一次。');
      const error = !blob ? noAudio + speechWarning : speechWarning || (transcribe && !text ? noText : '');
      close();
      onDone({blob, text, error, seconds});
    }
    function stop() {
      if (closed || stopping) return;
      stopping = true;
      if (started === null) return fail('錄音尚未開始，請再試一次。');
      seconds = (performance.now() - started) / 1000;
      clearTimeout(limit);
      // Wait for final dataavailable/result events, but don't hang if the service stalls.
      timeout = setTimeout(() => {
        abortSpeech();
        audioPending = false;
        finish();
      }, 2500);
      if (audioPending && recorder.state !== 'inactive') {
        try { recorder.stop(); } catch { audioPending = false; }
      }
      release();
      if (speechPending) {
        try { recognition.stop(); } catch { abortSpeech(); }
      }
      finish();
    }

    function startSpeech() {
      if (!transcribe) return;
      if (!canTranscribe()) {
        speechWarning = '這個瀏覽器不支援語音辨識，可回聽錄音。';
        return;
      }
      try {
        recognition = new (speechAPI())();
        recognition.lang = lang;
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.onstart = ready;
        recognition.onresult = event => {
          if (closed || !speechPending) return;
          for (let i = event.resultIndex || 0; i < event.results.length; i++) {
            const result = event.results[i];
            if (result.isFinal !== false) transcript[i] = result[0].transcript.trim();
          }
        };
        recognition.onerror = event => {
          if (closed || !speechPending) return;
          speechWarning = ({
            'not-allowed': '語音辨識權限未開啟。',
            'service-not-allowed': '瀏覽器無法使用語音辨識服務。',
            'audio-capture': '語音辨識無法使用麥克風。',
            'network': '語音辨識無法連線，請確認網路後再試。',
            'no-speech': noSpeech
          })[event.error] || '語音辨識暫時無法使用。';
          recognition.onend();
        };
        recognition.onend = () => {
          if (closed || !speechPending) return;
          speechPending = false;
          if (!stopping && audioPending && transcript.length) speechWarning ||= partial;
          if (!stopping && !audioPending) {
            if (started === null) fail(speechWarning || noSpeech);
            else stop();
          } else finish();
        };
        speechPending = true;
        recognition.start();
      } catch {
        speechPending = false;
        speechWarning = '無法啟動語音辨識。';
      }
    }

    async function begin() {
      if (closed) return;
      if (window.isSecureContext === false) return fail('請用 HTTPS 網址開啟網站，才能使用麥克風。');
      timeout = setTimeout(() => fail('等待麥克風逾時，請檢查權限後再試。'), 45000);
      if (canRecord()) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({audio: true});
          if (closed) return release(); // A permission prompt can outlive the practice view.
          recorder = new window.MediaRecorder(stream);
          recorder.ondataavailable = event => {
            if (!closed && event.data?.size) chunks.push(event.data);
          };
          recorder.onstop = () => {
            if (closed) return;
            audioPending = false;
            if (!stopping) stop();
            else finish();
          };
          recorder.onerror = () => fail('錄音中斷，請檢查麥克風後再試。');
          stream.getTracks().forEach(track => track.addEventListener('ended', () => {
            if (!stopping) fail(noMic);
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
      if (audioPending) ready();
      else if (!speechPending) fail(audioWarning || '無法開始錄音，請檢查麥克風並使用支援錄音的瀏覽器。');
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
