import { createGeneratorControl, createGeneratorControlPlaceholder, renderGeneratorOutputPlaceholders } from "./generator-controls.js";
import { loadTypeGeneratorRuntime } from "./generator-runtime-loader.js";
/** @typedef {import("./generator-controls.js").GeneratorControl} GeneratorControl */
import {
  beginRegionInitialization,
  getCodebooks,
  getCountry,
  getCountryAlpha2,
  getCountryAlpha2Options,
  getCountryAlpha3Options,
  getCountryOptions,
  getCourt,
  getCourtOptions,
  getCourtRouteOptions,
  getEducationInstitution,
  getEducationInstitutionOptions,
  getFilmCountryOptions,
  getFilmCodebooks,
  getFilmVersionOptions,
  getGraduateDiscipline,
  getGraduateDisciplineOptions,
  getIndustryOptions,
  getMobileHlr,
  getMobileHlrCityOptions,
  getMobileHlrOptions,
  getMobileHlrProvinceOptions,
  getMobileNetwork,
  getMobileNetworkOptions,
  getRegions,
  getTelephoneArea,
  getUndergraduateMajor,
  getUndergraduateMajorOptions,
  getVocationalMajor,
  getVocationalMajorOptions,
  getVehiclePlateProfile,
  warmDataService,
} from "./lazy-data-service.js";
import {
  GENERATOR_ROUTE_BY_TYPE,
  GENERATOR_TYPE_BY_ROUTE,
  NUMBER_ROUTE_BY_TYPE,
  NUMBER_TYPE_BY_ROUTE,
  numberEntryPath,
  NUMBER_CATEGORIES,
  NUMBER_TYPE_COUNT,
  NUMBER_TYPE_NAMES,
} from "./core/catalog.js";
import "./site-shell.js";
import { createInterpretationCard, createStatusBadge } from "./result-renderer.js";
import { createReadLink, adaptReadLinks, readHref } from "./read-links.js";
import { openReadResult } from "./read-handoff.js";
import { normalizeNumber } from "./core/shared.js";
import { PROVINCE_CODES } from "./core/provinces.js";
import { generatorMetadata } from "./core/generator-seo.js";

/** @typedef {import("./core/types.js").Interpretation} Interpretation */
/** @typedef {import("./core/types.js").EducationInstitutionResult} EducationInstitutionResult */

const form = /** @type {HTMLFormElement | null} */ (document.querySelector("#reader-form"));
const input = /** @type {HTMLInputElement | null} */ (document.querySelector("#document-number"));
const result = /** @type {HTMLElement | null} */ (document.querySelector("#result"));
const submitButton = /** @type {HTMLButtonElement | null} */ (document.querySelector("#submit-button"));
const clearButton = /** @type {HTMLButtonElement | null} */ (document.querySelector("#clear-button"));
const hero = /** @type {HTMLElement | null} */ (document.querySelector(".hero"));
const robots = document.querySelector('meta[name="robots"]');
const defaultRobots = robots?.getAttribute("content") ?? "index, follow";
const isStandaloneGenerator = document.documentElement.hasAttribute("data-generator-page");
let readerRequest = 0;
let generatorRenderRequest = 0;
/** @type {(() => void) | null} */
let generatorScrollHandler = null;

/** @type {Promise<typeof import("./core/interpreter.js")> | null} */
let interpreterPromise = null;
/** @type {Promise<{
 * generatorFieldIsVisible: typeof import("./core/generator-forms.js").generatorFieldIsVisible,
 * generateNumbers: typeof import("./core/generators.js").generateNumbers,
 * generatorIsRandomized: typeof import("./core/generators.js").generatorIsRandomized,
 * getGeneratorDefinition: typeof import("./core/generators.js").getGeneratorDefinition,
 * fixedVehiclePlateAuthority: typeof import("./core/vehicle-plates.js").fixedVehiclePlateAuthority,
 * vehiclePlateAuthorityLabel: typeof import("./core/vehicle-plates.js").vehiclePlateAuthorityLabel,
 * }> | null} */
let generatorRuntimePromise = null;

const HOME_PAGE_TITLE = "中国各类号码本地解读/生成工具 China Code Kit";
const HOME_PAGE_DESCRIPTION = "China Code Kit：中国各类号码本地解读/生成工具，在浏览器本地识别、解读和规则化生成身份证件、教育、新闻出版、市场、商务、交通等常用号码。";
const HOME_SOCIAL_DESCRIPTION = "China Code Kit 在浏览器本地识别、解读和生成中国各类号码，不上传、不存储。";
const PUBLIC_ORIGIN = "https://id.songming.org";

const DEFERRED_GENERATOR_CONTROL_TYPES = new Set([
  "region",
  "country",
  "country-alpha2",
  "country-alpha3",
  "industry",
  "film-country",
  "film-version",
  "plate-authority",
  "institution",
  "specialty",
  "library-class",
  "court",
  "telephone-area",
  "mobile-network",
  "mobile-hlr",
]);
renderSupportCatalog(result);
const defaultResultClassName = result?.className ?? "";
const defaultResultChildren = result ? [...result.childNodes].map((node) => node.cloneNode(true)) : [];

beginRegionInitialization();

function loadInterpreter() {
  interpreterPromise ??= import("./core/interpreter.js");
  return interpreterPromise;
}

