"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createNetworkTrafficSampler } = require("../lib/network-traffic");

const row = (name, tx, rx, timestamp) => ({
  name, tx: String(tx), rx: String(rx), timestamp: String(timestamp), frequency: "1000"
});

test("Concurrent network readers count each byte delta once and use counter timestamps", async () => {
  const large = 9007199254740993n;
  let now = 0;
  let rows = [row("Ethernet", large, 0, 1000)];
  let calls = 0;
  const sampler = createNetworkTrafficSampler(async () => { calls++; return rows; }, () => "Ethernet", { now: () => now });
  assert.deepEqual(await sampler.traffic(), { upBps: 0, downBps: 0, totalUp: 0, totalDown: 0 });
  now += 6000;
  rows = [row("Ethernet", large + 600n, 1200, 7000)];
  const [a, b] = await Promise.all([sampler.traffic(), sampler.traffic()]);
  assert.deepEqual(a, { upBps: 100, downBps: 200, totalUp: 600, totalDown: 1200 });
  assert.deepEqual(a, b);
  assert.equal(calls, 2);
  assert.deepEqual(await sampler.traffic(), b);
  assert.equal(calls, 2);
});

test("Combined CPU/network reads supply the traffic panel and adapter changes establish a new baseline", async () => {
  let now = 0;
  let wanted = "Ethernet";
  const sampler = createNetworkTrafficSampler(() => assert.fail("The network snapshot should already be available"), () => wanted, { now: () => now });
  await sampler.read(async () => [row("Ethernet", 400, 800, 1000), row("Wi-Fi", 2000, 3000, 1000)]);
  await sampler.traffic();
  now += 5000;
  await sampler.read(async () => [row("Ethernet", 900, 1800, 6000), row("Wi-Fi", 2200, 3300, 6000)]);
  assert.deepEqual(await sampler.traffic(), { upBps: 100, downBps: 200, totalUp: 500, totalDown: 1000 });
  wanted = "Wi-Fi";
  assert.deepEqual(await sampler.traffic(), { upBps: 40, downBps: 60, totalUp: 500, totalDown: 1000 });
  now += 5000;
  await sampler.read(async () => [row("Wi-Fi", 10, 20, 11000)]);
  assert.deepEqual(await sampler.traffic(), { upBps: 0, downBps: 0, totalUp: 500, totalDown: 1000 });
});

test("Switching between native and CIM counters on the same adapter name resets the baseline", async () => {
  let now = 0;
  let snapshot = [row("Ethernet", 100, 200, 1000)];
  const sampler = createNetworkTrafficSampler(async () => snapshot, () => "Ethernet", { now: () => now });
  await sampler.traffic();
  now += 5000;
  snapshot = [{ ...row("Ethernet", 800, 900, 6000), id: "windows-interface-id" }];
  assert.deepEqual(await sampler.traffic(), { upBps: 0, downBps: 0, totalUp: 0, totalDown: 0 });
  now += 5000;
  snapshot = [{ ...row("Ethernet", 1300, 1900, 11000), id: "windows-interface-id" }];
  assert.deepEqual(await sampler.traffic(), { upBps: 100, downBps: 200, totalUp: 500, totalDown: 1000 });
});
