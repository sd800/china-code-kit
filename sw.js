/// <reference lib="webworker" />

const worker = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));
// 由构建脚本从 assets/app/core/cache-mode.js 同步；不要单独修改。
const CACHE_MODE_ENABLED = false;
const CACHE_PREFIX = "id-tool-";
const POINTER_CACHE = `${CACHE_PREFIX}pointer`;
const BASE_URL = new URL("./", worker.location.href);
const POINTER_REQUEST = new Request(new URL(".__active_cache__", BASE_URL));
const MANIFEST_URL = new URL("./assets/asset-manifest.json", BASE_URL);
const NOT_FOUND_URL = new URL("./404.html", BASE_URL);

worker.addEventListener("install", (event) => {
  event.waitUntil(CACHE_MODE_ENABLED ? refreshCache().then(() => worker.skipWaiting()) : worker.skipWaiting());
});

worker.addEventListener("activate", (event) => {
  event.waitUntil(CACHE_MODE_ENABLED ? worker.clients.claim() : disableCacheModeWorker());
});

worker.addEventListener("fetch", (event) => {
  if (!CACHE_MODE_ENABLED) return;
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== worker.location.origin) return;
  event.respondWith(cacheFirst(event.request));
});

worker.addEventListener("message", (event) => {
  if (!CACHE_MODE_ENABLED) return;
  if (event.data?.type !== "REFRESH_CACHE") return;
  event.waitUntil(
    refreshCache()
      .then((result) => event.ports[0]?.postMessage({ ok: true, ...result }))
      .catch((error) => event.ports[0]?.postMessage({ ok: false, error: String(error) })),
  );
});

async function disableCacheModeWorker() {
  const keys = await caches.keys();
  await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX)).map((key) => caches.delete(key)));
  await worker.registration.unregister();
}

/** @param {Request} request */
async function cacheFirst(request) {
  const requestUrl = new URL(request.url);
  if (request.mode === "navigate" && isHomeAlias(requestUrl)) {
    const target = new URL(BASE_URL);
    target.search = requestUrl.search;
    target.hash = requestUrl.hash;
    return Response.redirect(target, 301);
  }

  const activeName = await readActiveCacheName();
  const active = activeName ? await caches.open(activeName) : null;
  const cached = active ? await active.match(request, { ignoreSearch: true }) : null;
  if (cached) return cached;
  const older = await caches.match(request, { ignoreSearch: true });
  if (older) return older;
  if (request.mode === "navigate" && requestUrl.pathname.endsWith("/")) {
    const indexRequest = new Request(new URL(`${requestUrl.pathname}index.html`, requestUrl.origin));
    const cachedIndex = (active ? await active.match(indexRequest, { ignoreSearch: true }) : null)
      ?? await caches.match(indexRequest, { ignoreSearch: true });
    if (cachedIndex) return cachedIndex;
  }

  try {
    return await fetch(request);
  } catch (error) {
    if (request.mode !== "navigate") throw error;
    const notFound = (active ? await active.match(NOT_FOUND_URL) : null) ?? await caches.match(NOT_FOUND_URL);
    if (!notFound) throw error;
    return new Response(await notFound.blob(), {
      status: 404,
      statusText: "Not Found",
      headers: notFound.headers,
    });
  }
}

/** @param {URL} url */
function isHomeAlias(url) {
  if (!url.pathname.startsWith(BASE_URL.pathname)) return false;
  const relativePath = url.pathname.slice(BASE_URL.pathname.length).replace(/\/+$/, "");
  return relativePath === "index" || relativePath === "index.html";
}

async function refreshCache() {
  const manifestResponse = await fetch(MANIFEST_URL, { cache: "reload" });
  if (!manifestResponse.ok) throw new Error(`更新清单请求失败：${manifestResponse.status}`);
  const manifest = /** @type {{ version?: string, assets?: string[] }} */ (await manifestResponse.json());
  if (!manifest?.version || !Array.isArray(manifest.assets)) throw new Error("更新清单格式无效");

  const cacheName = `${CACHE_PREFIX}${manifest.version}`;
  const previousName = await readActiveCacheName();
  if (cacheName === previousName) return { updated: false, version: manifest.version };

  const nextCache = await caches.open(cacheName);
  try {
    await cacheAssetsWithLimitedConcurrency(nextCache, manifest.assets);
    await writeActiveCacheName(cacheName);
    await retainFallbackCaches(cacheName, previousName);
    return { updated: true, version: manifest.version };
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}

/**
 * 常见移动设备使用 8 路并发；处理器和内存较宽裕的设备使用 12 路。
 * 省流量或极慢网络也按资源受限设备处理，避免大量小文件同时争抢连接。
 */
function cacheUpdateConcurrency() {
  const capabilities = /** @type {WorkerNavigator & { deviceMemory?: number, connection?: { saveData?: boolean, effectiveType?: string } }} */ (worker.navigator);
  const cores = Number(capabilities.hardwareConcurrency) || 4;
  const memory = Number(capabilities.deviceMemory) || 0;
  const connection = capabilities.connection;
  const constrained = cores <= 6
    || (memory > 0 && memory <= 4)
    || connection?.saveData === true
    || /^(?:slow-2g|2g)$/.test(connection?.effectiveType ?? "");
  return constrained ? 8 : 12;
}

/** @param {Cache} cache @param {string[]} assets */
async function cacheAssetsWithLimitedConcurrency(cache, assets) {
  if (assets.length === 0) return;
  const concurrency = Math.min(cacheUpdateConcurrency(), assets.length);
  const controller = new AbortController();
  let cursor = 0;
  /** @type {unknown} */
  let failure = null;
  const runners = Array.from({ length: concurrency }, async () => {
    while (failure === null) {
      const index = cursor;
      cursor += 1;
      if (index >= assets.length) return;
      const asset = assets[index];
      const url = new URL(asset, BASE_URL);
      try {
        const request = new Request(url, { cache: "reload", signal: controller.signal });
        const response = await fetch(request);
        if (!response.ok) throw new Error(`${asset} 更新失败：${response.status}`);
        await cache.put(url, response);
      } catch (error) {
        if (failure === null) {
          failure = error;
          controller.abort();
        }
        return;
      }
    }
  });
  await Promise.all(runners);
  if (failure !== null) throw failure;
}

async function readActiveCacheName() {
  const pointer = await caches.open(POINTER_CACHE);
  const response = await pointer.match(POINTER_REQUEST);
  return response ? response.text() : "";
}

/** @param {string} name */
async function writeActiveCacheName(name) {
  const pointer = await caches.open(POINTER_CACHE);
  await pointer.put(POINTER_REQUEST, new Response(name, { headers: { "content-type": "text/plain" } }));
}

/** @param {string} current @param {string} previous */
async function retainFallbackCaches(current, previous) {
  const keep = new Set([POINTER_CACHE, current, previous].filter(Boolean));
  const keys = await caches.keys();
  await Promise.all(
    keys.filter((key) => key.startsWith(CACHE_PREFIX) && !keep.has(key)).map((key) => caches.delete(key)),
  );
}
