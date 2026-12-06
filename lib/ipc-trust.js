"use strict";
const path = require('node:path');
const { fileURLToPath } = require('node:url');

function isDocumentUrl(value, expectedPath) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'file:' || url.host || url.username || url.password) return false;
    const actual = fileURLToPath(url);
    return path.relative(path.resolve(expectedPath), path.resolve(actual)) === '';
  } catch { return false; }
}

// A registered BrowserWindow alone is not proof of the document it hosts.
function trustedDocument(event, expectedPath) {
  try {
    const frame = event.senderFrame;
    if (!frame || frame !== event.sender.mainFrame) return false;
    return isDocumentUrl(frame.url, expectedPath);
  } catch { return false; }
}
module.exports = { trustedDocument, isDocumentUrl };
