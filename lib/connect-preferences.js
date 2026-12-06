'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
function loadConnectPreferences(dir) {
  const file = path.join(dir, 'connect-private.json');
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!/^[a-f0-9]{64}$/.test(data.token) || typeof data.token !== 'string') throw Error('Invalid Connect token file');
    return { token: data.token, enabled: data.enabled === true };
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const data = { token: crypto.randomBytes(32).toString('hex'), enabled: false };
    saveConnectPreferences(dir, data);
    return data;
  }
}
function saveConnectPreferences(dir, data) {
  if (typeof data.token !== 'string' || !/^[a-f0-9]{64}$/.test(data.token)) throw Error('Invalid Connect token');
  fs.mkdirSync(dir, {recursive:true});
  const file = path.join(dir, 'connect-private.json');
  const tmp = file + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify({token:data.token,enabled:data.enabled===true}), {mode:0o600,flag:'wx'});
    fs.renameSync(tmp,file);
  } finally { try {fs.unlinkSync(tmp)} catch {} }
}
module.exports={loadConnectPreferences,saveConnectPreferences};
