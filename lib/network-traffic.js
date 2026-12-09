"use strict";

function readCounter(value) {
  return typeof value === "string" && /^\d+$/.test(value) ? BigInt(value) : null;
}

function delta(current, previous) {
  return current >= previous ? Number(current - previous) : 0;
}

function normalizeNetworkRows(raw, previous) {
  const rows = new Map();
  for (const item of Array.isArray(raw) ? raw : raw ? [raw] : []) {
    const tx = readCounter(item.tx);
    const rx = readCounter(item.rx);
    const timestamp = readCounter(item.timestamp);
    const frequency = readCounter(item.frequency);
    const name = typeof item.name === "string" ? item.name : "";
    const id = item.id || null;
    if (!name || tx === null || rx === null || timestamp === null || !frequency) continue;

    const last = previous.get(name);
    const seconds = last && last.id === id && last.frequency === frequency
      ? Number(timestamp - last.timestamp) / Number(frequency) : 0;
    rows.set(name, {
      name, id, description: item.description || "", tx, rx, timestamp, frequency,
      upBps: seconds > 0 ? Math.round(delta(tx, last.tx) / seconds) : 0,
      downBps: seconds > 0 ? Math.round(delta(rx, last.rx) / seconds) : 0
    });
  }
  return rows;
}

function createNetworkTrafficSampler(readRows, pickAdapter, {
  now = () => performance.now(), ttlMs = 4500
} = {}) {
  let rows = new Map();
  let fetchedAt = -Infinity;
  let pending;
  let baseline;
  let totalUp = 0;
  let totalDown = 0;

  const needsSample = () => !pending && now() - fetchedAt >= ttlMs;
  function read(fetch = readRows) {
    if (pending) return pending;
    if (!needsSample()) return Promise.resolve(rows);
    pending = Promise.resolve().then(fetch).then(raw => {
      rows = normalizeNetworkRows(raw, rows);
      fetchedAt = now();
      return rows;
    }).finally(() => { pending = null; });
    return pending;
  }

  async function traffic() {
    const snapshot = await read();
    const wanted = pickAdapter().toLowerCase();
    const ordered = [...snapshot.values()].sort((a, b) => (b.upBps + b.downBps) - (a.upBps + a.downBps));
    const row = (wanted && (
      ordered.find(item => item.name.toLowerCase() === wanted)
      || ordered.find(item => item.name.toLowerCase().includes(wanted.slice(0, 8)))
    )) || ordered[0];
    if (row && baseline !== row) {
      // Counters refer to one interface and are cumulative. A shared
      // snapshot advances the totals once even if two monitors read it.
      if (baseline?.name === row.name && baseline.id === row.id &&
          baseline.frequency === row.frequency && row.timestamp > baseline.timestamp) {
        totalUp += delta(row.tx, baseline.tx);
        totalDown += delta(row.rx, baseline.rx);
      }
      baseline = row;
    }
    return { upBps: row?.upBps ?? 0, downBps: row?.downBps ?? 0, totalUp, totalDown };
  }

  return { needsSample, read, traffic };
}

module.exports = { createNetworkTrafficSampler };
