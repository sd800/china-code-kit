import { CACHE_MODE_CACHE_PREFIX, CACHE_MODE_ENABLED } from "./core/cache-mode.js";

const updateButton = /** @type {HTMLAnchorElement | null} */ (document.querySelector("#update-site"));
const cacheStatus = document.querySelector("#cache-status");
const siteRoot = new URL("./", document.baseURI);
async function prepareOfflineMode() {
  if (globalThis.location.protocol === "file:") {
    setCacheStatus("本地文件模式");
    return;
  }
  if (!("serviceWorker" in navigator)) {
    setCacheStatus("当前浏览器不支持离线缓存");
    return;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (!existing) {
      await navigator.serviceWorker.register(new URL("sw.js", siteRoot).href, { scope: siteRoot.href, updateViaCache: "all" });
    }
    await navigator.serviceWorker.ready;
    setCacheStatus(navigator.onLine ? "已可离线使用" : "当前为离线模式");
  } catch {
    setCacheStatus("离线缓存暂未就绪");
  }
}

function enableCacheMode() {
  const manifest = document.createElement("link");
  manifest.rel = "manifest";
  manifest.href = "./assets/manifest.webmanifest";
  document.head.append(manifest);
  if (updateButton) updateButton.title = "返回主页；双击更新离线缓存";
  globalThis.addEventListener("offline", () => setCacheStatus("当前为离线模式"));
  globalThis.addEventListener("online", () => setCacheStatus("已联网；双击站名可更新缓存"));
  void prepareOfflineMode();
}

async function disableCacheMode() {
  setCacheStatus("");
  if (globalThis.location.protocol === "file:") return;
  try {
    const registration = "serviceWorker" in navigator
      ? await navigator.serviceWorker.getRegistration()
      : undefined;
    await registration?.unregister();
    if ("caches" in globalThis) {
      const names = await globalThis.caches.keys();
      await Promise.all(names
        .filter((name) => name.startsWith(CACHE_MODE_CACHE_PREFIX))
        .map((name) => globalThis.caches.delete(name)));
    }
  } catch {
    // cache-mode 已冻结；浏览器拒绝清理旧状态时也不重新启用相关功能。
  }
}

async function updateOfflineCache() {
  if (globalThis.location.protocol === "file:") {
    setCacheStatus("本地文件已是离线版本");
    return;
  }
  if (!updateButton || !("serviceWorker" in navigator)) {
    setCacheStatus("当前浏览器不支持离线缓存");
    return;
  }
  updateButton.setAttribute("aria-busy", "true");
  setCacheStatus("正在联网检查更新…");
  try {
    let registration = await navigator.serviceWorker.getRegistration();
    if (!registration) {
      registration = await navigator.serviceWorker.register(new URL("sw.js", siteRoot).href, { scope: siteRoot.href, updateViaCache: "all" });
    }
    const ready = await navigator.serviceWorker.ready;
    const worker = ready.active;
    if (!worker) throw new Error("service worker unavailable");
    const response = await sendWorkerMessage(worker, { type: "REFRESH_CACHE" });
    if (!response.ok) throw new Error(response.error || "cache update failed");
    await registration.update();
    setCacheStatus(response.updated ? "缓存已更新，下次打开生效" : "已是最新离线版本");
  } catch {
    setCacheStatus("更新失败，继续使用原缓存");
  } finally {
    updateButton.removeAttribute("aria-busy");
  }
}

/**
 * @param {ServiceWorker} worker
 * @param {{ type: string }} message
 * @returns {Promise<{ ok: boolean, updated?: boolean, error?: string }>}
 */
function sendWorkerMessage(worker, message) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timeout = globalThis.setTimeout(() => reject(new Error("timeout")), 20000);
    channel.port1.onmessage = (event) => {
      globalThis.clearTimeout(timeout);
      resolve(event.data);
    };
    worker.postMessage(message, [channel.port2]);
  });
}

/** @param {string} message */
function setCacheStatus(message) {
  if (cacheStatus) cacheStatus.textContent = message;
}

// file:// 的轻量启动层与完整运行时共用同一个品牌入口，不重复绑定。
if (updateButton && !updateButton.dataset.navigationReady) {
  updateButton.dataset.navigationReady = "true";
  updateButton.href = new URL(globalThis.location.protocol === "file:" ? "index.html" : "./", document.baseURI).href;
  let clickTimer = 0;
  const goHome = () => {
    const event = new Event("site-home", { cancelable: true });
    if (updateButton.dispatchEvent(event)) globalThis.location.assign(updateButton.href);
  };
  updateButton.addEventListener("pointerdown", () => updateButton.classList.add("brand-pressed"));
  updateButton.addEventListener("animationend", () => updateButton.classList.remove("brand-pressed"));
  updateButton.addEventListener("click", (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    updateButton.classList.add("brand-pressed");
    globalThis.clearTimeout(clickTimer);
    if (CACHE_MODE_ENABLED && event.detail > 0) {
      if (event.detail === 1) clickTimer = globalThis.setTimeout(goHome, 500);
    } else goHome();
  });
  updateButton.addEventListener("dblclick", (event) => {
    if (!CACHE_MODE_ENABLED) return;
    event.preventDefault();
    globalThis.clearTimeout(clickTimer);
    if (!updateButton.hasAttribute("aria-busy")) void updateOfflineCache();
  });
  globalThis.addEventListener("pagehide", () => globalThis.clearTimeout(clickTimer));
  if (CACHE_MODE_ENABLED) enableCacheMode();
  else void disableCacheMode();
}