function loadGeneratorRuntime() {
  return loadTypeGeneratorRuntime(generatorTypeFromLocation() ?? "");
}

function warmReaderRuntime() {
  void loadInterpreter();
  warmDataService();
}

function warmGeneratorRuntime() {
  void loadGeneratorRuntime();
  warmDataService();
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!input || !result || !submitButton) return;

  if (!normalizeNumber(input.value)) {
    readerRequest += 1;
    finishReaderRequest();
    navigateToHome();
    restoreDefaultResult();
    hideClearButton();
    input.removeAttribute("aria-invalid");
    input.focus();
    return;
  }

  const request = ++readerRequest;
  submitButton.disabled = true;
  navigateToHome();
  if (result.hasAttribute("data-nosnippet")) robots?.setAttribute("content", "noindex, nosnippet");
  if (clearButton) {
    clearButton.hidden = false;
    clearButton.disabled = true;
  }
  submitButton.textContent = "正在解读…";
  const raw = input.value;
  try {
    generatorRenderRequest += 1;
    hero?.classList.remove("generator-active");
    const [{ interpretNumbers }, regions] = await Promise.all([
      loadInterpreter(),
      getRegions(raw),
    ]);
    if (request !== readerRequest) return;
    const interpretations = await interpretNumbers(raw, {
      regions,
      getCountry,
      getCountryAlpha2,
      getCodebooks,
      getVehiclePlateProfile,
      getEducationInstitution,
      getUndergraduateMajor,
      getVocationalMajor,
      getGraduateDiscipline,
      getFilmCodebooks,
      getCourt,
      getTelephoneArea,
      getMobileNetwork,
      getMobileHlr,
    });
    if (request !== readerRequest) return;
    renderInterpretations(interpretations, raw);
    input.setAttribute("aria-invalid", String(interpretations.every((item) => item.tone === "invalid")));
  } catch {
    if (request === readerRequest) renderSystemError();
  } finally {
    if (request === readerRequest) finishReaderRequest();
  }
});

function finishReaderRequest() {
  if (submitButton) {
    submitButton.disabled = false;
    submitButton.textContent = "识别并解读";
  }
  if (clearButton) clearButton.disabled = false;
}

function discardLinkedReaderResult() {
  if (!input || !result?.hasAttribute("data-nosnippet")) return;
  readerRequest += 1;
  input.value = "";
  input.removeAttribute("aria-invalid");
  finishReaderRequest();
  hideClearButton();
  restoreReaderIndexing();
}

function restoreReaderIndexing() {
  if (!result?.hasAttribute("data-nosnippet")) return;
  result.removeAttribute("data-nosnippet");
  robots?.setAttribute("content", defaultRobots);
}

globalThis.addEventListener("pagehide", () => {
  if (!result?.hasAttribute("data-nosnippet")) return;
  discardLinkedReaderResult();
  restoreDefaultResult();
});

input?.addEventListener("input", () => input.removeAttribute("aria-invalid"));
input?.addEventListener("focus", warmReaderRuntime, { once: true });
input?.addEventListener("pointerdown", warmReaderRuntime, { once: true, passive: true });
clearButton?.addEventListener("click", clearReader);
result?.addEventListener("click", handleResultPanelClick);
result?.addEventListener("toggle", handleSupportCategoryToggle, true);
globalThis.addEventListener("popstate", handleHistoryNavigation);
initializePageRoute();
document.querySelector("#update-site")?.addEventListener("site-home", (event) => {
  if (isStandaloneGenerator) return;
  event.preventDefault();
  discardLinkedReaderResult();
  navigateToHome();
  restoreDefaultResult();
  hideClearButton();
});

/** @param {HTMLElement | null} container */
function renderSupportCatalog(container) {
  if (!container) return;
  adaptReadLinks(container);
  // Static overview uses short permanent routes; attach runtime IDs without changing layout.
  for (const link of container.querySelectorAll(".support-overview [data-generator-route]")) {
    if (link instanceof HTMLAnchorElement) {
      const typeId = NUMBER_TYPE_BY_ROUTE.get(link.dataset.generatorRoute ?? "");
      if (!typeId) continue;
      link.dataset.generatorType = typeId;
      link.href = generatorHref(typeId);
    }
  }
  const list = container.querySelector(".support-categories");
  const count = container.querySelector("[data-support-count]");
  if (count) count.textContent = `共 ${NUMBER_CATEGORIES.length} 大类，${NUMBER_TYPE_COUNT} 类`;
  if (!list) return;

  const existingCategories = new Map(
    [...list.querySelectorAll("[data-support-category]")]
      .map((element) => [element.getAttribute("data-support-category"), element]),
  );

  for (const category of NUMBER_CATEGORIES) {
    const existingDisclosure = existingCategories.get(category.id);
    const disclosure = existingDisclosure instanceof HTMLDetailsElement
      ? existingDisclosure
      : document.createElement("details");
    disclosure.className = "support-category";
    disclosure.setAttribute("data-support-category", category.id);

    const summary = disclosure.querySelector("summary") ?? document.createElement("summary");
    const name = summary.querySelector("span") ?? document.createElement("span");
    name.textContent = category.name;
    const amount = summary.querySelector("small") ?? document.createElement("small");
    amount.textContent = `${category.items.length} 类`;
    if (!name.parentElement) summary.append(name);
    if (!amount.parentElement) summary.append(amount);

    const items = disclosure.querySelector("ul") ?? document.createElement("ul");
    items.replaceChildren();
    delete disclosure.dataset.supportPopulated;
    if (!summary.parentElement) disclosure.append(summary);
    if (!items.parentElement) disclosure.append(items);
    if (!disclosure.parentElement) list.append(disclosure);
    if (disclosure.open) populateSupportCategory(disclosure);
  }
}

