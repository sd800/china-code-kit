// 首次走正常模块加载；只有失败后显式重试才换地址，避开浏览器的失败模块记录。
const attempts = new Map();
/**
 * @template T
 * @param {string} assetPath 固定项目资源路径，不接受号码内容。
 * @param {() => Promise<T>} initial
 * @returns {Promise<T>}
 */
export function retryModuleImport(assetPath, initial) {
  const attempt = attempts.get(assetPath) ?? 0;
  let request;
  if (attempt && typeof document !== "undefined" && document.baseURI && globalThis.location?.protocol !== "file:") {
    const url = new URL("./assets/" + assetPath, document.baseURI);
    url.searchParams.set("id-tool-retry", String(attempt));
    request = import(url.href);
  } else request = initial();
  return request.catch(error => { attempts.set(assetPath, attempt + 1); throw error; });
}
