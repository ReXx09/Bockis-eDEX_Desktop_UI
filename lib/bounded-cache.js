"use strict";

// Limits retained entries and their estimated memory weight. Expired entries
// are removed on access, and reads promote entries for LRU eviction.
function createBoundedCache({ maxEntries, maxWeight = Infinity, ttlMs, weightOf = () => 1, now = Date.now }) {
  const entries = new Map();
  let weight = 0;
  function remove(key) {
    const entry = entries.get(key);
    if (!entry) return;
    entries.delete(key);
    weight -= entry.weight;
  }
  function get(key) {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (entry.expires <= now()) { remove(key); return undefined; }
    entries.delete(key);
    entries.set(key, entry);
    return entry.value;
  }
  function set(key, value, lifetime = ttlMs) {
    remove(key);
    const size = weightOf(value, key);
    if (!Number.isFinite(size) || size < 0 || size > maxWeight || lifetime <= 0) return;
    entries.set(key, { value, weight: size, expires: now() + lifetime });
    weight += size;
    while (entries.size > maxEntries || weight > maxWeight) remove(entries.keys().next().value);
  }
  return { get, set, has: key => get(key) !== undefined, get size() { return entries.size; }, get weight() { return weight; } };
}
module.exports = { createBoundedCache };
