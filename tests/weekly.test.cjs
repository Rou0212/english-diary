const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const ctx = {window:{}};
runInNewContext(readFileSync(join(__dirname,'..','weekly.js'),'utf8'),ctx);
const {daily,week}=ctx.window.Lessons;
const levels=['A1','A2','B1','B2','C1'];
const date=n=>new Date(Date.UTC(2024,0,1+n)).toISOString().slice(0,10);
const fingerprint=lesson=>lesson.turns.map(t=>t.q).join('|');

function verify(scene,level,prefix){
  assert.match(scene.id,new RegExp('^'+prefix+'-[a-z0-9-]+$'));
  assert.equal(scene.level,level);
  assert.ok(scene.title && scene.role && scene.goal);
  assert.ok(Number.isInteger(scene.art)&&scene.art>=0&&scene.art<=5);
  assert.ok(scene.turns.length>=3 && scene.turns.length<=4);
  for(const t of scene.turns){
    assert.match(t.q,/\?/);
    for(const key of ['zh','hint','tip'])assert.match(t[key],/[\u4e00-\u9fff]/);
    for(const key of ['sample','q']){
      assert.match(t[key],/[a-zA-Z]/);
      assert.doesNotMatch(t[key],/[\u4e00-\u9fff]|undefined/);
    }
  }
}
test('week changes Monday by local calendar date, including leap day and New Year',()=>{
  for(const monday of [-7,0,56,63,364]){
    const first=week(date(monday),'A1');
    assert.equal(first.length,5);
    assert.equal(first[2].id,'w-'+date(monday).replaceAll('-','')+'-2-a1');
    for(let i=1;i<=6;i++)assert.deepEqual(week(date(monday+i),'A1'),first);
    assert.notEqual(first[0].title,week(date(monday+7),'A1')[0].title);
  }
  assert.throws(()=>daily('2025-02-29','A2'),/YYYY-MM-DD/);
  assert.equal(daily('2024-02-29').id,'d-20240229-a2');
});
test('weekly prompts have 104 distinct sets for five levels',()=>{
  for(const level of levels){
    const seen=new Set();
    for(let w=0;w<104;w++){
      const scenes=week(date(w*7),level);
      assert.equal(new Set(scenes.map(s=>s.title)).size,5);
      for(const scene of scenes){
        verify(scene,level,'w');
        assert.match(scene.turns[0].zh,/（[^／（）]+／[^／（）]+）$/);
        seen.add(fingerprint(scene));
      }
    }
    assert.equal(seen.size,520);
    assert.equal(new Set(week(date(0),level).map(s=>s.turns[2].q)).size,3);
    assert.equal(fingerprint(week(date(0),level)[0]),fingerprint(week(date(104*7),level)[0]));
  }
});
test('daily prompts rotate 31 topics with 12 angles, independent of ID',()=>{
  for(const level of levels){
    const seen=new Set();
    const titles=new Set();
    for(let day=0;day<372;day++){
      const scene=daily(date(day),level);
      verify(scene,level,'d');
      seen.add(fingerprint(scene));
      if(day<31)titles.add(scene.title);
    }
    assert.equal(titles.size,31);
    assert.equal(seen.size,372);
    assert.equal(fingerprint(daily(date(0),level)),fingerprint(daily(date(372),level)));
  }
});
test('levels change the questions, scaffolding and samples, not just labels',()=>{
  for(const load of [l=>daily(date(0),l),l=>week(date(0),l)[0]]){
    const group=levels.map(load);
    for(const key of ['q','sample','hint','tip']){
      assert.equal(new Set(group.map(s=>s.turns[0][key])).size,5);
    }
    assert.equal(new Set(group.map(s=>s.title)).size,1);
    const wordCount=s=>s.turns.map(t=>t.sample).join(' ').split(/\s+/).length;
    assert.ok(wordCount(group[4])>2*wordCount(group[0]));
  }
});
