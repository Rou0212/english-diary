const test = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const http = require('node:http');

const source = readFileSync(join(__dirname, '../server/server.js'), 'utf8');
const origin = 'https://rou0212.github.io';
const free = {mode:'free', level:'A2', topic:'在冰淇淋店點餐', diary:'', finish:false, history:[]};
const follow = {mode:'diary', level:'B2', diary:'I went shopping.', finish:false,
  history:[{q:'What did you buy?',answer:'I buy a hat. It was purple.'}]};
const question = {q:'What made you choose a purple hat?', zh:'你為什麼選紫色的帽子？',
  sample:'Purple is my favorite color.', hint:'可以用 I chose … because …', tip:'重讀 purple 的第一個音節。'};
const correction = {original:'I buy a hat.', corrected:'I bought a hat.',
  explanation:'用過去式 bought。', natural:'I picked up a hat.'};
const summary = {feedback:'你說出了顏色，再試試用過去式。', corrections:[correction]};

async function fixture(t, env={}) {
  const calls = [], pending = [], timers = new Set();
  const sandbox = {
    process:{env:{PORT:'0', ANTHROPIC_API_KEY:'mock-only', ...env}},
    module:{}, __dirname:join(__dirname, '../server'), console:{log(){},error(){throw Error('unexpected logging');}},
    require(name) {
      if(name==='fs') return {readFileSync:()=>''};
      if(name==='http') return {createServer(fn) {
        const server=http.createServer(fn);
        const listen=server.listen.bind(server);
        server.listen=(port,ready)=>listen(port,'127.0.0.1',ready);
        return server;
      }};
      return require(name);
    },
    Buffer, AbortController,
    setTimeout(fn,ms) {const timer = setTimeout(fn,ms);timers.add(timer);return timer;},
    clearTimeout(timer){clearTimeout(timer);timers.delete(timer);},
    async fetch(url,options) {
      assert.equal(url,'https://api.anthropic.com/v1/messages');
      assert.equal(options.headers['x-api-key'],'mock-only');
      const body=JSON.parse(options.body);
      calls.push(body);
      const reply=pending.shift();
      if(typeof reply==='function')return reply(options);
      return {ok:true, json:async()=>({content:[{type:'tool_use',name:body.tool_choice.name,input:reply}]})};
    }
  };
  runInNewContext(source,sandbox);
  const server=sandbox.module.exports;
  await once(server,'listening');
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve));
    assert.equal(timers.size,0);
  });
  function request(body, {path='/api/conversation', method='POST', headers={Origin:origin}, raw}={}) {
    return new Promise((resolve,reject)=>{
      const req=http.request({host:'127.0.0.1',port:server.address().port,path,method,
        headers:{'content-type':'application/json',connection:'close',...headers}},res=>{
        const chunks=[];
        res.on('data',b=>chunks.push(b));
        res.on('end',()=>{
          const text=Buffer.concat(chunks).toString();
          resolve({status:res.statusCode,headers:res.headers,body:text?JSON.parse(text):null});
        });
      });
      req.on('error',reject);
      req.end(raw??JSON.stringify(body));
    });
  }
  return {calls,pending,request,sandbox};
}

test('health advertises chat independently of configuration and cannot consume the key', async t=>{
  const {calls,request}=await fixture(t,{ANTHROPIC_API_KEY:''});
  const health=await request(undefined,{method:'GET',path:'/api/health',headers:{}});
  assert.equal(health.body.hasApiKey,false);
  assert.equal(health.body.conversation,true);
  assert.equal(health.headers['cache-control'],'no-store');
  assert.equal((await request(free)).status,503);
  assert.equal(calls.length,0);
});

test('retired Sonnet identifiers migrate but other configured models are preserved',async t=>{
  for (const model of ['', 'claude-sonnet-4-5-20250929', 'claude-sonnet-4-5', 'custom-model']) {
    const {pending,calls,request}=await fixture(t,{ANTHROPIC_MODEL:model});
    pending.push(question);
    assert.equal((await request(free)).status,200);
    assert.equal(calls[0].model,model==='custom-model'?model:'claude-sonnet-4-6');
  }
});

test('only safe error categories cross the API boundary',async t=>{
  const {pending,request}=await fixture(t);
  for (const [status,reason] of [[400,'billing'],[401,'auth'],[402,'billing'],[403,'permission'],[404,'model'],[429,'busy'],[529,'busy'],[500,'provider']]) {
    pending.push(()=>({ok:false,status,json:async()=>({error:{message:'credit balance private account details'}})}));
    const response=await request(free);
    assert.equal(response.status,502);
    assert.equal(response.body.reason,reason);
    assert.doesNotMatch(JSON.stringify(response.body),/private account details|mock-only/);
  }
});

