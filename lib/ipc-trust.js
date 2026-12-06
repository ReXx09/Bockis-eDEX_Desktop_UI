"use strict";
const path = require('node:path');
const { fileURLToPath } = require('node:url');

// A registered BrowserWindow alone is not proof of the document it hosts.
function trustedDocument(event, expectedPath) {
  try {
    const frame = event.senderFrame;
    if (!frame || frame !== event.sender.mainFrame) return false;
    const url = new URL(frame.url);
    if (url.protocol !== 'file:' || url.host || url.username || url.password) return false;
    const actual = fileURLToPath(url);
    return path.relative(path.resolve(expectedPath), path.resolve(actual)) === '';
  } catch { return false; }
}
module.exports = { trustedDocument };
