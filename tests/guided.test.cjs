const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const context = {window: {}};
for (const path of ['../grammar.js','../guided.js']) {
  runInNewContext(readFileSync(require.resolve(path),'utf8'), context);
}
const {next, finish} = context.window.Guided;

test('free practice understands Chinese and English topic keywords at all levels', () => {
  const pairs = [['購物','shopping'],['朋友','friends'],['飲食','food'],['工作','work'],['旅遊','travel'],['心情','mood'],['休閒','hobbies']];
  for (const level of ['A1','A2','B1','B2','C1']) {
    const topics = new Set();
    for (const [zh,en] of pairs) {
      const first = next({mode:'free',topic:zh,level});
      assert.equal(first.q, next({mode:'free',topic:en,level}).q);
      topics.add(first.q);
      const history = [];
      for (let i = 0; i < 5; i++) {
        const turn = next({mode:'free',topic:zh,level,history});
        for(const k of ['q','zh','hint','sample','tip']) assert.ok(turn[k]);
        assert.equal(history.some(h=>h.q===turn.q),false);
        history.push({q:turn.q,answer:turn.sample});
      }
      assert.equal(next({mode:'free',topic:zh,level,history}),null);
    }
    assert.equal(topics.size,7);
  }
  assert.notEqual(next({topic:'work',level:'A1'}).q, next({topic:'work',level:'C1'}).q);
});

test('diary opening, follow-up and change of subject use the learner’s words', () => {
  const conversation = { mode:'diary', diary:'I went shopping with my friends today.', history:[] };
  const initial = next(conversation);
  assert.equal(initial.q, 'What did you buy?');
  conversation.history.push({q:initial.q,answer:'I bought a pair of shoes.'});
  const second = next(conversation);
  assert.match(second.q,/choose/);
  conversation.history.push({q:second.q,answer:'I was tired after work.'});
  assert.match(next(conversation).q,/relax/);
  assert.match(next({mode:'diary',diary:'I bought a new dress.'}).q, /choose/);
  assert.match(next({mode:'diary',diary:'I ate sushi today.'}).q,/taste/);
});

test('unknown topics and empty responses still give five distinct prompts without echoing arbitrary input', () => {
  const history=[];
  for (let i = 0; i < 5; i++) {
    const turn = next({topic:'<script>XYZ</script>',history});
    assert.ok(turn.q && !turn.q.includes('<'));
    history.push({q:turn.q,answer:''});
  }
  assert.equal(new Set(history.map(h => h.q)).size,5);
});

test('recap only corrects learner replies and suppresses duplicate corrections', () => {
  const entry = {q:'Yesterday I go to the park.',answer:'I are happy. I went shopping.'};
  const recap = finish({mode:'diary',diary:'I ate a apple.',history:[entry,entry]});
  assert.equal(recap.corrections.length, 1);
  assert.equal(recap.corrections[0].original,'I are happy.');
  assert.equal(recap.corrections[0].corrected,'I am happy.');
  assert.ok(recap.corrections[0].explanation);
  assert.match(recap.feedback,/try it on/);
  assert.doesNotMatch(recap.feedback,/AI|分數/);
});

test('no text means no invented answer, feedback adapts to level and reply length', () => {
  assert.match(finish({history:[{answer:'  '}]}).feedback,/還沒有/);
  assert.match(finish({history:[{answer:'The beach.'}]}).feedback,/精簡/);
  const long = [{answer:'I slept because I was tired.'}];
  assert.match(finish({history:long,level:'C1'}).feedback,/Having said that/);
  assert.match(finish({history:long,level:'A1'}).feedback,/How about you/);
});