test('preflight and POST enforce exact origins even with legacy wildcard',async t=>{
  const {calls,request}=await fixture(t,{ALLOWED_ORIGIN:'*'});
  const options=await request(undefined,{method:'OPTIONS'});
  assert.equal(options.status,204);
  assert.equal(options.headers['access-control-allow-origin'],origin);
  for(const val of ['null',origin+'.example.org','http://rou0212.github.io']){
    const r=await request(free,{headers:{Origin:val}});
    assert.equal(r.status,403);
    assert.equal(r.headers['access-control-allow-origin'],undefined);
  }
  assert.equal(calls.length,0);
});

test('free and diary tasks accept explicit origins and forward only necessary fields',async t=>{
  const {calls,pending,request}=await fixture(t,{ALLOWED_ORIGIN:origin+', https://my.example/'});
  pending.push({...question,extra:'hidden'},question);
  const r=await request({...free,unused:'secret'},{headers:{Origin:'https://my.example'}});
  assert.equal(r.status,200);
  assert.deepEqual(r.body,question);
  assert.deepEqual(JSON.parse(calls[0].messages[0].content),free);
  assert.equal(calls[0].max_tokens,500);
  const next=await request({...follow,history:[{...follow.history[0],recording:'unused'}]});
  assert.deepEqual(next.body,question);
  assert.deepEqual(JSON.parse(calls[1].messages[0].content),{...follow,topic:''});
  assert.match(calls[1].system,/B2/);
  assert.equal(calls[1].tool_choice.name,'next_question');
});

test('bad input fails without invoking AI',async t=>{
  const {request,calls}=await fixture(t);
  for(const input of [
    null, {}, {...free,mode:'admin'}, {...free,topic:' '}, {...free,topic:'x'.repeat(301)},
    {...free,level:'constructor'}, {...free,history:{}}, {...free,history:[null]},
    {...free,history:Array(7).fill(follow.history[0])}, {...free,history:[{q:'Hi?',answer:'x'.repeat(801)}]},
    {...free,history:[{q:'?'.repeat(501),answer:'yes'}]}, {...free,finish:true}, {...free,finish:'false'},
    {...free,diary:'I did not choose to share this.'},{...follow,diary:''},{...follow,diary:'x'.repeat(2001)}
  ]) assert.equal((await request(input)).status,400);
  assert.equal((await request(free,{headers:{Origin:origin,'content-type':'text/plain'}})).status,415);
  assert.equal((await request(free,{raw:'{'})).status,400);
  assert.equal((await request(free,{raw:'x'.repeat(66000)})).status,413);
  assert.equal(calls.length,0);
});

test('feedback accepts exact answer sentences, never invented quotes, questions, duplicates or diary text',async t=>{
  const {calls,pending,request}=await fixture(t);
  const task={...follow,finish:true};
  pending.push(summary,{...summary,corrections:[]});
  assert.deepEqual((await request(task)).body,summary);
  assert.equal(calls[0].tool_choice.name,'speaking_feedback');
  assert.equal((await request(task)).status,200);
  for(const original of [follow.history[0].q,follow.diary,'I bought a hat.','a hat.']){
    pending.push({...summary,corrections:[{...correction,original}]});
    assert.equal((await request(task)).status,502);
  }
  pending.push({...summary,corrections:[correction,correction]});
  assert.equal((await request(task)).status,502);
});

test('invalid, repeated, unsafe and failed responses are not forwarded to end users',async t=>{
  const {pending,request}=await fixture(t);
  pending.push(null,{...question,zh:'hello'},{...question,q:follow.history[0].q},
    {...question,sample:'<script>oops</script>'},()=>({ok:false}),()=>{throw Error('private diary text');});
  for(let i=0;i<6;i++){
    const response=await request(follow);
    assert.equal(response.status,502);
    assert.equal(response.body.error,'upstream_error');
    assert.doesNotMatch(JSON.stringify(response.body),/private diary text|mock-only/);
  }
});

test('provider deadline aborts a request once without retry',async t=>{
  const {calls,pending,request,sandbox}=await fixture(t);
  sandbox.setTimeout=(fn,ms)=>{assert.equal(ms,18000);return setTimeout(fn,5);};
  pending.push(({signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('timeout')))));
  assert.equal((await request(free)).status,504);
  assert.equal(calls.length,1);
});

test('grammar and chat share the cap; a forged forwarding header cannot reset it',async t=>{
  const {calls,pending,request}=await fixture(t,{RATE_LIMIT_MAX:'2'});
  const ok={encouragement:'說得好。',corrections:[]};
  pending.push(ok,question);
  const grammar=await request({content:'I like coffee.'},{path:'/api/check-grammar',headers:{}});
  assert.deepEqual(grammar.body,ok);
  assert.equal(calls[0].tool_choice.name,'submit_grammar_check');
  assert.equal((await request(free)).status,200);
  assert.equal((await request(free,{headers:{Origin:origin,'x-forwarded-for':'203.0.113.7'}})).status,429);
  assert.equal(calls.length,2);
});

test('global cap is enforced separately',async t=>{
  const {calls,pending,request}=await fixture(t,{GLOBAL_AI_LIMIT:'1'});
  pending.push(question);
  assert.equal((await request(free)).status,200);
  assert.equal((await request(free)).status,429);
  assert.equal(calls.length,1);
});
