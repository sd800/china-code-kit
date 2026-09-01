// 一次性窗口消息；不使用 URL、window.name、Cookie 或浏览器存储。
const READY = "id-tool:read-ready";
const INPUT = "id-tool:read-input";
const TIMEOUT = 30000;

/** @param {string} href @param {string} typeId @param {string} raw @param {() => void} onFailure */
export function openReadResult(href, typeId, raw, onFailure) {
  const url = new URL(href, document.baseURI);
  const target = globalThis.open(url.href, "_blank");
  if (!target) { onFailure(); return; }
  const origin = globalThis.location.protocol === "file:" ? "null" : globalThis.location.origin;
  const cleanup = () => {
    raw = "";
    globalThis.clearTimeout(timer);
    globalThis.removeEventListener("message", receive);
    globalThis.removeEventListener("pagehide", cleanup);
  };
  /** @param {MessageEvent} event */
  const receive = (event) => {
    if (event.source !== target || event.origin !== origin) return;
    const data = event.data;
    if (data?.kind !== READY || data.typeId !== typeId || data.href !== url.href) return;
    try { target.postMessage({ kind: INPUT, typeId, raw }, origin === "null" ? "*" : origin); }
    catch { onFailure(); }
    cleanup();
  };
  const timer = globalThis.setTimeout(() => { cleanup(); onFailure(); }, TIMEOUT);
  globalThis.addEventListener("message", receive);
  globalThis.addEventListener("pagehide", cleanup);
}

/** @param {string} typeId @param {(raw: string) => void} onReceive */
export function receiveReadResult(typeId, onReceive) {
  const source = globalThis.opener;
  if (!source) return;
  const origin = globalThis.location.protocol === "file:" ? "null" : globalThis.location.origin;
  const cleanup = () => {
    globalThis.clearTimeout(timer);
    globalThis.removeEventListener("message", receive);
    globalThis.removeEventListener("pagehide", cleanup);
    globalThis.opener = null;
  };
  /** @param {MessageEvent} event */
  const receive = (event) => {
    if (event.source !== source || event.origin !== origin) return;
    const data = event.data;
    if (data?.kind !== INPUT || data.typeId !== typeId || typeof data.raw !== "string" || data.raw.length > 4096) return;
    cleanup();
    onReceive(data.raw);
  };
  const timer = globalThis.setTimeout(cleanup, TIMEOUT);
  globalThis.addEventListener("message", receive);
  globalThis.addEventListener("pagehide", cleanup);
  try { source.postMessage({ kind: READY, typeId, href: globalThis.location.href }, origin === "null" ? "*" : origin); }
  catch { cleanup(); }
}
