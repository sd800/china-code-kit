import { GENERATOR_ROUTE_BY_TYPE } from "./core/catalog.js";
/** @typedef {{ typeId: string, generatorFieldIsVisible: typeof import("./core/generator-forms.js").generatorFieldIsVisible, generatorIsRandomized: typeof import("./core/generators.js").generatorIsRandomized, generateNumbers: typeof import("./core/generators.js").generateNumbers, getGeneratorDefinition: typeof import("./core/generators.js").getGeneratorDefinition }} GeneratorRuntime */
const state = /** @type {typeof globalThis & { IDToolGeneratorRuntimes?: Record<string, GeneratorRuntime> }} */ (globalThis);
/** @type {Map<string, Promise<GeneratorRuntime>>} */
const pending = new Map();
/** @param {string} typeId */
export function loadTypeGeneratorRuntime(typeId) {
  const existing = state.IDToolGeneratorRuntimes?.[typeId];
  if (existing) return Promise.resolve(existing);
  const route = GENERATOR_ROUTE_BY_TYPE.get(typeId);
  if (!route) return Promise.reject(new Error("未知生成类型"));
  if (!pending.has(typeId)) {
    const promise = new Promise((resolve, reject) => {
      const id = "generator-runtime-" + route;
      let script = /** @type {HTMLScriptElement | null} */ (document.getElementById(id));
      if (script?.dataset.failed) { script.remove(); script = null; }
      const attach = !script;
      script ??= document.createElement("script");
      script.id = id;
      script.async = true;
      script.src = new URL("./assets/app/generators/" + route + ".js", document.baseURI).href;
      script.addEventListener("load", () => {
        const runtime = state.IDToolGeneratorRuntimes?.[typeId];
        if (runtime) resolve(runtime);
        else reject(new Error("生成模块未注册"));
      }, { once: true });
      script.addEventListener("error", () => { if (script) script.dataset.failed = "true"; reject(new Error("生成模块未能载入")); }, { once: true });
      if (attach) document.head.append(script);
    });
    pending.set(typeId, /** @type {Promise<GeneratorRuntime>} */ (promise.catch(error => { pending.delete(typeId); throw error; })));
  }
  return /** @type {Promise<GeneratorRuntime>} */ (pending.get(typeId));
}
