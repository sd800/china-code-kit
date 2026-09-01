import { NUMBER_TYPE_BY_ROUTE, NUMBER_CATEGORIES, NUMBER_TYPE_COUNT, numberEntryPath } from "./core/catalog.js";
import "./site-shell.js";
import { createReadLink, adaptReadLinks } from "./read-links.js";

/** @type {Promise<void> | null} */
let fullRuntimePromise = null;
const result = /** @type {HTMLElement | null} */ (document.querySelector("#result"));
const form = /** @type {HTMLFormElement | null} */ (document.querySelector("#reader-form"));
const input = /** @type {HTMLInputElement | null} */ (document.querySelector("#document-number"));
const submitButton = /** @type {HTMLButtonElement | null} */ (document.querySelector("#submit-button"));

if (document.documentElement.dataset.generatorType) {
  void loadFullRuntime();
} else {
  renderFileCatalog();
  form?.addEventListener("submit", handleFirstSubmit);
  result?.addEventListener("toggle", handleFileCategoryToggle, true);
}

function loadFullRuntime() {
  if (fullRuntimePromise) return fullRuntimePromise;
  fullRuntimePromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "./assets/app/file-bundle.js";
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("local runtime unavailable")), { once: true });
    document.body.append(script);
  });
  fullRuntimePromise.catch(() => {
    document.documentElement.classList.remove("generator-route-pending");
    const status = document.querySelector("#cache-status");
    if (status) status.textContent = "程序加载失败，请确认文件完整";
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "识别并解读";
    }
  });
  return fullRuntimePromise;
}

function renderFileCatalog() {
  if (!result) return;
  adaptReadLinks(result);
  for (const link of result.querySelectorAll(".support-overview [data-generator-route]")) {
    if (!(link instanceof HTMLAnchorElement)) continue;
    const typeId = NUMBER_TYPE_BY_ROUTE.get(link.dataset.generatorRoute ?? "");
    if (typeId) link.dataset.generatorType = typeId;
    const route = link.getAttribute("href");
    if (route?.endsWith("/")) link.href = route + "index.html";
  }
  const count = result.querySelector("[data-support-count]");
  if (count) count.textContent = `共 ${NUMBER_CATEGORIES.length} 大类，${NUMBER_TYPE_COUNT} 类`;
  for (const category of NUMBER_CATEGORIES) {
    const disclosure = result.querySelector(`[data-support-category="${category.id}"]`);
    const list = disclosure?.querySelector("ul");
    if (!(disclosure instanceof HTMLDetailsElement) || !list) continue;
    const fragment = document.createDocumentFragment();
    for (const item of category.items) {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.className = "support-type-button";
      link.href = `.${numberEntryPath(item.id)}index.html`;
      link.dataset.generatorType = item.id;
      const label = document.createElement("span");
      label.textContent = item.name;
      const action = document.createElement("span");
      action.className = "support-type-arrow";
      action.setAttribute("aria-hidden", "true");
      action.textContent = "生成";
      link.append(label, action);
      row.append(link, createReadLink(item.route, item.name));
      fragment.append(row);
    }
    list.replaceChildren(fragment);
    disclosure.dataset.supportPopulated = "true";
  }
}

/** @param {SubmitEvent} event */
function handleFirstSubmit(event) {
  event.preventDefault();
  if (!input?.value.trim()) {
    input?.focus();
    return;
  }
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "正在准备本地功能…";
  }
  void loadFullRuntime()
    .then(() => {
      detachFileShell();
      form?.requestSubmit();
    })
    .catch(() => {});
}

/** @param {Event} event */
function handleFileCategoryToggle(event) {
  const disclosure = event.target;
  if (!(disclosure instanceof HTMLDetailsElement)
    || !disclosure.classList.contains("support-category")
    || !disclosure.open
    || !globalThis.matchMedia?.("(max-width: 720px)").matches) return;
  const group = disclosure.parentElement;
  if (!group?.classList.contains("support-categories")) return;
  for (const sibling of group.querySelectorAll(".support-category[open]")) {
    if (sibling !== disclosure && sibling instanceof HTMLDetailsElement) sibling.open = false;
  }
  globalThis.requestAnimationFrame(() => disclosure.querySelector("summary")?.scrollIntoView({ block: "nearest" }));
}

function detachFileShell() {
  form?.removeEventListener("submit", handleFirstSubmit);
  result?.removeEventListener("toggle", handleFileCategoryToggle, true);
}
