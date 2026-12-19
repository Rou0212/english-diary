const test = require('node:test');
const assert = require('node:assert/strict');
const {runInNewContext} = require('node:vm');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');

function fixture() {
  const store = new Map();
  const ctx = { localStorage: { getItem:k=>store.get(k)??null, setItem:(k,v)=>store.set(k,v) },
    showToast(){}, window:{} };
  for(const file of ['diary.js','grammar.js','journal.js','scenes.js','practice.js']) {
    runInNewContext(readFileSync(join(__dirname,'..',file),'utf8'),ctx);
  }
  ctx.DiaryGrammar=ctx.window.DiaryGrammar;
  return {store,ctx};
}
test('previous entries, dates and corrected lines survive',()=>{
  const {ctx,store}=fixture();
  const entry = {date:ctx.todayStr(), content:'I are happy. I went to work.',correctionsSource:'ai',
    corrections:[{original:'I are happy.',corrected:'I am happy.'}]};
  store.set('englishDiary_entries_v1',JSON.stringify([entry]));
  assert.equal(ctx.calcStreak(ctx.loadEntries()),1);
  assert.equal(ctx.linesForEntry(ctx.loadEntries()[0])[0].en,'I am happy.');
  assert.equal(ctx.linesForEntry(entry)[1].en,'I went to work.');
  entry.correctionsSource='mock';
  assert.equal(ctx.linesForEntry(entry)[0].en,'I are happy.');
  assert(ctx.saveEntries([entry]));
  ctx.markDailyTaskDone(entry.date);
  assert.equal(ctx.calcDailyTaskStreak(ctx.loadDailyTaskLog()),1);
  assert.equal(JSON.parse(store.get('englishDiary_dailyTaskLog_v1'))[entry.date],true);
});
test('malformed diaries are never silently overwritten',()=>{
  const {ctx,store}=fixture();
  store.set('englishDiary_entries_v1','{');
  assert.equal(ctx.saveEntries([]),false);
  assert.equal(store.get('englishDiary_entries_v1'),'{');
});
test('word comparison preserves repeated words, contractions and digits',()=>{
  const {ctx}=fixture();
  const diff=ctx.computeWordDiff(ctx.tokenizeSentence('I’m very very happy at 2.'),ctx.tokenizeSentence("I'm very happy at 3!"));
  assert.equal(diff.filter(d=>d.type==='missing').map(d=>d.word).join(','),'very,2');
  assert.equal(diff.find(d=>d.type==='extra').word,'3');
});
test('all scenario turns have an example and pronunciation or usage guidance',()=>{
  const {ctx}=fixture();
  const scenes=ctx.window.SCENES;
  assert.equal(new Set(scenes.map(s=>s.id)).size,6);
  assert.equal(scenes.flatMap(s=>s.turns).length,23);
  for(const s of scenes)for(const [i,t] of s.turns.entries()){
    assert.ok(t.q&&t.zh&&t.hint&&t.sample&&t.tip);
    assert.equal(typeof ctx.coaching(s,i,t.sample),'string');
  }
});
