const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(require.resolve('../grammar.js'), 'utf8');

// No real network capability is provided to this context.
function harness(fetch, timers = {}) {
  const context = { window: {}, fetch, setTimeout, clearTimeout, AbortController, ...timers };
  vm.runInNewContext(code, context);
  return context.window.DiaryGrammar;
}
const diary = { title: 'My day', mood: '開心', content: 'I are very busy. We met Dr. Li.' };
const correction = {
  original: 'I are very busy.', corrected: 'I am very busy.', explanation: 'I 搭配 am。',
  grammarType: '主詞與動詞一致', natural: "I'm very busy."
};
const response = data => ({ ok: true, json: async () => data });

test('preserves punctuation, line breaks as boundaries, abbreviations and decimal numbers', () => {
  const sentences = harness().sentences('  Dr. Li spent $1.50. How was it?  “Great!”\r\nA good day\nReally？太棒了！');
  assert.deepEqual([...sentences], ['Dr. Li spent $1.50.', 'How was it?', '“Great!”', 'A good day', 'Really？', '太棒了！']);
});

test('local checks preserve the user’s own words and omit made-up alternatives', () => {
  const { corrections, source } = harness().local('Yesterday, I eat a apple with Mei. I did not went to Taipei. He don’t work here.');
  assert.equal(source, 'local');
  assert.equal(corrections.length, 3);
  assert.equal(corrections[0].original, 'Yesterday, I eat a apple with Mei.');
  assert.equal(corrections[0].corrected, 'Yesterday, I ate an apple with Mei.');
  assert.equal(corrections[1].corrected, 'I did not go to Taipei.');
  assert.equal(corrections[2].corrected, "He doesn't work here.");
  assert.ok(corrections.every(c => c.natural === '' && c.explanation));
});

test('leaves unknown sentences, common exceptions and valid compounds alone', () => {
  const text = 'Joe and I are happy. A useful tip! A university in Taiwan. An hour later. I met a user. Yesterday I had to go home. I work here because I moved yesterday.';
  assert.equal(harness().local(text).corrections.length, 0);
  assert.equal(harness().local('I feel better than yesterday. I have a photo from yesterday.').corrections.length, 0);
});

test('checks simple past time expressions at the end of short diary entries', () => {
  const result = harness().local('I go to the park yesterday. We watch a movie last night.');
  assert.equal(result.corrections[0].corrected, 'I went to the park yesterday.');
  assert.equal(result.corrections[1].corrected, 'We watched a movie last night.');
});

test('offline, blank and oversized entries make no network requests', async () => {
  let calls = 0;
  const api = harness(() => { calls++; });
  assert.equal((await api.check(diary, { online: false })).source, 'local');
  assert.equal((await api.check({ content: ' ' })).source, 'local');
  const long = await api.check({ content: 'a'.repeat(4001) + '. I are busy.' });
  assert.equal(long.corrections[0].corrected, 'I am busy.');
  assert.match(long.notice, /4,000/);
  assert.equal(calls, 0);
});

test('POST contract, validated fields and legitimate empty AI results', async () => {
  let request;
  const api = harness((url, options) => {
    request = { url, options };
    return response({ encouragement: '寫得好！', corrections: [{ ...correction, extra: 'unused' }] });
  });
  const result = await api.check({ ...diary, other: 'not sent' });
  assert.equal(result.source, 'ai');
  assert.equal(request.url, 'https://english-diary.onrender.com/api/check-grammar');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.redirect, 'error');
  assert.deepEqual(JSON.parse(request.options.body), diary);
  assert.deepEqual({ ...result.corrections[0] }, correction);
  const empty = await harness(() => response({ encouragement: '', corrections: [] })).check(diary);
  assert.equal(empty.source, 'ai');
  assert.equal(empty.corrections.length, 0);
});

test('network failures, malformed or unrelated results always fall back to the actual diary', async () => {
  for (const fetch of [
    () => { throw new Error('Network'); },
    () => ({ ok: false, status: 429 }),
    () => ({ ok: true, json: () => { throw new Error('Invalid JSON'); } }),
    () => response(null),
    () => response({ encouragement: '<img onerror="run()">', corrections: [] }),
    () => response({ encouragement: 'Hi', corrections: [correction, correction] }),
    ...[
      { original: 'A different sentence.' }, { original: 'I are' }, { natural: [] },
      { corrected: '<script>alert(1)</script>' }, { explanation: null }, { grammarType: '__proto__' }
    ].map(change => () => response({ encouragement: '', corrections: [{ ...correction, ...change }] }))
  ]) {
    const result = await harness(fetch).check(diary);
    assert.equal(result.source, 'local');
    assert.equal(result.corrections[0].corrected, 'I am very busy.');
    assert.equal(result.corrections[0].natural, '');
    assert.match(result.notice, /AI/);
  }
});

test('aborts a pending response after 15 s and clears the timer', async () => {
  let delay, abort, cleared;
  const api = harness((url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  }), {
    setTimeout(fn, ms) { abort = fn; delay = ms; return 42; },
    clearTimeout(id) { cleared = id; }
  });
  const pending = api.check(diary);
  assert.equal(delay, 15000);
  abort();
  assert.equal((await pending).source, 'local');
  assert.equal(cleared, 42);
});
