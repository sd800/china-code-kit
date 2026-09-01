(() => {
  const script = document.createElement("script");
  const isLocalFile = globalThis.location.protocol === "file:";
  script.src = isLocalFile ? "./assets/app/file-shell-bundle.js" : "./assets/app/web/main.js";
  if (!isLocalFile) script.type = "module";
  script.addEventListener("error", () => {
    document.documentElement.classList.remove("generator-route-pending");
    const hero = document.querySelector(".hero");
    const result = document.querySelector("#result");
    if (document.documentElement.dataset.generatorType) hero?.classList.add("generator-active");
    if (result) {
      result.className = "info-panel generator-panel startup-error-panel";
      result.innerHTML = `
        <article class="startup-error" role="alert">
          <p class="startup-error-kicker">暂时无法打开</p>
          <h2>程序文件未能载入</h2>
          <p>${isLocalFile ? "请确认项目文件完整，并保留原有文件夹结构。" : "请检查网络连接后重新载入；已填写的内容仍保留在输入框中。"}</p>
          <button type="button" data-reload-page>重新载入</button>
        </article>`;
      result.querySelector("[data-reload-page]")?.addEventListener("click", () => globalThis.location.reload());
    }
    const status = document.querySelector("#cache-status");
    if (status) status.textContent = "程序加载失败，请确认文件完整";
  });
  document.body.append(script);
})();
