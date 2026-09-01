import { createInterpretationCard } from "./result-renderer.js";

/** 专属中文电码页面的结果；不改变首页的通用结果格式。
 * @param {import("./core/types.js").Interpretation} interpretation
 * @param {string} raw
 */
export function createTelegraphResult(interpretation, raw) {
  const fields = interpretation.fields
    .filter(field => !["中文电码", "电码表", "校验方式"].includes(field.label))
    .map(field => field.label === "汉字数量" ? { ...field, wide: true } : field);
  const card = createInterpretationCard({ ...interpretation, fields });
  card.classList.add("telegraph-result");
  card.querySelector(".result-kicker")?.remove();

  const codes = interpretation.normalized.split(" ");
  const characters = [...(fields.find(field => field.label === "汉字内容")?.value ?? "")];
  const number = card.querySelector(".result-number");
  const line = document.createElement("div");
  line.className = "telegraph-code-line";
  if (number) {
    number.replaceChildren();
    codes.forEach((code, index) => {
      const group = document.createElement("span");
      group.textContent = code;
      if (index) number.append(document.createTextNode(" "));
      number.append(group);
    });
    line.append(number);
  }
  if (/\p{Script=Han}/u.test(raw.normalize("NFKC"))) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "telegraph-copy";
    button.textContent = "复制";
    button.setAttribute("aria-label", "复制中文电码");
    const feedback = document.createElement("span");
    feedback.className = "visually-hidden";
    feedback.setAttribute("role", "status");
    button.addEventListener("click", async () => {
      button.disabled = true;
      feedback.textContent = "";
      try {
        await copyCodes(interpretation.normalized);
        button.textContent = "已复制";
        feedback.textContent = "中文电码已复制。";
      } catch {
        button.textContent = "重试复制";
        feedback.textContent = "复制未成功，请重试或手动选择电码复制。";
      } finally {
        button.disabled = false;
      }
    });
    line.append(button, feedback);
  }
  card.querySelector(".result-head")?.after(line);

  const mapping = [...card.querySelectorAll(".result-item")]
    .find(item => item.querySelector("dt")?.textContent === "逐字对应");
  const value = mapping?.querySelector("dd");
  if (value) {
    mapping?.classList.add("telegraph-mapping");
    const grid = document.createElement("ul");
    grid.className = "telegraph-pairs";
    grid.setAttribute("aria-label", "逐字对应");
    codes.forEach((code, index) => {
      const cell = document.createElement("li");
      const character = document.createElement("span");
      character.className = "telegraph-character";
      character.textContent = characters[index];
      const arrow = document.createElement("span");
      arrow.className = "telegraph-arrow";
      arrow.textContent = " → ";
      const digits = document.createElement("span");
      digits.className = "telegraph-digits";
      digits.textContent = code;
      cell.append(character, arrow, digits);
      grid.append(cell);
    });
    value.replaceChildren(grid);
  }
  if (!interpretation.notes.length) card.querySelector(".result-notes")?.remove();
  return card;
}

/** @param {string} text */
async function copyCodes(text) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return; } catch { /* file:// 或权限限制时回退。 */ }
  }
  const focused = document.activeElement;
  const buffer = document.createElement("textarea");
  buffer.className = "telegraph-copy-buffer";
  buffer.value = text;
  buffer.readOnly = true;
  buffer.tabIndex = -1;
  buffer.setAttribute("aria-hidden", "true");
  document.body.append(buffer);
  try {
    buffer.select();
    if (!document.execCommand("copy")) throw new Error("copy unavailable");
  } finally {
    buffer.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}
