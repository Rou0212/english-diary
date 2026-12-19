const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {join} = require('node:path');
const script = readFileSync(join(__dirname, '../voice.js'), 'utf8');
const drain = () => new Promise(resolve => setImmediate(resolve));

function fixture(opts = {}) {
  let time = 0;
  const calls = {ended: 0, ready: 0, sessions: [], errors: [], done: [], prompts: 0, previews: [], statuses: []};
  const timers = new Map();
  const track = {addEventListener(type, fn) { this[type] = fn; }, stop() { calls.ended++; }};
  const stream = {getTracks: () => [track]};
  const window = {
    MediaRecorder: class {
      constructor() { if (opts.badMedia) throw Error(); }
      start() { this.state = 'recording'; calls.recorder = this; }
      stop() {
        this.state = 'inactive';
        if (opts.audioStall) return;
        queueMicrotask(() => {
          this.ondataavailable({data:new Blob([opts.empty ? '' : 'test-audio'],{type:'audio/ogg'})});
          this.onstop();
        });
      }
    },
    webkitSpeechRecognition: class {
      start() {
        if (opts.startThrows) throw Error('Blocked');
        calls.sessions.push(this);
        if (!opts.hold) queueMicrotask(() => this.onstart());
      }
      abort() { this.aborted = true; }
      stop() {
        if (opts.stopThrows) throw new Error('Cannot stop');
        this.stopped = true;
      }
      result(text) { this.onresult({results:text.map(transcript=>[{transcript}])}); }
      draft(text) { this.onresult({results:text.map((transcript,i)=>Object.assign([{transcript}], {isFinal:i < text.length - 1}))}); }
    }
  };
  if (opts.noMedia) delete window.MediaRecorder;
  if (opts.noSpeech) delete window.webkitSpeechRecognition;
  if (opts.silent || opts.soft) {
    window.AudioContext = class {
      state = 'running';
      createMediaStreamSource() { return {connect() {}}; }
      createAnalyser() { return {getFloatTimeDomainData(data) { if (opts.soft) data[0] = 0.0005; }}; }
      close() { return Promise.resolve(); }
    };
  }
  const navigator = {mediaDevices:{getUserMedia() {
    calls.prompts++;
    if (opts.denied) return Promise.reject({name:'NotAllowedError'});
    return opts.grant || Promise.resolve(stream);
  }}};
  runInNewContext(script, {
    navigator, window, Blob, queueMicrotask, performance:{now: () => time},
    setInterval(fn) { calls.interval = fn; }, clearInterval(){},
    setTimeout(fn, ms) { timers.set(ms, fn); return ms; },
    clearTimeout(ms) { timers.delete(ms); }
  });
  const start = (transcribe = true) => window.Voice.start({
    lang:'en-GB', transcribe, recognitionOnly:opts.recognitionOnly,
    onTranscript: text => calls.previews.push(text),
    onStatus: message => calls.statuses.push(message),
    onReady: () => calls.ready++,
    onError: m => calls.errors.push(m),
    onDone: r => calls.done.push(r)
  });
  return {calls, track, stream, start, timers, tick: (ms=2000) => time += ms};
}

test('a delayed final transcript and audio are combined exactly once',async () => {
  const {calls,start,tick,timers} = fixture();
  const control = start();
  assert.equal(calls.ready,0);
  await drain();
  assert.equal(calls.ready,1);
  const [speech] = calls.sessions;
  assert.equal(speech.lang,'en-GB');
  speech.result(['Hello']);
  tick();
  control.stop();
  control.stop();
  await drain();
  assert.equal(calls.ended,1);
  assert.equal(calls.done.length,0);
  assert.ok(speech.stopped);
  speech.result(['Hello', 'world']);
  speech.onend();
  speech.onend();
  assert.equal(calls.done.length,1);
  const [result] = calls.done;
  assert.equal(result.seconds,2);
  assert.equal(await result.blob.text(),'test-audio');
  assert.equal(result.blob.type,'audio/ogg');
  assert.equal(result.text,'Hello world');
  assert.equal(result.error,'');
  assert.equal(timers.size,0);
});

test('opted out, missing and failed recognition still allow audio replay', async () => {
  for (const mode of ['opted out','unsupported','network','stall']) {
    const {calls,start,tick,timers} = fixture({noSpeech:mode==='unsupported'});
    const control = start(mode !== 'opted out');
    await drain();
    if (mode === 'network') calls.sessions[0].onerror({error:mode});
    if (mode === 'opted out' || mode === 'unsupported') assert.equal(calls.sessions.length,0);
    tick();
    control.stop();
    await drain();
    if (mode==='stall') {
      timers.get(6000)();
      assert.ok(calls.sessions[0].aborted);
    }
    assert.equal(calls.errors.length,0);
    const [result] = calls.done;
    assert.ok(result.blob.size);
    assert.equal(Boolean(result.error),mode!=='opted out');
  }
});

