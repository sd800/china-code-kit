import { getFixedTelephoneOptions } from "./lazy-data-service.js";
import { fixedTelephoneLengthNote, getFixedTelephonePlan } from "./core/telephone-numbering.js";

/** @typedef {Awaited<ReturnType<typeof getFixedTelephoneOptions>>} AreaOptions */

/** @param {AreaOptions} areas */
export function fixedTelephoneProvinceOptions(areas) {
  // 特殊例外：沿用该中心局区号序列中的首次出现顺序，不按省级国标代码重排。
  // 归属以数据中的省级字段为准；历史“四川省 / 重庆市”仍属于四川省。
  return [...new Map(areas.map((area) => [area.province, area.provinceName]))]
    .map(([value, label]) => ({ value, label }));
}

/** @param {HTMLSelectElement} select @param {Array<{value: string, label: string}>} options @param {string} preferred */
function fill(select, options, preferred) {
  select.replaceChildren();
  const selected = options.some((option) => option.value === preferred) ? preferred : options[0]?.value;
  for (const item of options) {
    const option = document.createElement("option");
    option.value = item.value;
    option.textContent = item.label;
    option.selected = item.value === selected;
    select.append(option);
  }
}

/** @param {string} title @param {HTMLSelectElement} select @param {string} id */
function row(title, select, id) {
  const wrapper = document.createElement("div");
  wrapper.className = "generator-institution-row";
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = title;
  select.id = id;
  select.required = true;
  wrapper.append(label, select);
  return wrapper;
}

/**
 * 在一次中心局分片载入后同步筛选省份，不再为切省份发起额外请求。
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @param {typeof getFixedTelephoneOptions} [loadOptions]
 */
export async function createFixedTelephoneControl(field, labelId, loadOptions = getFixedTelephoneOptions) {
  const picker = document.createElement("div");
  picker.className = "generator-institution-picker generator-telephone-picker";
  picker.setAttribute("role", "group");
  picker.setAttribute("aria-labelledby", labelId);
  const province = document.createElement("select");
  const area = document.createElement("select");
  province.name = "telephoneProvince";
  area.name = field.id;
  const provinceRow = row("省级行政区", province, labelId + "-province");
  const areaRow = row(field.label, area, labelId + "-area");
  const note = document.createElement("small");
  note.className = "generator-telephone-note";
  note.id = labelId + "-length";
  note.setAttribute("aria-live", "polite");
  area.setAttribute("aria-describedby", note.id);
  areaRow.append(note);
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "generator-regenerate";
  retry.textContent = "重新载入区号";
  retry.hidden = true;
  picker.append(provinceRow, areaRow, retry);

  /** @type {Map<string, AreaOptions>} */
  const cache = new Map();
  /** @type {AreaOptions} */
  let areas = [];
  /** @type {Map<string, string>} */
  const provinceMemory = new Map();
  /** @type {Map<string, string>} */
  const areaMemory = new Map();
  let activeBucket = "";
  let requestedBucket = "";
  let loading = false;
  let failed = false;
  let externallyDisabled = false;
  let request = 0;
  const notify = () => picker.dispatchEvent(new Event("change", { bubbles: true }));
  const applyState = () => {
    province.disabled = externallyDisabled || loading || failed || province.options.length <= 1;
    area.disabled = externallyDisabled || loading || failed || area.options.length <= 1;
    picker.setAttribute("aria-busy", String(loading));
    retry.hidden = !failed;
    retry.disabled = externallyDisabled || loading;
  };
  const remember = () => {
    const previous = areas.find((option) => option.value === area.value);
    if (!activeBucket || !previous) return;
    provinceMemory.set(activeBucket, previous.province);
    areaMemory.set(activeBucket + ":" + previous.province, previous.value);
  };
  const filterAreas = (preferred = "") => {
    const filtered = areas.filter((option) => option.province === province.value);
    const active = filtered.find((option) => getFixedTelephonePlan(option.value)?.retired === false);
    fill(area, filtered, preferred || areaMemory.get(activeBucket + ":" + province.value) || active?.value || "");
    note.textContent = fixedTelephoneLengthNote(area.value);
    remember();
    applyState();
  };
  const load = async (/** @type {string} */ bucket, preferred = "") => {
    if (!bucket || (bucket === requestedBucket && !failed)) return;
    remember();
    requestedBucket = bucket;
    const token = ++request;
    loading = true;
    failed = false;
    applyState();
    try {
      const options = cache.get(bucket) ?? await loadOptions(bucket);
      cache.set(bucket, options);
      if (token !== request) return;
      if (!options.length) throw new Error("长途区号选项为空");
      areas = options;
      activeBucket = bucket;
      const preferredArea = areas.find((option) => option.value === preferred);
      fill(province, fixedTelephoneProvinceOptions(areas),
        preferredArea?.province || provinceMemory.get(bucket) || areas[0].province);
      loading = false;
      filterAreas(preferred);
    } catch {
      if (token !== request) return;
      cache.delete(bucket);
      loading = false;
      failed = true;
      note.textContent = "区号选项载入失败，请重试。";
      applyState();
    }
    notify();
  };
  province.addEventListener("change", () => {
    remember();
    filterAreas();
  });
  area.addEventListener("change", () => {
    remember();
    note.textContent = fixedTelephoneLengthNote(area.value);
  });
  retry.addEventListener("click", () => {
    void load(requestedBucket);
    notify();
  });
  await load(field.optionDefaultKey ?? "beijing", field.defaultValue);
  if (failed) throw new Error("固定电话选项载入失败");
  return {
    element: picker,
    getValue: () => loading || failed ? "" : area.value,
    isPending: () => !externallyDisabled && (loading || failed),
    setDisabled: (/** @type {boolean} */ disabled) => { externallyDisabled = disabled; applyState(); },
    updateOptions: (/** @type {Record<string, string>} */ values) => {
      const bucket = values[field.optionsFrom ?? "telephoneZone"] ?? "";
      // 失败时只由明确重试触发，避免 change 通知形成无限重试循环。
      if (bucket && bucket !== requestedBucket) void load(bucket);
    },
  };
}
