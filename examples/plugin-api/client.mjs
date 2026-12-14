// Local Node.js client. No dependencies or secret files.
export function connect(token, port = 8765) {
  if (!/^[a-f0-9]{64}$/.test(token || "")) throw Error("Missing or invalid BOCKIS plugin key");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid port");
  const base = "http://127.0.0.1:" + port + "/v1/plugin";
  const request = async (route, body) => {
    const response = await fetch(base + route, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      redirect: "error", signal: AbortSignal.timeout(12000),
      body: body && JSON.stringify(body)
    });
    if (!response.ok) throw Error("BOCKIS " + route + " HTTP " + response.status);
    return response.json();
  };
  return Object.freeze({
    info: () => request(""),
    hardware: () => request("/hardware"),
    panels: () => request("/panels"),
    themes: () => request("/themes"),
    activate: name => request("/themes", { name }),
    audio: () => request("/audio"),
    volume: (id, value) => request("/audio", { id, action:"volume", value }),
    mute: (id, value) => request("/audio", { id, action:"mute", value })
  });
}