test('missing or failed MediaRecorder falls back to opt-in recognition',async () => {
  for (const opt of [{badMedia:true}, {noMedia:true}]) {
    const {start,calls,tick} = fixture(opt);
    start();
    await drain();
    assert.equal(calls.ready,1);
    tick();
    calls.sessions[0].result(['I know.']);
    calls.sessions[0].onend();
    assert.equal(calls.done[0].blob,null);
    assert.equal(calls.done[0].text,'I know.');
    assert.match(calls.done[0].error,/無法回放/);
  }
});

test('cancel during permission prompt releases late stream with no callbacks',async () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  const {calls,start,stream} = fixture({grant:promise});
  const control = start();
  await drain();
  control.cancel();
  resolve(stream);
  await drain();
  assert.equal(calls.ended,1);
  assert.equal(calls.ready+calls.done.length+calls.errors.length+calls.sessions.length,0);
});

test('stop before permission is granted releases a late stream, with one error', async () => {
  let resolve;
  const grant = new Promise(done => { resolve = done; });
  const {calls,start,stream,timers} = fixture({grant});
  const control = start();
  await drain();
  control.stop();
  await drain();
  resolve(stream);
  await drain();
  assert.equal(calls.errors.length,1);
  assert.equal(calls.ended,1);
  assert.equal(calls.ready+calls.done.length+calls.sessions.length,0);
  assert.equal(timers.size,0);
});

test('cancel while waiting for final transcript ignores all late callbacks', async () => {
  const {calls,start,tick,timers} = fixture();
  const control = start();
  await drain();
  tick();
  control.stop();
  await drain();
  control.cancel();
  const [speech] = calls.sessions;
  speech.result(['Ignore me.']);
  speech.onend();
  assert.equal(calls.ended,1);
  assert.equal(calls.errors.length+calls.done.length,0);
  assert.equal(timers.size,0);
  assert.ok(speech.aborted);
});

test('a failed recognizer stop aborts immediately, preserving audio', async () => {
  const {calls,start,tick,timers} = fixture({stopThrows:true});
  const control = start();
  await drain();
  tick();
  control.stop();
  await drain();
  assert.ok(calls.sessions[0].aborted);
  assert.equal(calls.done.length,1);
  assert.ok(calls.done[0].blob.size);
  assert.equal(timers.size,0);
});

test('unexpected interruption of recognition flags a partial transcript', async () => {
  const {calls,start,tick} = fixture();
  const control = start();
  await drain();
  const [speech] = calls.sessions;
  speech.result(['First words']);
  speech.onend();
  tick();
  control.stop();
  await drain();
  assert.equal(calls.done.length,1);
  assert.equal(calls.done[0].text,'First words');
  assert.match(calls.done[0].error,/不完整/);
});

test('recorder timeout preserves transcript and ignores late data', async () => {
  const {calls,start,tick,timers} = fixture({audioStall:true});
  const control = start();
  await drain();
  tick();
  control.stop();
  await drain();
  calls.sessions[0].result(['Still here.']);
  calls.sessions[0].onend();
  timers.get(6000)();
  calls.recorder.ondataavailable({data:new Blob(['late data'])});
  calls.recorder.onstop();
  assert.equal(calls.done.length,1);
  assert.equal(calls.done[0].blob,null);
  assert.equal(calls.done[0].text,'Still here.');
  assert.equal(calls.ended,1);
  assert.equal(timers.size,0);
});

test('a new attempt silently abandons previous callbacks and streams',async () => {
  const {calls,start,tick,timers} = fixture();
  start();
  await drain();
  tick();
  start(false);
  await drain();
  const [speech] = calls.sessions;
  speech.result(['wrong session']);
  speech.onend();
  assert.ok(speech.aborted);
  assert.equal(calls.ended,1);
  tick(60000);
  timers.get(60000)();
  await drain();
  assert.equal(calls.ended,2);
  assert.equal(calls.done.length,1);
  assert.equal(calls.done[0].text,'');
  assert.equal(calls.errors.length,0);
});

test('denial, disconnection, silence, short clip and empty recording never complete', async () => {
  for (const mode of ['denied','disconnect','silent','short','empty']) {
    const {calls,start,tick,track} = fixture({[mode]:true});
    const control = start(mode==='denied');
    await drain();
    if (mode==='disconnect') track.ended();
    if (mode==='silent') for (let i=0;i<4;i++) calls.interval();
    tick(mode==='short' ? 100 : 1000);
    control.stop();
    await drain();
    assert.equal(calls.done.length,0,mode);
    assert.equal(calls.errors.length,1,mode);
    assert.equal(calls.sessions.length,0);
  }
});

test('recognition-only takes a single utterance without opening MediaRecorder or its microphone stream',async () => {
  const {calls,start,tick,timers} = fixture({recognitionOnly:true, denied:true});
  start(false);
  await drain();
  assert.equal(calls.prompts,0);
  const [speech] = calls.sessions;
  assert.equal(speech.continuous,false);
  assert.equal(speech.interimResults,true);
  assert.equal(calls.ready,1);
  tick();
  speech.draft(['I want']);
  speech.draft(['I wanted']);
  speech.result(['I wanted tea.']);
  speech.onend();
  speech.onend();
  assert.equal(calls.done.length,1);
  assert.equal(calls.done[0].text,'I wanted tea.');
  assert.equal(calls.done[0].blob,null);
  assert.equal(calls.done[0].error,'');
  assert.equal(calls.done[0].partial,false);
  assert.deepEqual(calls.previews,['I want','I wanted','I wanted tea.']);
  assert.equal(timers.size,0);
});