/** @param {HTMLDetailsElement} disclosure */
function populateSupportCategory(disclosure) {
  if (disclosure.dataset.supportPopulated === "true") return;
  const categoryId = disclosure.dataset.supportCategory;
  const category = NUMBER_CATEGORIES.find((item) => item.id === categoryId);
  const items = disclosure.querySelector("ul");
  if (!category || !items) return;
  const fragment = document.createDocumentFragment();
  for (const item of category.items) {
    const row = document.createElement("li");
    const button = document.createElement("a");
    button.className = "support-type-button";
    button.href = generatorHref(item.id);
    button.dataset.generatorType = item.id;
    const label = document.createElement("span");
    label.textContent = item.name;
    const arrow = document.createElement("span");
    arrow.className = "support-type-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "生成";
    button.append(label, arrow);
    row.append(button, createReadLink(item.route, item.name));
    fragment.append(row);
  }
  items.append(fragment);
  disclosure.dataset.supportPopulated = "true";
}

/** @param {MouseEvent} event */
function handleResultPanelClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const summary = target.closest(".support-category > summary");
  if (summary) {
    const disclosure = summary.parentElement;
    // 点击/键盘激活的默认展开动作之前填好条目，避免先展开空列表再撑开第二次。
    if (disclosure instanceof HTMLDetailsElement && !disclosure.open) populateSupportCategory(disclosure);
    return;
  }
  const generatorButton = target.closest("[data-generator-type]");
  if (generatorButton instanceof HTMLAnchorElement) {
    // 与解析页一样使用真实页面链接；本地模式也进入 encode/.../index.html。
    return;
  }
  const backLink = target.closest("[data-generator-back]");
  if (backLink instanceof HTMLAnchorElement) {
    if (isStandaloneGenerator) return;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigateBackFromGenerator();
  }
}

/** @param {Event} event */
function handleGeneratorIntent(event) {
  const target = event.target;
  if (target instanceof Element && target.closest("[data-generator-type]")) warmGeneratorRuntime();
}

/** @param {Event} event */
function handleSupportCategoryToggle(event) {
  const disclosure = event.target;
  if (!(disclosure instanceof HTMLDetailsElement)
    || !disclosure.classList.contains("support-category")
    || !disclosure.open) return;
  populateSupportCategory(disclosure);
  if (!globalThis.matchMedia?.("(max-width: 720px)").matches) return;
  const group = disclosure.parentElement;
  if (!group?.classList.contains("support-categories")) return;
  for (const sibling of group.querySelectorAll(".support-category[open]")) {
    if (sibling !== disclosure && sibling instanceof HTMLDetailsElement) sibling.open = false;
  }
  globalThis.requestAnimationFrame(() => disclosure.querySelector("summary")?.scrollIntoView({ block: "nearest" }));
}

function initializePageRoute() {
  const typeId = generatorTypeFromLocation();
  if (globalThis.location.protocol !== "file:") {
    globalThis.history.replaceState(
      typeId ? { view: "generator", typeId, fromHome: false } : { view: "home" },
      "",
      globalThis.location.href,
    );
  }
  if (typeId) {
    updatePageMetadata(typeId);
    openGenerator(typeId);
  } else {
    updatePageMetadata();
  }
}

function handleHistoryNavigation() {
  discardLinkedReaderResult();
  const typeId = generatorTypeFromLocation();
  if (typeId) {
    updatePageMetadata(typeId);
    openGenerator(typeId);
    return;
  }
  restoreDefaultResult();
  updatePageMetadata();
}

/** @param {string} typeId */
function navigateToGenerator(typeId) {
  if (!GENERATOR_ROUTE_BY_TYPE.has(typeId)) return;
  if (globalThis.location.protocol !== "file:") {
    const path = generatorPath(typeId);
    if (globalThis.location.pathname !== path) {
      globalThis.history.pushState({ view: "generator", typeId, fromHome: isHomeLocation() }, "", path);
    }
  }
  updatePageMetadata(typeId);
  openGenerator(typeId);
}

/** @param {string} typeId */
function openGenerator(typeId) {
  void renderGenerator(typeId).catch(() => renderGeneratorError(typeId));
}

