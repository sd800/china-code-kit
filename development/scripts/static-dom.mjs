// 构建专用的小型 DOM，只实现共用控件在初始化时使用的接口；不发布到浏览器。
export const escapeHtml = value => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export class StaticElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.children = []; this.attrs = new Map();
    this.dataset = {}; this.className = ""; this._text = ""; this._value = "";
    this.events = new Map();
    this.classList = {
      add: (...names) => { this.className = [...new Set([...this.className.split(" ").filter(Boolean), ...names])].join(" "); },
      remove: (...names) => { this.className = this.className.split(" ").filter(name => !names.includes(name)).join(" "); },
      toggle: (name, on) => { const active = on ?? !this.className.split(" ").includes(name); this.classList[active ? "add" : "remove"](name); },
    };
  }
  get childNodes() { return this.children; }
  get firstElementChild() { return this.children[0] ?? null; }
  get options() { return this.children.filter(item => item.tagName === "OPTION"); }
  get selectedOptions() { const items = this.options.filter(item => item.selected); return items.length ? items : this.options.slice(0, 1); }
  get value() { return this.tagName === "SELECT" ? this.selectedOptions[0]?.value ?? "" : this._value; }
  set value(value) {
    this._value = String(value);
    if (this.tagName === "SELECT") for (const option of this.options) option.selected = option.value === this._value;
  }
  get textContent() { return this._text + this.children.map(item => item.textContent).join(""); }
  set textContent(value) { this._text = String(value); this.children = []; }
  append(...items) { this.children.push(...items); for (const item of items) item.parentElement = this; }
  replaceChildren(...items) { this._text = ""; this.children = []; this.append(...items); }
  setAttribute(name, value) { this.attrs.set(name, String(value)); }
  removeAttribute(name) { this.attrs.delete(name); }
  addEventListener(name, fn) { const events = this.events.get(name) ?? []; events.push(fn); this.events.set(name, events); }
  dispatchEvent(event) { for (const fn of this.events.get(event.type) ?? []) fn(event); }
  setCustomValidity() {}
  querySelectorAll(selector) {
    const tags = selector.split(",").map(tag => tag.trim().toUpperCase());
    return this.children.flatMap(item => [...(tags.includes(item.tagName) ? [item] : []), ...item.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(item => item !== this); }
  get outerHTML() {
    const attrs = new Map(this.attrs);
    if (this.className) attrs.set("class", this.className);
    for (const key of ["id", "name", "type", "lang", "pattern", "min", "max", "maxLength", "inputMode", "placeholder", "autocomplete", "htmlFor"]) {
      if (this[key] !== undefined) attrs.set(key === "htmlFor" ? "for" : key.toLowerCase(), this[key]);
    }
    for (const key of ["hidden", "disabled", "checked", "required", "selected"]) if (this[key]) attrs.set(key, "");
    if (["INPUT", "OPTION"].includes(this.tagName)) attrs.set("value", this.value);
    for (const [key, value] of Object.entries(this.dataset)) attrs.set("data-" + key.replace(/[A-Z]/g, char => "-" + char.toLowerCase()), value);
    const start = "<" + this.tagName.toLowerCase() + [...attrs].map(([key, value]) => " " + key + '="' + escapeHtml(value) + '"').join("") + ">";
    return start + (["INPUT", "BR"].includes(this.tagName) ? "" : escapeHtml(this._text) + this.children.map(item => item.outerHTML).join("") + "</" + this.tagName.toLowerCase() + ">");
  }
}
export function installStaticDOM() {
  globalThis.document = { createElement: tag => new StaticElement(tag) };
  globalThis.HTMLSelectElement = StaticElement;
}
