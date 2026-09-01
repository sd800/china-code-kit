(() => {
  const script = document.createElement("script");
  const local = globalThis.location.protocol === "file:";
  script.src = local ? "./assets/app/read-file-shell.js" : "./assets/app/web/read-page.js";
  if (!local) script.type = "module";
  script.addEventListener("error", () => {
    const status = document.querySelector("#parse-status");
    if (status) status.textContent = "程序未能载入，请确认文件完整并刷新页面。";
    const submit = /** @type {HTMLButtonElement | null} */ (document.querySelector("#parse-submit"));
    if (submit) submit.disabled = true;
  });
  document.body.append(script);
})();