/** @param {string} typeId */
function createGeneratorNavigation(typeId) {
  const name = NUMBER_TYPE_NAMES.get(typeId) ?? "";
  const route = GENERATOR_ROUTE_BY_TYPE.get(typeId);
  const navigation = document.createElement("nav");
  navigation.className = "generator-navigation";
  navigation.setAttribute("aria-label", "页面导航");
  const back = document.createElement("a");
  back.className = "generator-back";
  back.href = globalThis.location.protocol === "file:"
    ? new URL("index.html", document.baseURI).href : "/";
  back.dataset.generatorBack = "";
  back.textContent = "← 返回主页";
  const stickyTitle = document.createElement("span");
  stickyTitle.className = "generator-sticky-title";
  stickyTitle.textContent = name;
  stickyTitle.title = name;
  stickyTitle.hidden = true;
  navigation.append(back, stickyTitle);
  if (route) {
    const readerLink = document.createElement("a");
    readerLink.className = "generator-read-link";
    readerLink.href = readHref(route);
    readerLink.textContent = "解析此类号码 →";
    readerLink.setAttribute("aria-label", `解析${name}`);
    navigation.append(readerLink);
  }
  return { navigation, stickyTitle };
}

/** @param {string} typeId */
function renderGeneratorError(typeId) {
  if (!result) return;
  const status = result.querySelector(".generator-startup-status");
  if (status instanceof HTMLElement) {
    status.classList.remove("visually-hidden");
    status.textContent = "生成程序未能载入，已填写的内容仍保留。";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "generator-option-retry";
    retry.textContent = "重新载入生成程序";
    retry.addEventListener("click", () => { retry.remove(); openGenerator(typeId); }, { once: true });
    status.after(retry);
    return;
  }
  generatorRuntimePromise = null;
  document.documentElement.classList.remove("generator-route-pending");
  hero?.classList.remove("result-active");
  hero?.classList.add("generator-active");
  result.className = isStandaloneGenerator ? "generator-workspace startup-error-panel" : "info-panel generator-panel startup-error-panel";
  result.replaceChildren();

  result.onscroll = null;
  const { navigation } = createGeneratorNavigation(typeId);

  const card = document.createElement("article");
  card.className = "startup-error";
  card.setAttribute("role", "alert");
  const kicker = document.createElement("p");
  kicker.className = "startup-error-kicker";
  kicker.textContent = "生成器暂时不可用";
  const title = document.createElement("h2");
  title.textContent = NUMBER_TYPE_NAMES.get(typeId) ?? "号码生成器";
  const message = document.createElement("p");
  message.textContent = "所需程序或选项未能载入，请检查网络连接后重试。";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "重新载入生成器";
  retry.addEventListener("click", () => openGenerator(typeId), { once: true });
  card.append(kicker, title, message, retry);
  if (isStandaloneGenerator) result.append(card);
  else result.append(navigation, card);
}

function navigateBackFromGenerator() {
  if (globalThis.location.protocol !== "file:" && globalThis.history.state?.fromHome) {
    globalThis.history.back();
    return;
  }
  restoreDefaultResult();
  navigateToHome();
}

function navigateToHome() {
  if (globalThis.location.protocol !== "file:" && !isHomeLocation()) {
    globalThis.history.pushState({ view: "home" }, "", "/");
  }
  updatePageMetadata();
}

function isHomeLocation() {
  return globalThis.location.pathname === "/";
}

/** @returns {string | null} */
function generatorTypeFromLocation() {
  const embeddedType = document.documentElement.dataset.generatorType;
  if (globalThis.location.protocol === "file:") return embeddedType && NUMBER_TYPE_NAMES.has(embeddedType) ? embeddedType : null;
  const match = globalThis.location.pathname.match(/(?:^|\/)encode\/([a-z]\d+)\/?$/);
  return match ? GENERATOR_TYPE_BY_ROUTE.get(match[1]) ?? null : null;
}

/** @param {string} typeId */
function generatorPath(typeId) {
  const route = GENERATOR_ROUTE_BY_TYPE.get(typeId);
  return route ? `/encode/${route}/` : "/";
}

/** @param {string} typeId */
function generatorHref(typeId) {
  const path = numberEntryPath(typeId);
  return globalThis.location.protocol === "file:" ? `.${path}index.html` : path;
}

/** @param {string} [typeId] */
function updatePageMetadata(typeId) {
  const name = typeId ? NUMBER_TYPE_NAMES.get(typeId) : undefined;
  const metadata = name && typeId ? generatorMetadata(typeId, name, GENERATOR_ROUTE_BY_TYPE.get(typeId) ?? "") : null;
  const title = metadata?.title ?? HOME_PAGE_TITLE;
  const description = metadata?.description ?? HOME_PAGE_DESCRIPTION;
  const socialDescription = metadata?.description ?? HOME_SOCIAL_DESCRIPTION;
  const canonicalPath = name && typeId ? generatorPath(typeId) : "/";
  const canonical = `${PUBLIC_ORIGIN}${canonicalPath}`;
  document.title = title;
  document.documentElement.dataset.generatorType = typeId ?? "";
  setMetaContent('meta[name="description"]', description);
  setMetaContent('meta[property="og:title"]', title);
  setMetaContent('meta[property="og:description"]', socialDescription);
  setMetaContent('meta[property="og:url"]', canonical);
  setMetaContent('meta[name="twitter:title"]', title);
  setMetaContent('meta[name="twitter:description"]', socialDescription);
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonical);
}

/** @param {string} selector @param {string} content */
function setMetaContent(selector, content) {
  document.querySelector(selector)?.setAttribute("content", content);
}

