"use strict";

const {createHash, randomBytes} = require("node:crypto");
const {isIPv4} = require("node:net");
const SCHEME = "bockis-audio";
const PAGE = 30;

class ServerError extends Error {}
function baseAddress(value) {
  if (typeof value !== "string" || value.length > 2048) throw new ServerError("address");
  let url;
  try { url = new URL(value); } catch { throw new ServerError("address"); }
  if (url.username || url.password || url.search || url.hash) throw new ServerError("address");
  const host = url.hostname;
  const local = host === "localhost" || host === "[::1]" || isIPv4(host) &&
    /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)/.test(host);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) throw new ServerError("address");
  return url.origin + url.pathname.replace(/\/+$/, "");
}

function form(session, params = {}) {
  const values = new URLSearchParams({v:"1.16.1", c:"Bockis", f:"json", ...params});
  if (session.user) {
    // Subsonic challenge-response. Generate a fresh salt for every request.
    const salt = randomBytes(16).toString("hex");
    values.set("u", session.user);
    values.set("s", salt);
    values.set("t", createHash("md5").update(session.secret + salt, "utf8").digest("hex"));
  } else values.set("apiKey", session.secret);
  return values;
}

async function json(response) {
  const parts = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw new ServerError("invalid");
    parts.push(chunk);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(parts).toString("utf8"))?.["subsonic-response"]; }
  catch { throw new ServerError("invalid"); }
  if (data?.status !== "ok") {
    throw new ServerError([40,41,42,43,44].includes(Number(data?.error?.code)) ? "auth" : "invalid");
  }
  return data;
}

function createNavidrome(fetchImpl = fetch) {
  const sessions = new Map();
  const streams = new Map();

  function stop(session) {
    if (!session.stream) return;
    streams.delete(session.stream.url);
    session.stream.controller.abort();
    session.stream = null;
  }

  function disconnect(owner) {
    const session = sessions.get(owner);
    if (!session) return;
    sessions.delete(owner);
    stop(session);
    session.controller.abort();
    session.secret = "";
    session.songs.clear();
  }

  async function send(session, method, params, stream, request) {
    const timeout = new AbortController();
    const timer = setTimeout(()=>timeout.abort(), 15000);
    const headers = {"User-Agent":"Bockis/1.0", "Accept-Encoding":"identity"};
    const range = request?.headers.get("range");
    if (range && /^bytes=\d+-\d*$/.test(range)) headers.Range = range;
    try {
      const signals = [timeout.signal,session.controller.signal,stream?.controller.signal,request?.signal].filter(Boolean);
      const response = await fetchImpl(session.base + "/rest/" + method + ".view", {
        method:"POST", headers, body:form(session,params), redirect:"error",
        credentials:"omit", cache:"no-store", signal:AbortSignal.any(signals)
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new ServerError([401,403].includes(response.status) ? "auth" : "network");
      }
      return stream ? response : await json(response);
    } finally { clearTimeout(timer); }
  }

  async function command(owner, input) {
    try {
      if (!input || typeof input.instance !== "string" || !input.instance || input.instance.length > 100)
        throw new ServerError("invalid");
      if (input.action === "connect") {
        const base = baseAddress(input.address);
        const user = typeof input.user === "string" ? input.user.trim() : "";
        if (typeof input.secret !== "string" || input.secret.length > 1024 || !input.secret ||
            user.length > 200 || (!user && !input.secret.startsWith("nds_"))) throw new ServerError("auth");
        if (base.startsWith("http:") && (input.allowHttp !== true || !user || input.secret.startsWith("nds_"))) throw new ServerError("address");
        disconnect(owner);
        const session = {base,user,secret:input.secret,instance:input.instance,controller:new AbortController(),
          songs:new Set(), ready:false};
        sessions.set(owner,session);
        try {
          await send(session,"ping");
          if (sessions.get(owner) !== session) throw new ServerError("offline");
          session.ready = true;
          return {ok:true,base};
        } catch (error) {
          if (sessions.get(owner) === session) disconnect(owner);
          throw error;
        }
      }
      const session = sessions.get(owner);
      if (!session || session.instance !== input.instance) throw new ServerError("offline");
      if (input.action === "disconnect") { disconnect(owner); return {ok:true}; }
      if (!session.ready) throw new ServerError("offline");
      if (input.action === "search") {
        const {query,offset} = input;
        if (typeof query !== "string" || query.length > 200 || !Number.isSafeInteger(offset) ||
            offset < 0 || offset > 10000000) throw new ServerError("invalid");
        const response = await send(session,"search3", {query,artistCount:0,albumCount:0,songOffset:offset,songCount:PAGE+1});
        if (session.controller.signal.aborted) throw new ServerError("offline");
        const list = response.searchResult3?.song || [];
        if (!Array.isArray(list)) throw new ServerError("invalid");
        const songs = list.slice(0,PAGE).filter(item=>typeof item?.id === "string" && item.id && item.id.length <= 512)
          .map(({id,title,artist,album,duration}) => ({
            id, title:String(title||"").slice(0,300), artist:String(artist||"").slice(0,300),
            album:String(album||"").slice(0,300), duration:Math.max(0,Math.floor(Number(duration)||0))
          }));
        session.songs = new Set(songs.map(track=>track.id));
        return {ok:true,songs,more:list.length>PAGE,pageSize:PAGE};
      }
      if (input.action === "play" && session.songs.has(input.id)) {
        stop(session);
        const url = SCHEME + "://stream/" + randomBytes(24).toString("hex");
        session.stream = {url,id:input.id,controller:new AbortController()};
        streams.set(url,session);
        return {ok:true,url};
      }
      throw new ServerError("invalid");
    } catch (error) {
      // Neither server messages nor network errors with URLs leave the main process.
      return {ok:false,error:error instanceof ServerError ? error.message : "network"};
    }
  }

  async function stream(request) {
    const session = streams.get(request.url);
    if (!session || request.method !== "GET") return new Response(null,{status:404});
    const current = session.stream;
    try {
      const response = await send(session,"stream",{id:current.id},current,request);
      const type = response.headers.get("content-type") || "";
      if (session.stream !== current || !/^(?:audio\/|application\/(?:octet-stream|ogg))/i.test(type)) {
        await response.body?.cancel();
        return new Response(null,{status:502});
      }
      const headers = new Headers({"Cache-Control":"no-store", "Content-Type":type});
      for (const key of ["accept-ranges","content-length","content-range"]) {
        if (response.headers.has(key)) headers.set(key,response.headers.get(key));
      }
      return new Response(response.body,{status:response.status,headers});
    } catch { return new Response(null,{status:502}); }
  }
  return {command,stream,disconnect};
}

function register({protocol, ipcMain, requireTrustedWindow}) {
  const nav = createNavidrome();
  const bound = new WeakSet();
  protocol.handle(SCHEME, nav.stream);
  ipcMain.handle("navidrome", (event,input) => {
    const owner = requireTrustedWindow(event).webContents;
    if (!bound.has(owner)) {
      bound.add(owner);
      owner.once("destroyed",()=>nav.disconnect(owner));
      owner.on("did-start-navigation",event=>{
        if (event.isMainFrame && !event.isSameDocument) nav.disconnect(owner);
      });
    }
    return nav.command(owner,input);
  });
}
module.exports = {SCHEME,register,createNavidrome,baseAddress};
