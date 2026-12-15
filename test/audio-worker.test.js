"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { PassThrough } = require("node:stream");
const { once } = require("node:events");
const { createAudioWorker } = require("../lib/audio-worker");

function fakeWorker(options = {}) {
  const commands = [];
  const children = [];
  function spawnImpl(path, args) {
    assert.equal(path,"helper");
    assert.deepEqual(args,["--audio-pipe"]);
    const child = new EventEmitter();
    child.stdin = new PassThrough();
    child.stdout = new PassThrough();
    child.kill = () => child.emit("exit");
    child.stdin.on("data", data => commands.push(JSON.parse(data)));
    children.push(child);
    return child;
  }
  const worker = createAudioWorker(()=>"helper",{...options, spawnImpl});
  return {worker, children, commands};
}

test("audio worker shares concurrent spectrum reads, serializes writes and recovers after a failed command", async t => {
  const {worker,children,commands} = fakeWorker();
  t.after(()=>worker.stop());
  const a = worker.spectrum();
  const b = worker.spectrum();
  const failed = assert.rejects(worker.request(["--mixer","missing","mute","1"]),/fehlgeschlagen/);
  const c = worker.request(["--mixer"]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(commands,[["--spectrum"]]);
  children[0].stdout.write("[0.5]\n");
  assert.deepEqual(await Promise.all([a,b]),[[0.5],[0.5]]);
  children[0].stdout.write("null\n");
  await failed;
  children[0].stdout.write("[]\n");
  assert.deepEqual(await c,[]);
  assert.equal(children.length,1);
  assert.deepEqual(commands.map(a=>a[0]),["--spectrum","--mixer","--mixer"]);
});

test("audio worker closes idle input, restarts on demand and stops permanently on shutdown", async t => {
  const {worker,children} = fakeWorker({idleMs:10});
  t.after(()=>worker.stop());
  const a = worker.request(["--mixer"]);
  await new Promise(resolve=>setImmediate(resolve));
  const finished = once(children[0].stdin,"finish");
  children[0].stdout.write("[]\n");
  await a;
  const keepAlive = setTimeout(()=>{},500);
  await finished;
  clearTimeout(keepAlive);
  const b = worker.request(["--mixer"]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(children.length,2);
  children[0].emit("exit");
  children[1].stdout.write("[1]\n");
  assert.deepEqual(await b,[1]);
  worker.stop();
  await assert.rejects(worker.spectrum(),/gestoppt/);
});

test("a timeout never retries the write or misroutes a late response", async t => {
  const {worker,children,commands} = fakeWorker({timeoutMs:40});
  t.after(()=>worker.stop());
  await assert.rejects(worker.request(["--mixer","session","mute","1"]), /abgelaufen/);
  const read = worker.request(["--mixer"]);
  await new Promise(resolve=>setImmediate(resolve));
  children[0].stdout.write("[1]\n");
  children[1].stdout.write("[2]\n");
  assert.deepEqual(await read,[2]);
  assert.equal(commands.length,2);
});
