const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
function browser(){
  const mem=new Map();
  const c={localStorage:{getItem:k=>mem.get(k)??null,setItem:(k,x)=>mem.set(k,x)}};
  c.window=c;
  for(const file of ['diary','scenes','weekly','learning','conversation'])runInNewContext(readFileSync(join(__dirname,'..',file+'.js'),'utf8'),c);
  c.todayStr=()=> '2028-02-28';
  return c;
}
test('saved weekly and daily IDs resolve even after level or day changes',()=>{
  const c=browser();
  for(const level of ['A1','A2','B1','B2','C1']){
    for(const s of [...c.Lessons.week('2026-02-05',level),c.Lessons.daily('2026-02-05',level)])assert.equal(c.getScene(s.id).turns[0].q,s.turns[0].q);
  }
  assert.equal(c.getScene('d-20260231-c1'),undefined);
});
test('a completed combination is counted only once and auto level can be disabled',()=>{
  const c=browser();
  const scenes=c.Lessons.week('2026-02-05','A2');
  for (let i of [0,0,1])c.suggestProgress(scenes[i]);
  assert.equal(c.progress().practiced.length,2);
  c.suggestProgress(scenes[2]);
  assert.equal(c.progress().level,'B1');
  c.chooseLevel('B2',false);
  for(const s of c.Lessons.week('2026-02-05','B2'))c.suggestProgress(s);
  assert.equal(c.progress().level,'B2');
});
test('diff is queued tomorrow and three separate reviews graduate, including leap year',()=>{
  const c=browser(),s={items:[{en:'I bought two cups.'}],index:0};
  c.rememberAttempt(s,{text:'I bought cups.'});
  assert.equal(c.reviews()[0].due,'2028-02-29');
  c.todayStr=()=> '2028-02-29';
  for(let i=0;i<3;i++)c.rememberAttempt(s,{text:'I bought two cups.'});
  assert.equal(c.reviews()[0].due,'2028-03-03');
  c.todayStr=()=> '2028-03-03';
  c.rememberAttempt(s,{text:'I bought two cups.'});
  c.rememberAttempt(s,{text:'I bought two cups.'});
  assert.equal(c.reviews()[0].due,'2028-03-10');
  c.todayStr=()=> '2028-03-10';
  c.rememberAttempt(s,{text:'I bought two cups.'});
  assert.equal(c.reviews().length,0);
});
test('no automatic storage of private chat answers or missing transcripts',()=>{
  const c=browser();
  c.rememberAttempt({live:{},drill:true,items:[{sample:'My diary.'}],index:0},{text:'Me'});
  c.rememberAttempt({items:[{en:'No speech.'}],index:0},{text:''});
  assert.equal(c.reviews().length,0);
});
test('validates remote replies and refuses unrelated corrections',()=>{
  const c=browser(),history=[{q:'Why?',answer:'I are happy.'}];
  assert.equal(c.validTalk({q:'Why?',zh:'為什麼',hint:'提示',tip:'重音',sample:'OK'},history,false),false);
  assert.equal(c.validTalk({feedback:'試試看',corrections:[{original:'I are sad.',corrected:'I am sad.',explanation:'主詞'}]},history,true),false);
});
