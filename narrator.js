// The browser supplies the voices and the word-level inflection. Keep connected
// speech together, including contractions, and adjust the delivery per sentence.
(() => {
  'use strict';
  let current = null;
  const available = () => !!(window.speechSynthesis?.speak && window.SpeechSynthesisUtterance);
  const locale = lang => String(lang || '').replace(/_/g, '-').toLowerCase();

  function quality(voice) {
    const name = voice.name + ' ' + voice.voiceURI;
    // Avoid novelty voices that can also be tagged as US English.
    if (/\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|zarvox|wobble|eddy|grandma|grandpa)\b/i.test(name)) return -100;
    let score = 0;
    if (/premium|neural|natural|wavenet|studio|優質|自然/i.test(name)) score = 40;
    else if (/enhanced|siri|增強|高品質/i.test(name)) score = 30;
    else if (/google|samantha|daniel|karen|serena|ava\b/i.test(name)) score = 15;
    else if (/compact|espeak|legacy/i.test(name)) score = -5;
    return score + (voice.default ? 2 : 0) + (voice.localService ? 1 : 0);
  }

  function voices(lang = 'en-US') {
    const target = locale(lang);
    if (!target.startsWith('en-')) return [];
    try {
      // This list is often empty at startup. Read it afresh after voiceschanged.
      return window.speechSynthesis.getVoices().filter(v => {
        const l = locale(v.lang);
        return l === target || l.startsWith(target + '-');
      }).sort((a,b) => quality(b) - quality(a));
    } catch { return []; }
  }

  function choose(lang, uri) {
    const options = voices(lang);
    if (uri) {
      const explicit = options.find(v => v.voiceURI === uri);
      if (explicit) return explicit;
    }
    // Prefer on-device voices in automatic mode; don't force selection
    // of a network-only voice for a private diary.
    return options.find(v => v.localService !== false && quality(v) > -100);
  }

  function sentences(text) {
    const parts = [];
    for (const line of text.split(/\r?\n/)) {
      let start = 0;
      // Match sentence endings, not decimal points, URLs or embedded apostrophes.
      for (const mark of line.matchAll(/[.?!…]+["'’”)\]]*(?=\s|$)/g)) {
        const end = mark.index + mark[0].length;
        const phrase = line.slice(start, end).trim();
        if (mark[0] === '.' && end < line.length &&
            (/\b(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|e\.g|i\.e|[A-Z])\.$/i.test(phrase) ||
             (/\b(?:[a-z]\.){2,}$/i.test(phrase) && /^\s+[a-z]/.test(line.slice(end))))) continue;
        parts.push(phrase);
        start = end;
      }
      const rest = line.slice(start).trim();
      if (rest) parts.push(rest);
    }
    return parts;
  }

  function phrases(text, slow) {
    const result = [];
    const limit = slow ? 112 : 150;
    for (let line of sentences(text)) {
      // Only split long passages. Prefer the last clause boundary in the
      // latter half of the breath group; never slice in the middle of a word.
      while (line.length > limit) {
        const head = line.slice(0, limit + 1);
        const clause = [...head.matchAll(/[,;:—–]\s/g)].pop();
        let cut = clause && clause.index > limit / 2 ? clause.index + 1 : head.lastIndexOf(' ');
        if (cut < 1) cut = line.search(/\s/);
        if (cut < 1) break;
        result.push({text:line.slice(0,cut).trim(), continuing:true});
        line = line.slice(cut).trim();
      }
      if (line) result.push({text:line, continuing:false});
    }
    return result;
  }

  function delivery(u, part, options) {
    const line = part.text;
    const word = !/\s/.test(line);
    const steady = options.style === 'steady';
    let rate = 1, pitch = 1;
    if (!steady) {
      // Do not raise all questions equally: yes/no and WH questions have
      // different contours. Punctuation stays intact for the voice engine.
      if (/\?["'’”)\]]*$/.test(line)) {
        const wh = /^[^a-z]*(who|what|when|where|why|which|whose|how)\b/i.test(line);
        pitch = wh ? 1.035 : 1.085;
        rate = wh ? 0.98 : 0.96;
      } else if (/!["'’”)\]]*$/.test(line)) {
        pitch = 1.09;
        rate = 1.025;
      } else if (part.continuing || /[,;:]$/.test(line)) {
        pitch = 1.04;
      } else if (/^(yes|no|well|of course|sure|thanks|great|hey|hi|good morning)\b/i.test(line)) {
        pitch = 1.055;
        rate = 0.98;
      } else if (word) {
        rate = 0.90;
      } else {
        rate = line.length > 65 ? 1 : 0.965;
        pitch = line.length > 65 ? 1.01 : 1.025;
      }
    }
    u.pitch = pitch;
    u.rate = options.slow ? rate * 0.76 : rate;
  }

  function stop() {
    if (!current) return;
    const previous = current;
    current = null;
    clearTimeout(previous.timer);
    window.speechSynthesis.cancel();
  }

  function speak(text, options = {}) {
    stop();
    const fail = message => { options.onError?.(message); return false; };
    if (!available()) return fail('這個瀏覽器沒有朗讀功能，請改用 Chrome 或 Safari。');
    const chunks = phrases(String(text ?? '').trim(), options.slow);
    if (!chunks.length) return fail('沒有可朗讀的英文。');
    const lang = options.lang === 'en-GB' ? 'en-GB' : 'en-US';
    const synth = window.speechSynthesis;
    const run = current = {index:0, timer:null, utterance:null};
    let voice = choose(lang, options.voiceURI);
    function next() {
      const part = chunks[run.index++];
      if (!part) {
        current = null;
        options.onEnd?.();
        return true;
      }
      const u = run.utterance = new window.SpeechSynthesisUtterance(part.text);
      u.lang = lang;
      if (voice) u.voice = voice;
      delivery(u, part, options);
      const active = () => current === run && run.utterance === u;
      u.onend = () => {
        if (!active()) return;
        clearTimeout(run.timer);
        next();
      };
      u.onerror = event => {
        if (!active()) return;
        clearTimeout(run.timer);
        // A previously selected voice may have disappeared since loading.
        if (voice && ['voice-unavailable','language-unavailable'].includes(event?.error)) {
          voice = undefined;
          run.index--;
          next();
          return;
        }
        current = null;
        fail(event?.error === 'network' ? '語音服務無法連線，請改選裝置上的聲音。' :
          '無法朗讀，請在練習設定換一個英文聲音再試。');
      };
      run.timer = setTimeout(() => {
        if (!active()) return;
        stop();
        fail('朗讀沒有回應，請換一個英文聲音再試。');
      }, 35000);
      try {
        // Start within the click gesture, even if getVoices() hasn't populated.
        if (synth.paused) synth.resume();
        synth.speak(u);
        return true;
      } catch {
        u.onerror();
        return false;
      }
    }
    return next();
  }

  window.Narrator = {voices, speak, stop, available};
  voices(); // Warm the voice list without playing audio.
})();
