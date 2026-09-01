/** 文件模式与首页共用自包含运行时；页面先显示，真实操作时才解析大包。 */
/** @type {Promise<typeof import("./read-engine.js")> | null} */
let pending = null;
export function initializeReadRegions() {}

export function loadReadEngine() {
  const state = /** @type {typeof globalThis & { IDToolReader?: typeof import("./read-engine.js") }} */ (globalThis);
  if (state.IDToolReader) return Promise.resolve(state.IDToolReader);
  pending ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("assets/app/file-bundle.js", document.baseURI).href;
    script.onload = () => {
      if (state.IDToolReader) resolve(state.IDToolReader);
      else { pending = null; reject(new Error("reader unavailable")); }
    };
    script.onerror = () => { pending = null; script.remove(); reject(new Error("local runtime unavailable")); };
    document.body.append(script);
  });
  return pending;
}
