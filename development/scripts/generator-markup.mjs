import { installStaticDOM, escapeHtml } from "./static-dom.mjs";
import { createGeneratorControl, createGeneratorControlPlaceholder } from "../../assets/app/generator-controls.js";
import { getRegions } from "../../assets/app/data-service.js";
import { generatorFieldIsVisible } from "../../assets/app/core/generator-forms.js";
import { generatorIsRandomized } from "../../assets/app/core/generators.js";

const deferred = new Set(["region", "country", "country-alpha2", "country-alpha3", "industry", "film-country", "film-version", "plate-authority", "institution", "specialty", "court", "telephone-area", "mobile-network", "mobile-hlr", "library-class"]);
const compoundClasses = { "mobile-hlr": "mobile-hlr", "custom-select": "custom-select", randomizable: "randomizable", "custom-random": "custom-random", institution: "institution", specialty: "specialty", "library-class": "specialty", court: "court", "telephone-area": "telephone" };
installStaticDOM();

export async function createGeneratorMarkup(definition) {
  const fields = definition.fields;
  const values = Object.fromEntries(fields.map(field => [field.id, field.defaultValue]));
  const randomized = generatorIsRandomized(definition, values);
  const rows = [];
  for (const field of fields) {
    const visible = generatorFieldIsVisible(field, values);
    const labelId = "generator-label-" + field.id;
    const lazy = deferred.has(field.type);
    const regions = field.type === "region" ? await getRegions(field.defaultValue) : field.type === "institution" ? await getRegions() : null;
    const control = field.type === "library-class"
      ? createGeneratorControlPlaceholder(field, labelId)
      : await createGeneratorControl(field, regions, labelId);
    // 使用真实默认选项/布局，数据库下拉只保留选中项，不把整个表嵌入 HTML。
    if (visible) control.updateOptions?.(values);
    if (lazy) {
      for (const select of control.element.tagName === "SELECT" ? [control.element] : control.element.querySelectorAll("select")) {
        const selected = select.selectedOptions[0];
        select.replaceChildren(...(selected ? [selected] : []));
      }
      control.setDisabled(true);
    } else control.setDisabled(!visible);
    control.element.dataset.generatorControl = "";
    const extra = compoundClasses[field.type] ? " generator-field-" + compoundClasses[field.type] : "";
    rows.push('<div class="generator-field' + extra + '" data-generator-field="' + field.id + '" data-control-type="' + field.type + '"' + (visible ? "" : " hidden") + '><span class="generator-field-label" id="' + labelId + '">' + escapeHtml(field.label) + '</span>' + control.element.outerHTML + (field.hint ? "<small>" + escapeHtml(field.hint) + "</small>" : "") + "</div>");
  }
  const fieldless = !fields.length && randomized;
  const label = fieldless ? "随机生成 5 个" : randomized ? "按上述字段生成 5 个" : "生成结果";
  const outputLines = definition.id === "telephone-number" ? "<code>—</code><code>—</code>" : "<code>—</code>";
  const outputs = Array.from({ length: randomized ? 5 : 1 }, () => '<li class="generator-output-placeholder"><div class="generator-output-numbers">' + outputLines + '</div><button class="generator-copy" type="button" disabled>复制</button></li>').join("");
  return '<article class="generator-page" data-static-generator><form class="generator-form' + (fieldless ? " generator-form-button-only" : "") + '" autocomplete="off">' +
    (fields.length ? '<div class="generator-form-heading"><h3>填写编码字段</h3><p>' + (randomized ? "有意义的字段由你填写；流水号、序列号等无直接意义的字段由浏览器本地随机生成。" : "填写有意义的编码字段后生成唯一结果。") + '</p></div><div class="generator-field-grid">' + rows.join("") + "</div>" : "") +
    '<button class="generator-submit" type="submit" disabled>' + label + '</button><p class="generator-startup-status visually-hidden" role="status">正在准备交互…</p></form>' +
    '<div class="generator-result-heading"><h3>生成结果</h3><button class="generator-regenerate" type="button" disabled' + (!randomized || fieldless ? " hidden" : "") + '>重新随机流水号</button></div><ol class="generator-output-list">' + outputs + '</ol></article>';
}
