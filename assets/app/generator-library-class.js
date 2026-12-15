import { libraryClassPath, loadLibraryClassGroup } from "./core/library-classification.js";

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @param {(label: string, select: HTMLSelectElement, id: string) => HTMLDivElement} createInstitutionPickerRow
 * @param {(select: HTMLSelectElement, options: Array<{ value: string, label: string }>, preferred: string) => void} fillSelectOptions
 * @returns {Promise<import("./generator-controls.js").GeneratorControl>}
 */
export async function createLibraryClassControl(field, labelId, createInstitutionPickerRow, fillSelectOptions) {
  const picker = document.createElement("div");
  picker.className = "generator-institution-picker generator-library-picker";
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

  /** @param {number} from */
  function appendLevels(from) {
    const path = libraryClassPath(shard, selected);
    for (let index = from; index < path.length; index += 1) {
      const options = shard.children.get(path[index].code);
      if (!options?.length) break;
      const select = document.createElement("select");
      const current = path[index + 1]?.code ?? "";
      fillSelectOptions(select, [
        { value: "", label: "停在当前类目" },
        ...options.map(({ code, name }) => ({ value: code, label: code + " - " + name })),
      ], current);
      select.disabled = disabled;
      const id = labelId + "-" + (index + 1);
      select.addEventListener("change", event => {
        selected = select.value || path[index].code;
        // 保留正在操作的菜单，单独重建它的后续层级。
        for (const row of [...rows.children].slice(index + 1)) row.remove();
        appendLevels(index + 1);
        event.stopPropagation();
        picker.dispatchEvent(new Event("change", { bubbles: true }));
      });
      rows.append(createInstitutionPickerRow(index === 0 ? "子类" : "细分 " + (index + 1), select, id));
    }
    const current = shard.classes.get(selected);
    status.textContent = current ? "当前类目  " + current.code + " · " + current.name : "";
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
      appendLevels(0);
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
  appendLevels(0);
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
