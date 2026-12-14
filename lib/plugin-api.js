"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { mixerArgs } = require("./media-panel");
const permissions = ["hardware.read","panels.read","themes.read","themes.control","audio.read","audio.control"];
const digest = value => crypto.createHash("sha256").update(value).digest("hex");

function manifest(value) {
  if (!value || Object.keys(value).sort().join() !== "api,id,name,permissions,version" ||
      value.api !== 1 || typeof value.id !== "string" || !/^[a-z][a-z0-9-]{1,47}$/.test(value.id) ||
      typeof value.name !== "string" || !/^[\p{L}\p{N} ._-]{1,64}$/u.test(value.name) || !value.name.trim() ||
      typeof value.version !== "string" || !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(value.version) ||
      !Array.isArray(value.permissions) || !value.permissions.length ||
      new Set(value.permissions).size !== value.permissions.length ||
      !value.permissions.every(p => permissions.includes(p))) throw Error("Invalid plugin manifest");
  return value;
}

function createPluginApi({ directory, panels, themes, activate, audio, version }) {
  const file = path.join(directory, "plugin-access-v1.json");
  let grants = [];
  if (fs.existsSync(file)) {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!Array.isArray(saved) || saved.length > 64) throw Error("Invalid plugin registry");
    grants = saved.map(({ hash, ...data }) => {
      if (typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash)) throw Error("Invalid plugin key");
      return { ...manifest(data), hash };
    });
  }
  function save(next) {
    fs.mkdirSync(directory, { recursive:true });
    const temp = file + "." + crypto.randomUUID();
    try {
      fs.writeFileSync(temp, JSON.stringify(next), {flag:"wx",mode:0o600});
      fs.renameSync(temp,file);
      grants = next;
    } finally { fs.rmSync(temp,{force:true}); }
  }
  function issue(data) {
    manifest(data);
    if (grants.length >= 64 || grants.some(g => g.id === data.id)) throw Error("Duplicate plugin or limit reached");
    const token = crypto.randomBytes(32).toString("hex");
    save([...grants,{...data,permissions:[...data.permissions],hash:digest(token)}]);
    return token;
  }
  function revoke(id) { save(grants.filter(g => g.id !== id)); }
  function list() { return grants.map(({hash,...data}) => ({...data,permissions:[...data.permissions]})); }

  let audioBusy = false;
  const routes = {
    "GET /v1/plugin": [null, (_,g) => ({api:1,version,id:g.id,permissions:g.permissions})],
    "GET /v1/plugin/hardware": ["hardware.read", (_,g,read) => read().then(data => ({
      state:data.state, sampleAt:data.sampleAt, cpu:data.cpu, gpu:data.gpu, ram:data.ram, vram:data.vram
    }))],
    "GET /v1/plugin/panels": ["panels.read", () => panels()],
    "GET /v1/plugin/themes": ["themes.read", () => themes()],
    "POST /v1/plugin/themes": ["themes.control", body => {
      if (!body || Object.keys(body).join() !== "name" || typeof body.name !== "string" ||
          !themes().available.includes(body.name)) return null;
      activate(body.name);
      return {active:body.name};
    }],
    "GET /v1/plugin/audio": ["audio.read", () => audio()],
    "POST /v1/plugin/audio": ["audio.control", async body => {
      if (!body || Object.keys(body).sort().join() !== "action,id,value") return null;
      try { mixerArgs(body); } catch { return null; }
      await audio(body);
      return {ok:true};
    }]
  };
  async function handle(req,send,read) {
    const auth = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || "");
    const key = auth && digest(auth[1]);
    const grant = key && grants.find(g => crypto.timingSafeEqual(Buffer.from(key),Buffer.from(g.hash)));
    if (!grant || req.headers.origin !== undefined) return send(401,{error:"Unauthorized"});
    const route = routes[req.method+" "+req.url];
    if (!route) return send(404,{error:"Not found"});
    const [scope,run] = route;
    if (scope && !grant.permissions.includes(scope)) return send(403,{error:"Permission denied"});
    let body;
    if (req.method === "POST") {
      if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")) return send(415,{error:"JSON required"});
      try {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 4096) return send(413,{error:"Request too large"});
          chunks.push(chunk);
        }
        body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch { return send(400,{error:"Invalid JSON"}); }
      if (!grants.includes(grant) || req.destroyed && !req.complete) return send(401,{error:"Revoked"});
    }
    const mixer = scope?.startsWith("audio.");
    if (mixer && audioBusy) return send(429,{error:"Mixer busy"});
    if (mixer) audioBusy = true;
    try {
      const result = await run(body,grant,read);
      if (!grants.includes(grant)) return send(401,{error:"Revoked"});
      return result == null ? send(400,{error:"Invalid command"}) : send(200,result);
    } catch { return send(503,{error:"Service unavailable"}); }
    finally { if (mixer) audioBusy = false; }
  }
  return { issue, revoke, list, handle };
}
module.exports = { createPluginApi, manifest, permissions };
