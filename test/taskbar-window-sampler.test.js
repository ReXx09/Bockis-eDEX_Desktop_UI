"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { PassThrough } = require("node:stream");
const { createTaskbarWindowSampler } = require("../lib/taskbar-window-sampler");

function fixture(t) {
  let time = 0;
  const children = [];
  const sampler = createTaskbarWindowSampler(() => {
    const child = new EventEmitter();
    child.stdin = new PassThrough();
    child.stdout = new PassThrough();
    child.requests = 0;
    child.stdin.on("data", () => { child.requests++; });
    child.kill = () => { child.killed = true; };
    child.reply = value => child.stdout.write(`ok ${Buffer.from(value, "utf8").toString("base64")}\n`);
    children.push(child);
    return child;
  }, { now: () => time, idleMs: 30000 });
  t.after(() => sampler.stop());
  return { sampler, children, advance: ms => { time += ms; } };
}

test("Taskbar polls share a worker, an in-flight reply, and recently fetched state", async (t) => {
  const { sampler, children, advance } = fixture(t);
  const first = sampler.read();
  const second = sampler.read();
  assert.equal(children.length, 1);
  assert.equal(children[0].requests, 1);
  children[0].reply("123\nFenster");
  assert.deepEqual(await Promise.all([first, second]), ["123\nFenster", "123\nFenster"]);
  advance(1200);
  assert.equal(await sampler.read(), "123\nFenster");
  assert.equal(children[0].requests, 1);
  advance(800);
  const next = sampler.read();
  children[0].reply("456");
  assert.equal(await next, "456");
  assert.equal(children.length, 1);
  assert.equal(children[0].requests, 2);
});

test("A failed taskbar worker rejects its pending reply and restarts after a cooldown", async (t) => {
  const { sampler, children, advance } = fixture(t);
  const first = sampler.read();
  children[0].emit("exit", 1);
  await assert.rejects(first, /unerwartet beendet/);
  await assert.rejects(sampler.read(), /unerwartet beendet/);
  advance(5100);
  const retry = sampler.read();
  assert.equal(children.length, 2);
  children[1].reply("789");
  assert.equal(await retry, "789");
});

test("The taskbar worker stops when idle and starts again on demand", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { sampler, children, advance } = fixture(t);
  const first = sampler.read();
  children[0].reply("123");
  await first;
  advance(31000);
  t.mock.timers.tick(31000);
  assert.equal(children[0].killed, true);
  const next = sampler.read();
  children[1].reply("456");
  assert.equal(await next, "456");
});
