import { loadLibraryClassGroup } from "./core/library-classification.js";
import { libraryClassLevelLabel } from "./core/library-classification-groups.js";

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @param {(label: string, select: HTMLSelectElement, id: string) => HTMLDivElement} createInstitutionPickerRow
 * @param {(select: HTMLSelectElement, options: Array<{ value: string, label: string }>, preferred: string) => void} fillSelectOptions
 * @returns {Promise<import("./generator-controls.js").GeneratorControl>}
 */
export async function createLibraryClassControl(field, labelId, createInstitutionPickerRow, fillSelectOptions) {
  const picker = document.createElement("div");
  picker.className = "generator-institution-picker";
  picker.setAttribute("role", "group");
  picker.setAttribute("aria-labelledby", labelId);
  const rows = document.createElement("div");
  const status = document.createElement("p");
  status.className = "generator-library-status";
  status.setAttribute("role", "status");
  const retry = document.createElement("button");
  retry.className = "generator-option-retry";
  retry.type = "button";
  retry.textContent = "重试载入类目";
  retry.hidden = true;
  picker.append(rows, status, retry);

  let group = field.optionDefaultKey || field.defaultValue[0];
  let selected = group;
  let shard = await loadLibraryClassGroup(group);
  let loading = false;
  let failed = false;
  let disabled = false;
  let request = 0;

  function showSelection() {
    const current = shard.classes.get(selected);
    status.textContent = current ? "当前类目  " + current.code + " · " + current.name : "";
  }

  /** @param {string} parent @param {number} level */
  function appendLevel(parent, level) {
    const children = shard.children.get(parent);
    if (!children?.length) return;
    const select = document.createElement("select");
    fillSelectOptions(select, [
      { value: "", label: `停在 ${parent}` },
      ...children.map(({ code, name }) => ({ value: code, label: code + " - " + name })),
    ], "");
    select.disabled = disabled;
    const row = createInstitutionPickerRow(libraryClassLevelLabel(level), select, labelId + "-" + level);
    const nextIndex = rows.children.length + 1;
    select.addEventListener("change", () => {
      for (const lowerRow of [...rows.children].slice(nextIndex)) lowerRow.remove();
      selected = select.value || parent;
      if (select.value) appendLevel(selected, level + 1);
      showSelection();
    });
    rows.append(row);
  }

  /** @param {string} next */
  async function load(next) {
    group = next;
    selected = next;
    const current = ++request;
    loading = true;
    failed = false;
    rows.replaceChildren();
    retry.hidden = true;
    status.textContent = "正在载入 " + next + " 类目…";
    try {
      const loaded = await loadLibraryClassGroup(next);
      if (current !== request) return;
      shard = loaded;
      appendLevel(group, 3);
      showSelection();
    } catch {
      if (current !== request) return;
      failed = true;
      status.textContent = "类目未能载入。";
      retry.hidden = false;
    } finally {
      if (current === request) {
        loading = false;
        picker.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  }

  retry.addEventListener("click", () => { void load(group); });
  appendLevel(group, 3);
  showSelection();
  return {
    element: picker,
    getValue: () => selected,
    isPending: () => !disabled && (loading || failed),
    setDisabled: value => {
      disabled = value;
      retry.disabled = value;
      for (const select of rows.querySelectorAll("select")) select.disabled = value;
    },
    updateOptions: values => {
      const next = values[field.optionsFrom ?? ""];
      if (next && next !== group) void load(next);
    },
  };
}
