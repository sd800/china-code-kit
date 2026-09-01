import "./site-shell.js";
import { createInterpretationCard } from "./result-renderer.js";
import { loadReadEngine, initializeReadRegions } from "./read-loader.js";
import { compactNumber, normalizeNumber } from "./core/shared.js";
import { receiveReadResult } from "./read-handoff.js";

const form = /** @type {HTMLFormElement} */ (document.querySelector("#parse-form"));
const input = /** @type {HTMLInputElement} */ (document.querySelector("#parse-number"));
const submit = /** @type {HTMLButtonElement} */ (document.querySelector("#parse-submit"));
const clear = /** @type {HTMLButtonElement} */ (document.querySelector("#parse-clear"));
const output = /** @type {HTMLElement} */ (document.querySelector("#parse-output"));
const status = /** @type {HTMLElement} */ (document.querySelector("#parse-status"));
const typeId = document.documentElement.dataset.readerType ?? "";
const isTelegraph = typeId === "chinese-telegraph-code";
const robots = document.querySelector('meta[name="robots"]');
const defaultRobots = robots?.getAttribute("content") ?? "index, follow";
const emptyContent = [...output.childNodes].map((node) => node.cloneNode(true));
output.setAttribute("data-nosnippet", "");
let request = 0;

if (globalThis.location.protocol === "file:") {
  for (const link of document.querySelectorAll("a[data-local-link]")) {
    const href = link.getAttribute("href");
    if (href?.endsWith("/")) link.setAttribute("href", href + "index.html");
  }
}
initializeReadRegions();
const warm = () => { void loadReadEngine().catch(() => {}); };
input.addEventListener("focus", warm, { once: true });
input.addEventListener("pointerdown", warm, { once: true, passive: true });
input.addEventListener("input", () => {
  // 只操作用户当前提交的快照；输入变化、清空、离页后旧请求不得覆盖界面。
  request += 1;
  setBusy(false);
  input.removeAttribute("aria-invalid");
  if (output.dataset.hasResult) status.textContent = "输入已修改，请重新解析。";
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const raw = input.value;
  if (!(isTelegraph ? normalizeNumber(raw) : compactNumber(normalizeNumber(raw)))) { reset(); input.focus(); return; }
  const current = ++request;
  robots?.setAttribute("content", "noindex, nosnippet");
  setBusy(true);
  clear.hidden = false;
  status.textContent = "正在本地解析…";
  try {
    const engine = await loadReadEngine();
    if (current !== request) return;
    const parsed = await engine.parseNumber(raw, typeId);
    if (current !== request) return;
    const renderTelegraph = isTelegraph && parsed.length
      ? (await import("./telegraph-result.js")).createTelegraphResult : null;
    if (current !== request) return;
    output.replaceChildren();
    output.dataset.hasResult = "true";
    if (!parsed.length) {
      const heading = document.createElement("h3");
      heading.textContent = "未能解析该号码";
      const reason = document.createElement("p");
      reason.textContent = "输入内容不符合本页号码类型的格式，或未匹配到本地代码目录。请检查号码，也可返回主页使用自动识别。";
      const home = document.createElement("a");
      home.href = new URL(globalThis.location.protocol === "file:" ? "index.html" : "./", document.baseURI).href;
      home.textContent = "前往主页自动识别 →";
      output.append(heading, reason, home);
      input.setAttribute("aria-invalid", "true");
      status.textContent = "未找到本类型的解析结果。";
    } else {
      for (const interpretation of parsed) {
        output.append(renderTelegraph ? renderTelegraph(interpretation, raw) : createInterpretationCard(interpretation));
      }
      input.setAttribute("aria-invalid", String(parsed.every((item) => item.tone === "invalid")));
      status.textContent = parsed.every((item) => item.tone === "invalid")
        ? "解析完成，号码存在未通过的检查项。" : "解析完成。";
    }
    if (globalThis.matchMedia?.("(max-width: 720px)").matches) {
      input.blur();
      output.closest(".parse-result")?.scrollIntoView({ block: "start", behavior: "auto" });
    }
  } catch {
    if (current !== request) return;
    status.textContent = "本地程序或数据未能载入，请重试。输入内容未上传。";
  } finally {
    if (current === request) setBusy(false);
  }
});
clear.addEventListener("click", () => { input.value = ""; reset(); input.focus(); });

/** @param {boolean} busy */
function setBusy(busy) {
  submit.disabled = busy;
  submit.textContent = busy ? "解析中…" : isTelegraph ? "解析" : "解析号码";
  output.setAttribute("aria-busy", String(busy));
}

function reset() {
  request += 1;
  robots?.setAttribute("content", defaultRobots);
  setBusy(false);
  input.removeAttribute("aria-invalid");
  clear.hidden = true;
  status.textContent = "";
  delete output.dataset.hasResult;
  output.replaceChildren(...emptyContent.map((node) => node.cloneNode(true)));
}

// 不读取查询字符串，也不写入存储；防止浏览器的表单恢复/BFCache 保留敏感内容。
input.value = "";
globalThis.addEventListener("pagehide", () => { input.value = ""; reset(); });
globalThis.addEventListener("pageshow", (event) => {
  if (event.persisted) { input.value = ""; reset(); }
});
receiveReadResult(typeId, (raw) => {
  // 用户已开始操作时不覆盖其输入；消息本身无论是否采用都只消费一次。
  if (input.value || request !== 0) return;
  input.value = raw;
  form.requestSubmit();
});