/** @param {string} typeId */
async function renderGenerator(typeId) {
  if (!result) return;
  const name = NUMBER_TYPE_NAMES.get(typeId);
  if (!name) return;
  const currentRequest = ++generatorRenderRequest;
  const { generatorFieldIsVisible, generatorIsRandomized, generateNumbers, getGeneratorDefinition } = await loadGeneratorRuntime();
  if (currentRequest !== generatorRenderRequest) return;
  const definition = getGeneratorDefinition(typeId);
  if (!definition) return;
  hero?.classList.remove("result-active");
  hero?.classList.add("generator-active");
  const generatorFields = /** @type {import("./core/generator-forms.js").GeneratorField[]} */ (definition.fields ?? []);

  const initialValues = Object.fromEntries(generatorFields.map((field) => [field.id, field.defaultValue]));
  const initialRandomized = generatorIsRandomized(definition, initialValues);
  result.className = isStandaloneGenerator ? "generator-workspace" : "info-panel generator-panel";

  const staticPage = isStandaloneGenerator ? result.querySelector("[data-static-generator]") : null;
  const page = staticPage ?? document.createElement("article");
  page.className = "generator-page";

  const { navigation, stickyTitle } = createGeneratorNavigation(typeId);

  const heading = document.createElement("header");
  heading.className = "generator-heading";
  const kicker = document.createElement("p");
  kicker.textContent = "号码生成器";
  const title = document.createElement("h2");
  title.textContent = name;
  heading.append(kicker, title);

  const rule = document.createElement("section");
  rule.className = "generator-rule";
  const ruleTitle = document.createElement("h3");
  ruleTitle.textContent = "编码规则";
  const ruleText = document.createElement("p");
  ruleText.textContent = definition.rule;
  rule.append(ruleTitle, ruleText);

  const generatorForm = /** @type {HTMLFormElement} */ (staticPage?.querySelector(".generator-form") ?? document.createElement("form"));
  generatorForm.className = "generator-form";
  generatorForm.noValidate = false;
  const formHeading = /** @type {HTMLDivElement} */ (staticPage?.querySelector(".generator-form-heading") ?? document.createElement("div"));
  formHeading.className = "generator-form-heading";
  const formTitle = /** @type {HTMLHeadingElement} */ (formHeading.querySelector("h3") ?? document.createElement("h3"));
  formTitle.textContent = "填写编码字段";
  const formHint = /** @type {HTMLParagraphElement} */ (formHeading.querySelector("p") ?? document.createElement("p"));
  formHint.textContent = initialRandomized
    ? "有意义的字段由你填写；流水号、序列号等无直接意义的字段由浏览器本地随机生成。"
    : "填写有意义的编码字段后生成唯一结果。";
  if (!staticPage) formHeading.append(formTitle, formHint);
  const fieldGrid = /** @type {HTMLDivElement} */ (staticPage?.querySelector(".generator-field-grid") ?? document.createElement("div"));
  fieldGrid.className = "generator-field-grid";
  /** @type {Map<string, GeneratorControl>} */
  const controls = new Map();
  /** @type {Array<{ field: import("./core/generator-forms.js").GeneratorField, container: HTMLDivElement, placeholder: GeneratorControl, labelId: string, state: "idle" | "loading" | "ready" | "failed" }>} */
  const deferred = [];

  for (const field of generatorFields) {
    const fieldContainer = /** @type {HTMLDivElement} */ (fieldGrid.querySelector('[data-generator-field="' + field.id + '"]') ?? document.createElement("div"));
    const existingControl = fieldContainer.querySelector("[data-generator-control]");
    fieldContainer.className = "generator-field";
    if (field.type === "mobile-hlr") fieldContainer.classList.add("generator-field-mobile-hlr");
    if (field.type === "custom-select") fieldContainer.classList.add("generator-field-custom-select");
    if (field.type === "randomizable") fieldContainer.classList.add("generator-field-randomizable");
    if (field.type === "custom-random") fieldContainer.classList.add("generator-field-custom-random");
    if (field.type === "institution") fieldContainer.classList.add("generator-field-institution");
    if (field.type === "specialty") fieldContainer.classList.add("generator-field-specialty");
    if (field.type === "library-class") fieldContainer.classList.add("generator-field-specialty");
    if (field.type === "court") fieldContainer.classList.add("generator-field-court");
    if (field.type === "telephone-area") fieldContainer.classList.add("generator-field-telephone");
    fieldContainer.dataset.generatorField = field.id;
    fieldContainer.dataset.controlType = field.type;
    const label = document.createElement("span");
    label.id = "generator-label-" + field.id;
    label.className = "generator-field-label";
    label.textContent = field.label;

    let control;
    if (DEFERRED_GENERATOR_CONTROL_TYPES.has(field.type)) {
      control = createGeneratorControlPlaceholder(field, label.id);
      if (existingControl instanceof HTMLElement) control.element = existingControl;
      deferred.push({ field, container: fieldContainer, placeholder: control, labelId: label.id, state: "idle" });
    } else {
      control = await createGeneratorControl(field, null, label.id);
      if (currentRequest !== generatorRenderRequest) return;
    }
    controls.set(field.id, control);
    if (existingControl) {
      if (!DEFERRED_GENERATOR_CONTROL_TYPES.has(field.type)) mountGeneratorControl(existingControl, control.element, true);
    } else fieldContainer.append(label, control.element);
    if (field.hint && !existingControl) {
      const hint = document.createElement("small");
      hint.textContent = field.hint;
      fieldContainer.append(hint);
    }
    fieldContainer.hidden = !generatorFieldIsVisible(field, initialValues);
    if (!fieldContainer.parentElement) fieldGrid.append(fieldContainer);
  }

  const fieldlessRandom = initialRandomized && generatorFields.length === 0;
  /** @param {boolean} randomized */
  const buttonLabelFor = (randomized) => fieldlessRandom ? "随机生成 5 个" : randomized ? "按上述字段生成 5 个" : "生成结果";
  const generateButton = /** @type {HTMLButtonElement} */ (staticPage?.querySelector(".generator-submit") ?? document.createElement("button"));
  generateButton.className = "generator-submit";
  generateButton.type = "submit";
  generateButton.textContent = deferred.length > 0 ? "正在载入选项…" : buttonLabelFor(initialRandomized);
  generateButton.disabled = deferred.length > 0;
  if (generatorFields.length > 0 && !staticPage) generatorForm.append(formHeading, fieldGrid, generateButton);
  else if (fieldlessRandom && !staticPage) {
    generatorForm.classList.add("generator-form-button-only");
    generatorForm.append(generateButton);
  }

  const resultHeading = /** @type {HTMLDivElement} */ (staticPage?.querySelector(".generator-result-heading") ?? document.createElement("div"));
  resultHeading.className = "generator-result-heading";
  const resultTitle = /** @type {HTMLHeadingElement} */ (resultHeading.querySelector("h3") ?? document.createElement("h3"));
  resultTitle.textContent = "生成结果";
  const regenerate = /** @type {HTMLButtonElement} */ (resultHeading.querySelector(".generator-regenerate") ?? document.createElement("button"));
  regenerate.className = "generator-regenerate";
  regenerate.type = "button";
  regenerate.textContent = "重新随机流水号";
  regenerate.hidden = !initialRandomized || fieldlessRandom;
  regenerate.disabled = deferred.length > 0;
  if (!staticPage) resultHeading.append(resultTitle, regenerate);

  const outputList = /** @type {HTMLOListElement} */ (staticPage?.querySelector(".generator-output-list") ?? document.createElement("ol"));
  outputList.className = "generator-output-list";
  if (!staticPage) renderGeneratorOutputPlaceholders(outputList, initialRandomized ? 5 : 1);
  let loadVisible = false;
  let hasGenerated = false;
  const hasPending = () => {
    const values = readValues();
    return generatorFields.some(field => generatorFieldIsVisible(field, values) && (
      deferred.some(entry => entry.field.id === field.id && entry.state !== "ready") || controls.get(field.id)?.isPending?.()
    ));
  };

  const readValues = () => Object.fromEntries([...controls].map(([id, control]) => [id, control.getValue()]));
  const readGenerationValues = () => Object.fromEntries([...controls].map(([id, control]) => [
    id,
    control.getGenerationValue?.() ?? control.getValue(),
  ]));
  const updateConditionalFields = () => {
    let values = readValues();
    for (const field of generatorFields) if (generatorFieldIsVisible(field, values) && !controls.get(field.optionsFrom ?? "")?.isPending?.()) controls.get(field.id)?.updateOptions?.(values);
    values = readValues();
    // 允许“省份 → 分类 → 发牌机关”等两级依赖在同一次交互中稳定下来。
    for (const field of generatorFields) if (generatorFieldIsVisible(field, values) && !controls.get(field.optionsFrom ?? "")?.isPending?.()) controls.get(field.id)?.updateOptions?.(values);
    values = readValues();
    for (const field of generatorFields) {
      const control = controls.get(field.id);
      const container = fieldGrid.querySelector('[data-generator-field="' + field.id + '"]');
      const visible = generatorFieldIsVisible(field, values);
      if (container instanceof HTMLElement) container.hidden = !visible;
      if (control) control.setDisabled(!visible);
    }
    if (typeId === "resident-id") controls.get("birthDate")?.setDateRange?.(
      values.version === "15" ? 1900 : 1800,
      values.version === "15" ? 1999 : 2099,
    );
    const randomized = generatorIsRandomized(definition, values);
    const pending = hasPending();
    generateButton.disabled = pending;
    regenerate.disabled = pending;
    generateButton.textContent = pending ? "正在载入选项…" : buttonLabelFor(randomized);
    formHint.textContent = randomized
      ? "有意义的字段由你填写；流水号、序列号等无直接意义的字段由浏览器本地随机生成。"
      : "填写有意义的编码字段后生成唯一结果。";
    regenerate.hidden = !randomized || fieldlessRandom;
    regenerate.disabled = pending;
    if (loadVisible) initializeVisibleControls();
  };
  const refresh = () => {
    if (hasPending()) return;
    if (!generatorForm.reportValidity()) return;
    const randomized = generatorIsRandomized(definition, readValues());
    renderGeneratedOutputs(outputList, generateNumbers(typeId, readGenerationValues()));
    hasGenerated = true;
    resultTitle.textContent = randomized ? "已生成 5 个号码" : "生成结果";
    regenerate.hidden = !randomized || fieldlessRandom;
  };
  let activated = false;
  const activate = () => {
    if (activated) return;
    activated = true;
    generatorForm.dataset.hydrated = "true";
    const status = generatorForm.querySelector(".generator-startup-status");
    if (status) status.textContent = "";
    generatorForm.addEventListener("input", updateConditionalFields);
    generatorForm.addEventListener("change", updateConditionalFields);
    generatorForm.addEventListener("submit", (event) => {
      event.preventDefault();
      refresh();
    });
    regenerate.addEventListener("click", refresh);
    generateButton.disabled = false;
    generateButton.textContent = buttonLabelFor(generatorIsRandomized(definition, readValues()));
    regenerate.disabled = false;
    updateConditionalFields();
    refresh();
  };

  const notice = document.createElement("p");
  notice.className = "generator-notice";
  notice.textContent = "结果仅按编码规则生成，不代表已签发、已登记或真实存在；随机结果可能与真实号码巧合，请勿用于冒用或欺骗。";

  if (isStandaloneGenerator && !staticPage) {
    page.append(generatorForm, resultHeading, outputList);
    result.replaceChildren(page);
  } else if (!staticPage) {
    page.append(heading, rule, generatorForm, resultHeading, outputList, notice);
    result.replaceChildren(navigation, page);
  }
  document.documentElement.classList.remove("generator-route-pending");
  result.scrollTop = 0;
  const updateStickyTitle = () => {
    const visibleHeading = isStandaloneGenerator ? document.querySelector("#generator-page-heading") : heading;
    const visibleNavigation = isStandaloneGenerator ? document.querySelector(".generator-navigation") : navigation;
    const visibleTitle = isStandaloneGenerator ? document.querySelector(".generator-sticky-title") : stickyTitle;
    if (visibleTitle instanceof HTMLElement && visibleHeading && visibleNavigation) {
      visibleTitle.hidden = visibleHeading.getBoundingClientRect().bottom > visibleNavigation.getBoundingClientRect().bottom;
    }
  };
  if (generatorScrollHandler) globalThis.removeEventListener("scroll", generatorScrollHandler);
  if (isStandaloneGenerator) {
    generatorScrollHandler = updateStickyTitle;
    globalThis.addEventListener("scroll", generatorScrollHandler, { passive: true });
  } else result.onscroll = updateStickyTitle;
  globalThis.requestAnimationFrame(updateStickyTitle);

  function initializeVisibleControls() {
    const values = readValues();
    for (const entry of deferred) {
      if (entry.state !== "idle" || !generatorFieldIsVisible(entry.field, values)) continue;
      const parent = entry.field.optionsFrom;
      if (parent && deferred.some(other => other.field.id === parent && other.state !== "ready")) continue;
      if (parent && controls.get(parent)?.isPending?.()) continue;
      entry.state = "loading";
      entry.container.setAttribute("aria-busy", "true");
      void (async () => {
        try {
          const field = { ...entry.field };
          if (field.optionsFrom) field.optionDefaultKey = readValues()[field.optionsFrom] || field.optionDefaultKey;
          const regions = field.type === "region" ? await getRegions(field.defaultValue)
            : field.type === "institution" ? await getRegions() : null;
          const control = await createGeneratorControl(field, regions, entry.labelId);
          if (currentRequest !== generatorRenderRequest) return;
          mountGeneratorControl(entry.placeholder.element, control.element, false);
          controls.set(field.id, control);
          entry.state = "ready";
          entry.container.removeAttribute("aria-busy");
          updateConditionalFields();
          if (!hasGenerated && !hasPending()) refresh();
        } catch {
          if (currentRequest !== generatorRenderRequest) return;
          entry.state = "failed";
          entry.container.removeAttribute("aria-busy");
          const retry = document.createElement("button");
          retry.type = "button";
          retry.className = "generator-option-retry";
          retry.textContent = "选项未能载入，点击重试";
          retry.addEventListener("click", () => { retry.remove(); entry.state = "idle"; initializeVisibleControls(); }, { once: true });
          entry.container.append(retry);
          updateConditionalFields();
        }
      })();
    }
  }
  activate();
  globalThis.requestAnimationFrame(() => globalThis.setTimeout(() => {
    if (currentRequest !== generatorRenderRequest) return;
    loadVisible = true;
    initializeVisibleControls();
  }, 0));

}


