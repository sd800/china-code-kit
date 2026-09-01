/** @param {string} route */
export function readHref(route) {
  const path = `/read/${route}/`;
  return globalThis.location.protocol === "file:" ? `.${path}index.html` : path;
}

/** @param {string} route @param {string} name */
export function createReadLink(route, name) {
  const link = document.createElement("a");
  link.className = "support-read-link";
  link.href = readHref(route);
  link.textContent = "识别";
  link.setAttribute("aria-label", `解析${name}`);
  return link;
}

/** @param {HTMLElement} container */
export function adaptReadLinks(container) {
  if (globalThis.location.protocol !== "file:") return;
  for (const link of container.querySelectorAll("a.support-read-link")) {
    const href = link.getAttribute("href");
    if (href?.endsWith("/")) link.setAttribute("href", href + "index.html");
  }
}
