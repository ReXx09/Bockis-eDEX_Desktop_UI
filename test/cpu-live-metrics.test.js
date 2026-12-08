const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const { normalizeCpuLiveMetrics } = require("../lib/cpu-live-metrics");

test("Uses the aggregate Windows CPU frequency and I/O counters", () => {
  const metrics = normalizeCpuLiveMetrics({
    cpu: [
      { Name: "0,0", ProcessorFrequency: 3400, PercentProcessorPerformance: 155 },
      { Name: "_Total", ProcessorFrequency: 3400, PercentProcessorPerformance: 137 }
    ],
    disk: [
      { Name: "0 C:", DiskReadBytesPersec: 100, DiskWriteBytesPersec: 50 },
      { Name: "_Total", DiskReadBytesPersec: 300, DiskWriteBytesPersec: 200 }
    ],
    network: [
      { Name: "Ethernet", BytesReceivedPersec: 400, BytesSentPersec: 250 }
    ]
  });

  assert.equal(metrics.currentGHz, 4.66);
  assert.equal(metrics.diskReadBps, 300);
  assert.equal(metrics.diskWriteBps, 200);
  assert.equal(metrics.netRxBps, 400);
  assert.equal(metrics.netTxBps, 250);
  assert.equal(metrics.ioBps, 1150);
  assert.equal(metrics.ioAvailable, true);
});

test("Leaves live readings unavailable when Windows counters are missing", () => {
  const metrics = normalizeCpuLiveMetrics({});
  assert.equal(metrics.currentGHz, null);
  assert.equal(metrics.ioAvailable, false);
  assert.equal(metrics.ioBps, 0);
});

test("concurrent monitor reads share one PowerShell query and a later read starts fresh", async () => {
  const source = readFileSync(join(__dirname, "..", "lib", "net-info.js"), "utf8");
  const commands = [];
  const script = source.slice(source.indexOf("const pendingPsQueries"), source.indexOf("function parseJson"));
  const runPs = vm.runInNewContext(`${script}\nrunPs;`, {
    execFile: (_file, args, options, done) => commands.push({ command: args.at(-1), timeout: options.timeout, done })
  });
  const first = runPs("processes", 4500);
  const mirror = runPs("processes", 4500);
  const memory = runPs("memory", 1800);
  assert.equal(first, mirror);
  assert.deepEqual(commands.map(({ command }) => command), ["processes", "memory"]);
  commands[0].done(null, " process list ");
  commands[1].done(new Error("timeout"));
  assert.equal(await first, "process list");
  assert.equal(await memory, "");
  const next = runPs("processes", 4500);
  assert.equal(commands.length, 3);
  commands[2].done(null, "new sample");
  assert.equal(await next, "new sample");
});