/** 保留静态表单接管之前已经输入的值、焦点和光标，不重建整张表单。
 * @param {Element} previous @param {HTMLElement} next @param {boolean} restore
 */
function mountGeneratorControl(previous, next, restore) {
  const fields = (/** @type {Element} */ element) => [
    ...(element.matches("input,select,textarea") ? [element] : []),
    ...element.querySelectorAll("input,select,textarea"),
  ];
  const before = fields(previous);
  const after = fields(next);
  const focused = before.indexOf(/** @type {Element} */ (document.activeElement));
  if (restore) before.forEach((item, index) => {
    const target = after[index];
    if (!(item instanceof HTMLInputElement || item instanceof HTMLSelectElement)
      || !(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    target.value = item.value;
    if (item instanceof HTMLInputElement && target instanceof HTMLInputElement) target.checked = item.checked;
    target.dispatchEvent(new Event("change", { bubbles: false }));
  });
  next.dataset.generatorControl = "";
  previous.replaceWith(next);
  if (focused >= 0 && after[focused] instanceof HTMLElement) {
    const target = /** @type {HTMLElement} */ (after[focused]);
    target.focus({ preventScroll: true });
    const source = before[focused];
    if (source instanceof HTMLInputElement && target instanceof HTMLInputElement && source.selectionStart !== null) target.setSelectionRange(source.selectionStart, source.selectionEnd);
  }
}

/** @param {HTMLOListElement} outputList @param {string[]} numbers */
function renderGeneratedOutputs(outputList, numbers) {
  outputList.replaceChildren();
  for (const number of numbers) {
    const item = document.createElement("li");
    const output = document.createElement("div");
    output.className = "generator-output-numbers";
    for (const line of number.split("\n")) {
      const code = document.createElement("code");
      code.textContent = line;
      output.append(code);
    }
    const copy = document.createElement("button");
    copy.className = "generator-copy";
    copy.type = "button";
    copy.textContent = "复制";
    copy.addEventListener("click", async () => {
      const copied = await copyText(number);
      copy.textContent = copied ? "已复制" : "复制失败";
      globalThis.setTimeout(() => { copy.textContent = "复制"; }, 1200);
    });
    item.append(output, copy);
    outputList.append(item);
  }
}

/** @param {string} value */
async function copyText(value) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // file:// 或权限受限时使用不依赖安全上下文的后备方式。
  }
  const fallback = document.createElement("textarea");
  fallback.value = value;
  fallback.setAttribute("readonly", "");
  fallback.className = "copy-fallback";
  document.body.append(fallback);
  fallback.select();
  const copied = document.execCommand("copy");
  fallback.remove();
  return copied;
}

