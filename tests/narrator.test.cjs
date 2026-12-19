const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const script = readFileSync(join(__dirname, '../narrator.js'), 'utf8');

function voice(name,lang='en-US',localService=true) {
  return {name,lang,localService,voiceURI:lang+'-'+name};
}

function fixture(list=[]) {
  const calls = [], errors = [], ends = [], timers = new Set();
  const synth = {
    getVoices:()=>list,
    speak:u=>calls.push(u),
    cancel(){ this.cancels=(this.cancels||0)+1; calls.at(-1)?.onerror({error:'canceled'}); },
    resume(){ this.paused=false; }
  };
  const window = {
    speechSynthesis:synth,
    SpeechSynthesisUtterance:class { constructor(text){ this.text=text; } }
  };
  runInNewContext(script,{
    window,
    setTimeout(fn){timers.add(fn);return fn;},
    clearTimeout(fn){timers.delete(fn);}
  });
  const narrator=window.Narrator;
  const play=(s,opts={})=>narrator.speak(s,{
    ...opts,onEnd:()=>ends.push(true),onError:e=>errors.push(e)
  });
  return {window,narrator,play,synth,calls,ends,errors,timers};
}

test('rank matching English voices without switching a private diary to a remote voice',()=>{
  const US=voice('Ava (Enhanced)','en_US'), UK=voice('Daniel (Premium)','en-GB');
  const remote=voice('Online Natural','en-US',false);
  const standard=voice('English US'), silly=voice('Bubbles');
  const {narrator,calls,play}=fixture([standard,silly,UK,remote,US,voice('Other','zh-TW')]);
  assert.deepEqual(Array.from(narrator.voices('en-US')),[remote,US,standard,silly]);
  assert.deepEqual(Array.from(narrator.voices('en-GB')),[UK]);
  play('My diary.');
  assert.equal(calls[0].voice,US);
  play('Can I get a tea?',{voiceURI:remote.voiceURI});
  assert.equal(calls[1].voice,remote);
  play('How are you?',{lang:'en-GB',voiceURI:remote.voiceURI});
  assert.equal(calls[2].voice,UK);
  assert.equal(calls[2].lang,'en-GB');
});

test('starts synchronously with empty voices, checks again on the next tap and resumes audio',()=>{
  const list=[];
  const {narrator,calls,synth,play}=fixture(list);
  assert.equal(narrator.available(),true);
  synth.paused=true;
  assert.equal(play('Sure!'),true);
  assert.equal(synth.paused,false);
  assert.equal(calls[0].voice,undefined);
  assert.equal(calls[0].lang,'en-US');
  list.push(voice('Mia'));
  play('Hi.');
  assert.equal(calls[1].voice,list[0]);
});

test('keep complete sentences, prices, time, honorifics, contractions and quoted questions',()=>{
  const {calls,play,ends,errors,timers}=fixture();
  const lines=['Hi!', 'What can I get for you?', 'Can I get an iced latte, please?',
    'Dr. Kim paid $12.95 at 4:05 p.m. yesterday.', 'It’s a deal!', '“Is it far?”', "I'll be there soon."];
  play(lines.join(' '));
  lines.forEach((line,i)=>{
    assert.equal(calls[i].text,line);
    calls[i].onend();
  });
  assert.ok(calls[0].pitch>calls[1].pitch && calls[2].pitch>calls[1].pitch);
  assert.notEqual(calls[2].rate,calls[3].rate);
  assert.equal(timers.size,0);
  assert.deepEqual(errors,[]);
  assert.equal(ends.length,1);
});

test('slow phrases retain all words, prefer clauses, and support steady and single-word practice',()=>{
  const {calls,play}=fixture();
  const lead='Yesterday I came back from a wonderful camping trip with my closest friends,';
  const text=lead+' and we are already talking about a longer trip to the mountains next summer.\nWe had a great time.';
  play(text,{slow:true,style:'steady'});
  assert.equal(calls[0].text,lead);
  for (const u of calls) {
    assert.equal(u.pitch,1);
    assert.ok(u.rate<0.85);
    u.onend();
  }
  assert.equal(calls.map(u=>u.text).join(' '),text.replace('\n',' '));
  play('coffee',{slow:true});
  assert.equal(calls.at(-1).text,'coffee');
  assert.ok(calls.at(-1).rate < 0.75);
});

test('new taps and manual stop silence all stale events without errors or replay',()=>{
  const {play,narrator,calls,synth,ends,errors,timers}=fixture();
  play('One. Two.');
  play('Three. Four.');
  calls[0].onend();
  assert.equal(calls.length,2);
  calls[1].onend();
  calls[1].onend();
  assert.equal(calls.length,3);
  narrator.stop();
  calls[2].onend();
  assert.equal(synth.cancels,2);
  assert.equal(timers.size+ends.length+errors.length,0);
});

test('missing voice retries at most once, stalled or unavailable speech fails cleanly',()=>{
  const {window,play,narrator,calls,errors,timers}=fixture([voice('Samantha')]);
  play('Hello.');
  calls[0].onerror({error:'voice-unavailable'});
  assert.equal(calls.length,2);
  assert.equal(calls[1].voice,undefined);
  calls[1].onerror({error:'voice-unavailable'});
  assert.equal(errors.length,1);
  play('Still there?');
  [...timers][0]();
  assert.equal(errors.length,2);
  delete window.speechSynthesis;
  assert.equal(narrator.available(),false);
  assert.equal(play('Can you hear me?'),false);
  assert.equal(errors.length,3);
  assert.equal(timers.size,0);
});
