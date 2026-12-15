"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {baseAddress,createNavidrome} = require("../lib/navidrome");
const owner = {};
const login = {action:"connect",instance:"test",address:"https://music.example.org/sub/",
  user:"Test",secret:"synthetic-pass"};
const ok = data => Response.json({"subsonic-response":{status:"ok",...data}});
const search = {action:"search",instance:"test",query:"Bücher & Musik",offset:30};

test("Navidrome base paths retain subdirectories, rejecting credentials, query strings and cleartext outside private IPs",()=>{
  assert.equal(baseAddress(login.address),"https://music.example.org/sub");
  assert.equal(baseAddress("http://192.168.10.14:4533/"),"http://192.168.10.14:4533");
  for (const address of ["https://user:secret@example.org","http://music.example.org",
      "http://192.168.1.1.example.org","ftp://localhost","file:///etc","https://example.org/?key=pass",
      "https://example.org/#password"]) assert.throws(()=>baseAddress(address));
});

test("Navidrome uses fresh salted POSTs, bounded search pages and per-window short-lived playback URLs",async()=>{
  const salts = new Set();
  const api = createNavidrome(async (url, opts)=>{
    assert.equal(opts.redirect,"error");
    assert.equal(opts.method,"POST");
    assert.equal(url.includes("?"),false);
    assert.ok(url.startsWith("https://music.example.org/sub/rest/"));
    const form = opts.body;
    assert.equal(form.get("u"),"Test");
    assert.equal(form.has("p"),false);
    assert.equal(form.has("apiKey"),false);
    assert.ok(!salts.has(form.get("s")));
    salts.add(form.get("s"));
    assert.equal(form.get("t"),crypto.createHash("md5").update(login.secret+form.get("s")).digest("hex"));
    if (url.endsWith("/ping.view")) return ok({});
    if (url.endsWith("/search3.view")) {
      assert.equal(form.get("songOffset"),"30");
      assert.equal(form.get("query"),search.query);
      return ok({searchResult3:{song:Array.from({length:31},(_,i)=>({id:"track-"+i,title:"Song "+i}))}});
    }
    assert.ok(url.endsWith("/stream.view"));
    assert.equal(form.get("id"),"track-1");
    assert.equal(opts.headers.Range,"bytes=10-");
    return new Response("abc",{status:206,headers:{"content-type":"audio/mpeg","content-range":"bytes 10-12/13"}});
  });
  assert.equal((await api.command(owner,login)).ok,true);
  assert.equal((await api.command({},search)).error,"offline");
  const result = await api.command(owner,search);
  assert.equal(result.songs.length,30);
  assert.equal(result.more,true);
  const play = {action:"play",instance:"test",id:"track-1"};
  assert.equal((await api.command(owner,{...play,id:"unknown"})).ok,false);
  const {url} = await api.command(owner,play);
  assert.match(url,/^bockis-audio:\/\/stream\/[a-f0-9]{48}$/);
  const request = new Request(url,{headers:{Range:"bytes=10-"}});
  const response = await api.stream(request);
  assert.equal(response.status,206);
  assert.equal(response.headers.get("content-range"),"bytes 10-12/13");
  assert.equal(await response.text(),"abc");
  assert.equal(salts.size,3);
  const second=await api.command(owner,play);
  assert.notEqual(url,second.url);
  assert.equal((await api.stream(request)).status,404);
  await api.command(owner,{action:"disconnect",instance:"test"});
  assert.equal((await api.stream(new Request(second.url))).status,404);
});

test("API keys stay in the HTTPS form body, local HTTP needs opt-in and rejects keys",async()=>{
  const api = createNavidrome(async (url, {body})=>{
    assert.equal(url,"https://music.example.org/sub/rest/ping.view");
    assert.equal(body.get("apiKey"),"nds_fake");
    assert.ok(!["u","p","t","s"].some(key=>body.has(key)));
    return ok({});
  });
  const key = {...login,user:"",secret:"nds_fake"};
  assert.equal((await api.command(owner,key)).ok,true);
  const address="http://127.0.0.1:4533/";
  assert.equal((await api.command(owner,{...key,address,allowHttp:true})).error,"address");
  assert.equal((await api.command(owner,{...login,address})).error,"address");
});

test("failed login cannot leak server text or create a usable session",async()=>{
  const api = createNavidrome(async()=>Response.json({"subsonic-response":{status:"failed",error:{code:40,message:"private"}}}));
  assert.deepEqual(await api.command(owner,login),{ok:false,error:"auth"});
  assert.deepEqual(await api.command(owner,search),{ok:false,error:"offline"});
});

test("closing the panel during login aborts the request and a stale disconnect cannot end the next session",async()=>{
  let done;
  const api = createNavidrome((url,options)=>new Promise(resolve=>{done={resolve,signal:options.signal};}));
  const first = api.command(owner,login);
  const old = done;
  const second = api.command(owner,{...login,instance:"new"});
  assert.equal(old.signal.aborted,true);
  old.resolve(ok({}));
  assert.equal((await first).ok,false);
  done.resolve(ok({}));
  assert.equal((await second).ok,true);
  assert.equal((await api.command(owner,{action:"disconnect",instance:"test"})).ok,false);
  assert.equal(done.signal.aborted,false);
  api.disconnect(owner);
  assert.equal(done.signal.aborted,true);
});