/** @param {Interpretation[]} interpretations @param {string} [raw] */
function renderInterpretations(interpretations, raw = "") {
  if (!result) return;
  hero?.classList.remove("generator-active");
  hero?.classList.add("result-active");
  if (globalThis.matchMedia?.("(max-width: 720px)").matches) input?.blur();
  result.replaceChildren();
  result.className = `info-panel result-panel ${interpretations.length > 1 ? "result-panel-multiple" : "result-panel-single"}`;
  result.scrollTop = 0;

  if (interpretations.length === 1) {
    result.append(createHomeInterpretationCard(interpretations[0], raw));
    return;
  }

  const summary = document.createElement("div");
  summary.className = "match-summary";
  const title = document.createElement("h2");
  title.textContent = `识别到 ${interpretations.length} 种可能类型`;
  const hint = document.createElement("p");
  hint.className = "result-ordering-note";
  hint.hidden = true;
  summary.append(title, hint);

  const matches = document.createElement("div");
  matches.className = "result-matches";
  interpretations.forEach((interpretation, index) => {
    const disclosure = document.createElement("details");
    disclosure.className = "result-match";
    disclosure.open = index === 0;
    const disclosureTitle = document.createElement("summary");
    const name = document.createElement("span");
    name.textContent = interpretation.title;
    const status = createStatusBadge(interpretation);
    disclosureTitle.append(name, status);
    disclosure.append(disclosureTitle, createHomeInterpretationCard(interpretation, raw, true));
    matches.append(disclosure);
  });
  result.append(summary, matches);
}