test('recognition-only never silently requests a recording after a failure',async () => {
  for (const opts of [{noSpeech:true},{startThrows:true},{},{hold:true}]) {
    const {calls,start,timers} = fixture({recognitionOnly:true,...opts});
    start();
    await drain();
    if (opts.hold) timers.get(45000)();
    else if (calls.sessions.length) calls.sessions[0].onerror({error:'network'});
    assert.equal(calls.prompts,0);
    assert.equal(calls.errors.length,1);
    assert.equal(timers.size,0);
    if (opts.hold) assert.equal(calls.sessions[0].aborted,true);
    else if (calls.sessions.length) assert.match(calls.errors[0],/網路/);
  }
});

test('interim replacement, duplicate mobile results, empty last event, and late final',async () => {
  const {calls,start,tick} = fixture();
  const control = start();
  await drain();
  const [speech] = calls.sessions;
  assert.equal(speech.interimResults,true);
  speech.draft(['I']);
  speech.draft(['I ordered tea.','I ordered tea.']);
  speech.draft(['I ordered tea.','And']);
  speech.draft(['I ordered tea.','And','And']);
  speech.draft([]);
  assert.deepEqual(calls.previews,['I','I ordered tea.','I ordered tea. And']);
  tick();
  control.stop();
  await drain();
  speech.result(['I ordered tea.','And cake.']);
  speech.onend();
  assert.equal(calls.done[0].text,'I ordered tea. And cake.');
  assert.equal(calls.done[0].partial,false);
  assert.equal(calls.done[0].error,'');
});

test('draft survives recognizer failure or timeout, flagged as incomplete and not restarted',async () => {
  for (const mode of ['timeout','error','end']) {
    const {calls,start,tick,timers} = fixture();
    const control = start();
    await drain();
    const [speech] = calls.sessions;
    speech.draft(['First sentence.','I like tea']);
    tick();
    control.stop();
    await drain();
    if (mode==='timeout') timers.get(6000)();
    if (mode==='error') speech.onerror({error:'network'});
    speech.onend();
    speech.result(['ignore']);
    assert.equal(calls.done[0].text,'First sentence. I like tea');
    assert.equal(calls.done[0].partial,true);
    assert.match(calls.done[0].error,/不完整/);
    assert.ok(calls.done[0].blob.size);
    assert.equal(calls.previews.length,1);
    assert.equal(calls.sessions.length,1);
    assert.equal(timers.size,0);
  }
});

test('recording waits to announce listening, but does not hang on stalled or denied recognition',async () => {
  for (const mode of ['slow','rejected','stall','cancel']) {
    const {calls,start,tick,timers} = fixture({hold:true});
    const control = start();
    await drain();
    const [speech] = calls.sessions;
    assert.equal(calls.ready,0);
    if (mode==='cancel') {
      control.cancel();
      speech.onstart();
      speech.result(['ignore']);
      assert.equal(calls.ready,0);
      assert.equal(calls.previews.length,0);
      assert.equal(timers.size,0);
      continue;
    }
    if (mode==='stall') timers.get(5000)();
    if (mode==='rejected') speech.onerror({error:'not-allowed'});
    if (mode==='slow') speech.onaudiostart();
    assert.equal(calls.ready,1);
    if (mode==='rejected') assert.match(calls.statuses.at(-1),/允許/);
    tick();
    control.stop();
    await drain();
    speech.onend();
    assert.equal(calls.done.length,1);
    assert.ok(calls.done[0].blob.size);
    assert.equal(timers.size,0);
  }
});

test('a soft signal is not digital silence',async () => {
  const {calls,start,tick} = fixture({soft:true});
  const control = start(false);
  await drain();
  for (let i=0;i<4;i++) calls.interval();
  tick();
  control.stop();
  await drain();
  assert.ok(calls.done[0].blob.size);
});

test('when the phone gives the mic to the recognizer, preserve its transcript',async () => {
  for (const mode of ['recorder','stream','stop']) {
    const {calls,start,tick,track,timers} = fixture();
    start();
    await drain();
    const [speech] = calls.sessions;
    if (mode==='recorder') calls.recorder.onerror();
    if (mode==='stream') track.ended();
    if (mode==='stop') calls.recorder.onstop();
    calls.recorder.ondataavailable({data:new Blob(['unplayable'])});
    calls.recorder.onstop();
    assert.equal(calls.errors.length,0);
    assert.equal(calls.ended,1);
    assert.match(calls.statuses.at(-1),/仍在辨識/);
    tick();
    speech.result(['Hello from my phone.']);
    speech.onend();
    assert.equal(calls.done.length,1);
    assert.equal(calls.done[0].blob,null);
    assert.equal(calls.done[0].text,'Hello from my phone.');
    assert.match(calls.done[0].error,/無法回放/);
    assert.equal(timers.size,0);
  }
});
