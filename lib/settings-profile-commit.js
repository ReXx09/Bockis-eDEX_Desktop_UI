"use strict";
const policy = require('../src/renderer/performance-profile');

// A renderer supplies a draft and its baseline, never a monitor ID or profile map.
// Compare against the same disk snapshot used for the atomic settings write.
function validateProfile(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== Object.keys(policy.defaults).length ||
      !Object.keys(policy.defaults).every(key => Object.hasOwn(value, key) && policy.choices[key].includes(value[key]))) {
    throw new Error('Invalid performance profile');
  }
  return policy.normalize(value);
}
function mergeProfileCommit(current, displayId, command) {
  if (!command || typeof command !== 'object' || Array.isArray(command) ||
      Object.keys(command).length !== 2 || !Object.hasOwn(command, 'draft') || !Object.hasOwn(command, 'expected')) {
    throw new Error('Invalid performance profile commit');
  }
  const draft = validateProfile(command.draft);
  const expected = validateProfile(command.expected);
  if (JSON.stringify(policy.effective(current, displayId)) !== JSON.stringify(expected)) {
    throw new Error('Leistungsprofil wurde an anderer Stelle geändert. Bitte Einstellungen neu öffnen.');
  }
  return policy.update(current, displayId, draft);
}
module.exports = { mergeProfileCommit };
