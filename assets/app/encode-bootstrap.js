(() => {
  const local = globalThis.location.protocol === "file:";
  if (local) {
    for (const link of document.querySelectorAll("a[data-local-link]")) {
      const href = link.getAttribute("href");
      if (href?.endsWith("/")) link.setAttribute("href", href + "index.html");
    }
  }
  const form = document.querySelector(".generator-form");
  form?.addEventListener("submit", event => {
    if (!form.hasAttribute("data-hydrated")) event.preventDefault();
  });
  const route = document.documentElement.dataset.generatorRoute;
  if (route && /^[a-z][1-9][0-9]*$/.test(route)) {
    const runtime = document.createElement("script");
    runtime.id = "generator-runtime-" + route;
    runtime.src = "./assets/app/generators/" + route + ".js";
    runtime.async = true;
    runtime.addEventListener("error", () => { runtime.dataset.failed = "true"; }, { once: true });
    document.head.append(runtime);
  }
  const script = document.createElement("script");
  script.src = local ? "./assets/app/file-bundle.js" : "./assets/app/web/main.js";
  if (!local) script.type = "module";
  script.addEventListener("error", () => {
    const status = document.querySelector(".generator-startup-status");
    status?.classList.remove("visually-hidden");
    if (status) status.textContent = local
      ? "生成程序未能载入，请确认项目文件完整并保留文件夹结构。"
      : "生成程序未能载入，请检查网络连接后重试。";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "generator-regenerate";
    retry.textContent = "重新载入";
    retry.addEventListener("click", () => globalThis.location.reload());
    status?.after(retry);
  }, { once: true });
  document.body.append(script);
})();
