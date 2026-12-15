(() => {
  const isLocalFile = globalThis.location.protocol === "file:";
  const form = /** @type {HTMLFormElement | null} */ (document.querySelector("#reader-form"));
  const input = /** @type {HTMLInputElement | null} */ (document.querySelector("#document-number"));
  const result = document.querySelector("#result");
  let ready = false;
  let pending = false;

  function submitStartupQuery() {
    if (ready && pending) form?.requestSubmit();
  }

  function readQueryFragment() {
    const { location, history } = globalThis;
    if (!form || !input || (!isLocalFile && location.pathname !== "/")) return;
    const encoded = location.hash.slice(1);
    if (!encoded) return;
    const cleanUrl = new URL(location.href);
    cleanUrl.hash = "";
    try {
      // 识别前替换当前导航记录，号码不写入 history.state。
      history.replaceState(history.state, "", cleanUrl.href);
    } catch {
      return;
    }
    if (encoded.length > input.maxLength * 9) return;
    let value = encoded;
    try {
      value = decodeURIComponent(encoded);
    } catch {
      // 浏览器地址栏也允许用户直接输入没有转义的百分号。
    }
    if (!value.trim() || value.length > input.maxLength) return;
    input.value = value;
    result?.setAttribute("data-nosnippet", "");
    pending = true;
    submitStartupQuery();
  }

  input?.addEventListener("input", () => { pending = false; });
  form?.addEventListener("submit", (event) => {
    pending = false;
    if (!ready) {
      event.preventDefault();
      pending = Boolean(input?.value.trim());
    }
  });
  globalThis.addEventListener("pagehide", () => {
    pending = false;
    if (input && result?.hasAttribute("data-nosnippet")) input.value = "";
  });
  globalThis.addEventListener("hashchange", readQueryFragment);
  readQueryFragment();

  const script = document.createElement("script");
  script.src = isLocalFile ? "./assets/app/file-shell-bundle.js" : "./assets/app/web/main.js";
  if (!isLocalFile) script.type = "module";
  script.addEventListener("load", () => {
    ready = true;
    submitStartupQuery();
  }, { once: true });
  script.addEventListener("error", () => {
    document.documentElement.classList.remove("generator-route-pending");
    const hero = document.querySelector(".hero");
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
