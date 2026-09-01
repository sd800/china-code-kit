// file:// 使用经典脚本逐片加载；不使用 fetch、eval、持久化存储或外部服务。
const state = /** @type {typeof globalThis & { IDToolLocalData?: Map<string, Record<string, any>> }} */ (globalThis);
/** @type {Map<string, Promise<Record<string, any>>>} */
const requests = new Map();
/** @param {string} path @returns {Promise<Record<string, any>>} */
export function loadLocalData(path) {
  if (!/^[a-zA-Z0-9/_-]+\.js$/.test(path)) return Promise.reject(new Error("非法数据路径"));
  const existing = state.IDToolLocalData?.get(path);
  if (existing) return Promise.resolve(existing);
  if (!requests.has(path)) {
    const request = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.async = true;
      script.src = new URL("./assets/file-data/" + path, document.baseURI).href;
      script.onload = () => {
        const data = state.IDToolLocalData?.get(path);
        script.remove();
        if (data) resolve(data);
        else reject(new Error("本地数据未注册：" + path));
      };
      script.onerror = () => { script.remove(); reject(new Error("本地数据载入失败：" + path)); };
      document.head.append(script);
    });
    requests.set(path, request.catch(error => { requests.delete(path); throw error; }));
  }
  return /** @type {Promise<Record<string, any>>} */ (requests.get(path));
}