/** @param {Interpretation} interpretation @param {string} raw @param {boolean} [nested] */
function createHomeInterpretationCard(interpretation, raw, nested = false) {
  const card = createInterpretationCard(interpretation, nested);
  const typeId = interpretation.catalogId ?? interpretation.typeId;
  const route = NUMBER_ROUTE_BY_TYPE.get(typeId);
  if (!route || !raw) return card;
  const actions = document.createElement("div");
  actions.className = "result-page-actions";
  const open = document.createElement("button");
  open.type = "button";
  open.className = "result-open-page";
  open.textContent = "在解析页打开 ↗";
  open.setAttribute("aria-label", `在新标签页解析：${interpretation.title}`);
  const feedback = document.createElement("span");
  feedback.className = "result-open-status";
  feedback.setAttribute("role", "status");
  open.addEventListener("click", () => {
    feedback.textContent = "";
    openReadResult(readHref(route), typeId, raw, () => {
      feedback.textContent = "未能自动带入，请允许打开新标签页后重试。";
    });
  });
  actions.append(open, feedback);
  card.querySelector(".result-head")?.after(actions);
  return card;
}


function restoreDefaultResult() {
  if (!result) return;
  restoreReaderIndexing();
  generatorRenderRequest += 1;
  hero?.classList.remove("generator-active", "result-active");
  result.onscroll = null;
  result.className = defaultResultClassName;
  result.replaceChildren(...defaultResultChildren.map((node) => node.cloneNode(true)));
}

function hideClearButton() {
  if (!clearButton) return;
  clearButton.hidden = true;
  clearButton.disabled = false;
}

function clearReader() {
  if (!input) return;
  input.value = "";
  input.removeAttribute("aria-invalid");
  restoreDefaultResult();
  hideClearButton();
  input.focus();
}

function renderSystemError() {
  renderInterpretations([{
    normalized: input?.value || "—",
    typeId: "error",
    title: "暂时无法解读 – 号码类型",
    tone: "warning",
    status: "本地数据未就绪",
    fields: [{ label: "处理建议", value: "请稍后重试或刷新页面。" }],
    notes: ["本次失败不会触发上传或外部传输。"],
  }]);
}
