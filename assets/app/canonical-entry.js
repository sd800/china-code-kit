(() => {
  if (globalThis.location.protocol === "file:") return;
  const path = globalThis.location.pathname.replace(/\/+$/, "");
  if (/(?:^|\/)index(?:\.html)?$/i.test(path)) {
    const targetPath = path.replace(/\/index(?:\.html)?$/i, "/");
    globalThis.location.replace(`${targetPath}${globalThis.location.search}${globalThis.location.hash}`);
    return;
  }
  const preload = document.createElement("link");
  preload.rel = "modulepreload";
  preload.href = document.documentElement.dataset.readerType ? "/assets/app/web/read-page.js" : "/assets/app/web/main.js";
  preload.fetchPriority = "high";
  document.head.append(preload);
})();
