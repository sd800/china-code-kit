import {
  beginRegionInitialization,
  getCodebooks,
  getCountry,
  getCountryAlpha2,
  getCountryAlpha2Options,
  getCountryAlpha3Options,
  getCountryOptions,
  getCourt,
  getCourtOptions,
  getCourtRouteOptions,
  getEducationInstitution,
  getEducationInstitutionOptions,
  getFilmCountryOptions,
  getFilmCodebooks,
  getFilmVersionOptions,
  getGraduateDiscipline,
  getGraduateDisciplineOptions,
  getIndustryOptions,
  getMobileHlr,
  getMobileHlrCityOptions,
  getMobileHlrOptions,
  getMobileHlrProvinceOptions,
  getMobileNetwork,
  getMobileNetworkOptions,
  getRegions,
  getTelephoneArea,
  getUndergraduateMajor,
  getUndergraduateMajorOptions,
  getVocationalMajor,
  getVocationalMajorOptions,
  getVehiclePlateProfile,
  warmDataService,
} from "./lazy-data-service.js";
import { PROVINCE_CODES } from "./core/provinces.js";
import { libraryClassLevelLabel } from "./core/library-classification-groups.js";
import { isOrdinaryMobileHlr } from "./core/telephone-services.js";
/** @typedef {import("./core/types.js").EducationInstitutionResult} EducationInstitutionResult */

/**
 * @param {string} labelText
 * @param {HTMLSelectElement} select
 * @param {string} controlId
 */
function createInstitutionPickerRow(labelText, select, controlId) {
  const row = document.createElement("div");
  row.className = "generator-institution-row";
  const label = document.createElement("label");
  label.htmlFor = controlId;
  label.textContent = labelText;
  select.id = controlId;
  select.removeAttribute("aria-label");
  select.removeAttribute("aria-labelledby");
  row.append(label, select);
  return row;
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @returns {GeneratorControl}
 */
export function createGeneratorControlPlaceholder(field, labelId) {
  const createSelect = (value = "") => {
    const select = document.createElement("select");
    select.disabled = true;
    select.setAttribute("aria-labelledby", labelId);
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
    return select;
  };
  /** @type {HTMLElement} */
  let element;
  if (field.type === "region") {
    const picker = document.createElement("div");
    picker.className = "generator-region-picker generator-control-loading";
    if (field.regionFormat === "prefix2") picker.classList.add("generator-region-picker-single");
    const code = field.defaultValue.length === 2 ? field.defaultValue + "0000" : field.defaultValue;
    picker.append(createSelect(code.slice(0, 2)));
    if (field.regionFormat !== "prefix2") picker.append(createSelect(code.slice(0, 4)));
    if (field.regionFormat === "full" || !field.regionFormat) picker.append(createSelect(code));
    element = picker;
  } else if (field.type === "telephone-area") {
    const picker = document.createElement("div");
    picker.className = "generator-institution-picker generator-telephone-picker generator-control-loading";
    const province = createSelect();
    if (province.firstElementChild) province.firstElementChild.textContent = "北京市";
    const area = createSelect(field.defaultValue);
    if (area.firstElementChild) area.firstElementChild.textContent = "010 - 北京市";
    const areaRow = createInstitutionPickerRow(field.label, area, labelId + "-area");
    const note = document.createElement("small");
    note.className = "generator-telephone-note";
    note.textContent = "本地用户号码固定为 8 位，由区号确定。";
    areaRow.append(note);
    picker.append(createInstitutionPickerRow("省级行政区", province, labelId + "-province"), areaRow);
    element = picker;
  } else if (field.type === "institution") {
    const picker = document.createElement("div");
    picker.className = "generator-institution-picker generator-control-loading";
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-labelledby", labelId);
    picker.append(
      createInstitutionPickerRow("省级行政区", createSelect("正在载入…"), labelId + "-province"),
      createInstitutionPickerRow("学校（机构）类别", createSelect("正在载入…"), labelId + "-classification"),
      createInstitutionPickerRow("所在地", createSelect("正在载入…"), labelId + "-location"),
      createInstitutionPickerRow(field.label, createSelect("正在载入…"), labelId + "-institution"),
    );
    element = picker;
  } else if (field.type === "specialty") {
    const picker = document.createElement("div");
    picker.className = "generator-specialty-picker generator-specialty-picker-" + field.specialtyKind + " generator-control-loading";
    const labels = field.specialtyKind === "vocational"
      ? ["教育层次", "专业大类", "专业类", "专业"]
      : field.specialtyKind === "graduate"
        ? ["学科门类", "目录类别", "学科专业"]
        : ["学科门类", "专业类", "专业"];
    picker.append(...labels.map((text, index) => createInstitutionPickerRow(
      text,
      createSelect(index === labels.length - 1 ? field.defaultValue : "正在载入…"),
      `${labelId}-${index}`,
    )));
    element = picker;
  } else if (field.type === "library-class") {
    const picker = document.createElement("div");
    picker.className = "generator-institution-picker generator-control-loading";
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-labelledby", labelId);
    const next = createSelect();
    if (next.firstElementChild) next.firstElementChild.textContent = "正在载入类目…";
    picker.append(createInstitutionPickerRow(libraryClassLevelLabel(3), next, labelId + "-3"));
    element = picker;
  } else if (field.type === "court") {
    const picker = document.createElement("div");
    picker.className = "generator-court-picker generator-control-loading";
    picker.append(
      createInstitutionPickerRow(
        "法院所属省级单位或系统",
        createSelect(field.defaultValue === "最高法" ? "最高法" : field.defaultValue[0]),
        labelId + "-route",
      ),
      createInstitutionPickerRow("案件承办法院", createSelect(field.defaultValue), labelId + "-court"),
    );
    element = picker;
  } else if (field.type === "mobile-hlr") {
    const picker = document.createElement("div");
    picker.className = "generator-mobile-hlr-picker generator-control-loading";
    const top = document.createElement("div");
    top.className = "generator-mobile-hlr-top";
    const toggle = document.createElement("label");
    toggle.className = "generator-hlr-manual-toggle";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.disabled = true;
    const toggleText = document.createElement("span");
    toggleText.textContent = "手动输入";
    toggle.append(checkbox, toggleText);
    top.append(createSelect(), toggle);
    const panels = document.createElement("div");
    panels.className = "generator-hlr-panels";
    const automatic = document.createElement("div");
    automatic.className = "generator-hlr-automatic";
    automatic.append(createSelect(), createSelect(field.defaultValue));
    panels.append(automatic);
    picker.append(top, panels);
    element = picker;
  } else {
    const select = createSelect(field.defaultValue);
    select.classList.add("generator-control-loading");
    element = select;
  }
  return {
    element,
    getValue: () => field.defaultValue,
    setDisabled: () => {},
  };
}

/** @param {HTMLOListElement} outputList @param {number} count */
export function renderGeneratorOutputPlaceholders(outputList, count) {
  outputList.replaceChildren();
  for (let index = 0; index < count; index += 1) {
    const item = document.createElement("li");
    item.className = "generator-output-placeholder";
    const code = document.createElement("code");
    code.textContent = "正在准备…";
    const copy = document.createElement("button");
    copy.className = "generator-copy";
    copy.type = "button";
    copy.textContent = "复制";
    copy.disabled = true;
    item.append(code, copy);
    outputList.append(item);
  }
}

/**
 * @typedef GeneratorControl
 * @property {HTMLElement} element
 * @property {() => string} getValue
 * @property {() => boolean} [isPending]
 * @property {() => string | (() => string)} [getGenerationValue]
 * @property {(disabled: boolean) => void} setDisabled
 * @property {(values: Record<string, string>) => void} [updateOptions]
 * @property {(minimumYear: number, maximumYear: number) => void} [setDateRange]
 */

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {Awaited<ReturnType<typeof getRegions>> | null} regions
 * @param {string} labelId
 * @returns {Promise<GeneratorControl>}
 */
export async function createGeneratorControl(field, regions, labelId) {
  if (field.type === "region" && regions) return createRegionControl(field, regions, labelId);
  if (field.type === "date") return createDateControl(field, labelId);
  if (field.type === "country") return createCountryControl(field, labelId);
  if (field.type === "country-alpha2") return createLoadedSelectControl(field, labelId, getCountryAlpha2Options());
  if (field.type === "country-alpha3") return createLoadedSelectControl(field, labelId, getCountryAlpha3Options({ includeHmt: true }));
  if (field.type === "industry") return createLoadedSelectControl(field, labelId, getIndustryOptions());
  if (field.type === "film-country") return createLoadedSelectControl(field, labelId, getFilmCountryOptions());
  if (field.type === "film-version") return createLoadedSelectControl(field, labelId, getFilmVersionOptions());
  if (field.type === "plate-authority") return createPlateAuthorityControl(field, labelId);
  if (field.type === "institution" && regions) return createInstitutionControl(field, regions, labelId);
  if (field.type === "specialty") return createSpecialtyControl(field, labelId);
  if (field.type === "library-class") {
    const { createLibraryClassControl } = await import("./generator-library-class.js");
    return createLibraryClassControl(field, labelId, createInstitutionPickerRow, fillSelectOptions);
  }
  if (field.type === "court") return createCourtControl(field, labelId);
  if (field.type === "telephone-area") {
    const { createFixedTelephoneControl } = await import("./generator-telephone.js");
    return createFixedTelephoneControl(field, labelId);
  }
  if (field.type === "mobile-network") return createDependentTelephoneSelect(field, labelId, getMobileNetworkOptions);
  if (field.type === "mobile-hlr") return createMobileHlrControl(field, labelId);
  if (field.type === "radio") return createRadioControl(field, labelId);
  if (field.type === "checkbox") return createCheckboxControl(field, labelId);
  if (field.type === "randomizable") return createRandomizableControl(field, labelId);
  if (field.type === "custom-random") return createCustomRandomControl(field, labelId);
  if (field.type === "custom-select") return createCustomSelectControl(field, labelId);
  if (field.type === "select") {
    const select = document.createElement("select");
    select.name = field.id;
    select.required = true;
    select.setAttribute("aria-labelledby", labelId);
    let externallyDisabled = false;
    const applyDisabled = () => { select.disabled = externallyDisabled || select.options.length <= 1; };
    /** @param {Array<{ value: string, label: string }>} options @param {string} preferred */
    const fillOptions = (options, preferred) => {
      select.replaceChildren();
      const selectedValue = options.some((option) => option.value === preferred) ? preferred : options[0]?.value ?? "";
      for (const option of options) {
        const item = document.createElement("option");
        item.value = option.value;
        item.textContent = option.label;
        item.selected = option.value === selectedValue;
        select.append(item);
      }
      applyDisabled();
    };
    fillOptions(field.options ?? [], field.defaultValue);
    return {
      element: select,
      getValue: () => select.value,
      setDisabled: (disabled) => { externallyDisabled = disabled; applyDisabled(); },
      updateOptions: field.optionsFrom && field.optionsBy
        ? (values) => {
            const group = values[field.optionsFrom ?? ""];
            if (select.dataset.optionGroup === group) return;
            fillOptions(field.optionsBy?.[group] ?? [], select.value || field.defaultValue);
            select.dataset.optionGroup = group;
          }
        : undefined,
    };
  }
  const fieldInput = document.createElement("input");
  fieldInput.name = field.id;
  fieldInput.type = field.type;
  fieldInput.value = field.defaultValue;
  fieldInput.required = true;
  fieldInput.autocomplete = "off";
  fieldInput.spellcheck = false;
  fieldInput.setAttribute("aria-labelledby", labelId);
  if (field.inputMode) fieldInput.inputMode = field.inputMode;
  if (field.pattern) fieldInput.pattern = field.pattern;
  if (field.maxLength) fieldInput.maxLength = field.maxLength;
  if (field.placeholder) fieldInput.placeholder = field.placeholder;
  if (field.type === "text") {
    fieldInput.addEventListener("input", () => {
      const normalized = fieldInput.value.normalize("NFKC").toUpperCase();
      if (normalized !== fieldInput.value) fieldInput.value = normalized;
    });
  }
  if (field.type === "number") {
    if (field.min !== undefined) fieldInput.min = String(field.min);
    if (field.max !== undefined) fieldInput.max = String(field.max);
    fieldInput.step = "1";
  }
  if (field.validate) {
    const updateValidity = () => fieldInput.setCustomValidity(field.validate?.(fieldInput.value) ?? "");
    fieldInput.addEventListener("input", updateValidity);
    updateValidity();
  }
  return {
    element: fieldInput,
    getValue: () => fieldInput.value,
    setDisabled: (disabled) => { fieldInput.disabled = disabled; },
  };
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @returns {GeneratorControl}
 */
function createRandomizableControl(field, labelId) {
  const control = document.createElement("div");
  control.className = "generator-randomizable-input";
  control.setAttribute("role", "group");
  control.setAttribute("aria-labelledby", labelId);
  const fieldInput = document.createElement("input");
  fieldInput.name = field.id;
  fieldInput.type = field.inputType ?? "text";
  fieldInput.value = field.defaultValue;
  fieldInput.required = true;
  fieldInput.autocomplete = "off";
  fieldInput.spellcheck = false;
  if (field.inputMode) fieldInput.inputMode = field.inputMode;
  if (field.pattern) fieldInput.pattern = field.pattern;
  if (field.maxLength) fieldInput.maxLength = field.maxLength;
  if (field.placeholder) fieldInput.placeholder = field.placeholder;
  if (field.min !== undefined) fieldInput.min = String(field.min);
  if (field.max !== undefined) fieldInput.max = String(field.max);
  if (fieldInput.type === "number") fieldInput.step = "1";
  if (fieldInput.type === "text") {
    fieldInput.addEventListener("input", () => {
      fieldInput.value = fieldInput.value.normalize("NFKC").toUpperCase();
    });
  }
  const randomLabel = document.createElement("label");
  randomLabel.className = "generator-random-toggle";
  const randomToggle = document.createElement("input");
  randomToggle.type = "checkbox";
  const randomText = document.createElement("span");
  randomText.textContent = "随机生成";
  randomLabel.append(randomToggle, randomText);
  control.append(fieldInput, randomLabel);
  let externallyDisabled = false;
  const applyState = () => {
    const random = randomToggle.checked;
    fieldInput.disabled = externallyDisabled || random;
    fieldInput.required = !externallyDisabled && !random;
    randomToggle.disabled = externallyDisabled;
    control.classList.toggle("is-random", random);
  };
  randomToggle.addEventListener("change", applyState);
  applyState();
  return {
    element: control,
    getValue: () => randomToggle.checked ? "__RANDOM__" : fieldInput.value,
    setDisabled: (disabled) => { externallyDisabled = disabled; applyState(); },
  };
}

/**
 * 默认使用随机值；只有用户主动勾选“自定义”后才显示并启用输入框。
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @returns {GeneratorControl}
 */
function createCustomRandomControl(field, labelId) {
  const control = document.createElement("div");
  control.className = "generator-custom-random";
  control.setAttribute("role", "group");
  control.setAttribute("aria-labelledby", labelId);

  const toggleLabel = document.createElement("label");
  toggleLabel.className = "generator-custom-random-toggle";
  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  const toggleText = document.createElement("span");
  toggleText.textContent = "自定义";
  toggleLabel.append(toggle, toggleText);

  const inputPanel = document.createElement("div");
  inputPanel.className = "generator-custom-random-panel";
  inputPanel.hidden = true;
  const fieldInput = document.createElement("input");
  fieldInput.name = field.id;
  fieldInput.type = field.inputType ?? "text";
  fieldInput.value = field.customValue ?? "";
  fieldInput.autocomplete = "off";
  fieldInput.spellcheck = false;
  if (field.pattern) fieldInput.pattern = field.pattern;
  if (field.maxLength) fieldInput.maxLength = field.maxLength;
  if (field.inputMode) fieldInput.inputMode = field.inputMode;
  fieldInput.addEventListener("input", () => {
    fieldInput.value = fieldInput.value.normalize("NFKC").toUpperCase();
  });
  inputPanel.append(fieldInput);
  if (field.rangeHint) {
    const hint = document.createElement("small");
    hint.textContent = field.rangeHint;
    inputPanel.append(hint);
  }
  control.append(toggleLabel, inputPanel);

  let externallyDisabled = false;
  const applyState = () => {
    const custom = toggle.checked;
    toggle.disabled = externallyDisabled;
    fieldInput.disabled = externallyDisabled || !custom;
    fieldInput.required = !externallyDisabled && custom;
    inputPanel.hidden = !custom;
    control.classList.toggle("is-custom", custom);
  };
  toggle.addEventListener("change", applyState);
  applyState();
  return {
    element: control,
    getValue: () => toggle.checked ? fieldInput.value : "__RANDOM__",
    setDisabled: (disabled) => { externallyDisabled = disabled; applyState(); },
  };
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @returns {GeneratorControl}
 */
function createCheckboxControl(field, labelId) {
  const option = document.createElement("label");
  option.className = "generator-checkbox-option";
  option.setAttribute("aria-labelledby", labelId);
  const input = document.createElement("input");
  input.type = "checkbox";
  input.name = field.id;
  input.checked = field.defaultValue === "true";
  const text = document.createElement("span");
  text.textContent = field.controlLabel ?? "允许";
  option.append(input, text);
  return {
    element: option,
    getValue: () => input.checked ? "true" : "",
    setDisabled: (disabled) => {
      input.disabled = disabled;
      option.classList.toggle("is-disabled", disabled);
    },
  };
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @returns {GeneratorControl}
 */
function createCustomSelectControl(field, labelId) {
  const control = document.createElement("div");
  control.className = "generator-custom-select";
  control.setAttribute("role", "group");
  control.setAttribute("aria-labelledby", labelId);
  const top = document.createElement("div");
  top.className = "generator-custom-select-top";
  const select = document.createElement("select");
  select.name = field.id;
  select.required = true;
  select.setAttribute("aria-label", "预设案件类型");
  /** @param {Array<{ value: string, label: string }>} options @param {string} [preferred] */
  const fillPresetOptions = (options, preferred = "") => {
    const current = options.some((option) => option.value === preferred) ? preferred
      : options.some((option) => option.value === field.defaultValue) ? field.defaultValue
        : options[0]?.value ?? "";
    fillSelectOptions(select, options, current);
  };
  fillPresetOptions(field.options ?? [], field.defaultValue);
  const customLabel = document.createElement("label");
  customLabel.className = "generator-custom-select-toggle";
  const customToggle = document.createElement("input");
  customToggle.type = "checkbox";
  const customText = document.createElement("span");
  customText.textContent = "自定义";
  customLabel.append(customToggle, customText);
  top.append(select, customLabel);
  const customInput = document.createElement("input");
  customInput.type = "text";
  customInput.name = field.id;
  customInput.autocomplete = "off";
  customInput.spellcheck = false;
  customInput.hidden = true;
  customInput.setAttribute("aria-label", "自定义案件类型");
  control.append(top, customInput);
  let externallyDisabled = false;
  const applyState = () => {
    const custom = customToggle.checked;
    select.disabled = externallyDisabled || custom;
    customInput.disabled = externallyDisabled || !custom;
    customInput.hidden = !custom;
  };
  customToggle.addEventListener("change", applyState);
  applyState();
  return {
    element: control,
    getValue: () => customToggle.checked ? customInput.value : select.value,
    setDisabled: (disabled) => { externallyDisabled = disabled; applyState(); },
    updateOptions: (values) => {
      if (!field.optionsFrom || !field.optionsBy) return;
      const options = field.optionsBy[values[field.optionsFrom]] ?? [];
      fillPresetOptions(options, select.value);
      applyState();
    },
  };
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @returns {GeneratorControl}
 */
function createRadioControl(field, labelId) {
  const group = document.createElement("div");
  group.className = "generator-radio-group";
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-labelledby", labelId);
  const options = field.options ?? [];
  const permanentlyDisabled = new Set(field.disabledValues ?? []);
  const selectedValue = options.some((option) => option.value === field.defaultValue) ? field.defaultValue : options[0]?.value ?? "";
  const entries = options.map((option) => {
    const optionLabel = document.createElement("label");
    optionLabel.className = "generator-radio-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = field.id;
    input.value = option.value;
    input.checked = option.value === selectedValue;
    input.required = true;
    const frozen = permanentlyDisabled.has(option.value);
    input.disabled = frozen;
    optionLabel.classList.toggle("is-disabled", frozen);
    optionLabel.setAttribute("aria-disabled", String(frozen));
    const text = document.createElement("span");
    text.textContent = option.label;
    optionLabel.append(input, text);
    group.append(optionLabel);
    return { input, optionLabel, frozen };
  });
  return {
    element: group,
    getValue: () => entries.find(({ input }) => input.checked)?.input.value ?? "",
    setDisabled: (disabled) => {
      for (const entry of entries) {
        entry.input.disabled = disabled || entry.frozen;
        entry.optionLabel.classList.toggle("is-disabled", disabled || entry.frozen);
        entry.optionLabel.setAttribute("aria-disabled", String(disabled || entry.frozen));
      }
    },
  };
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @returns {Promise<GeneratorControl>}
 */
async function createMobileHlrControl(field, labelId) {
  const picker = document.createElement("div");
  picker.className = "generator-mobile-hlr-picker";
  picker.setAttribute("role", "group");
  picker.setAttribute("aria-labelledby", labelId);
  const top = document.createElement("div");
  top.className = "generator-mobile-hlr-top";
  const province = document.createElement("select");
  province.required = true;
  province.setAttribute("aria-label", "省级行政区");
  const manualLabel = document.createElement("label");
  manualLabel.className = "generator-hlr-manual-toggle";
  const manualToggle = document.createElement("input");
  manualToggle.type = "checkbox";
  const manualText = document.createElement("span");
  manualText.textContent = "手动输入";
  manualLabel.append(manualToggle, manualText);
  top.append(province, manualLabel);

  const city = document.createElement("select");
  city.required = true;
  city.setAttribute("aria-label", "城市");
  const hlr = document.createElement("select");
  hlr.required = true;
  hlr.setAttribute("aria-label", "HLR 识别号");

  const manualPanel = document.createElement("div");
  manualPanel.className = "generator-hlr-manual";
  manualPanel.hidden = true;
  manualPanel.setAttribute("aria-hidden", "true");
  const manualInput = document.createElement("input");
  manualInput.type = "text";
  manualInput.inputMode = "numeric";
  manualInput.pattern = "[0-9]{4}";
  manualInput.maxLength = 4;
  manualInput.value = "0001";
  manualInput.required = true;
  manualInput.setAttribute("aria-label", "手动输入 HLR 识别号");
  const lookup = document.createElement("button");
  lookup.type = "button";
  lookup.textContent = "查询归属地";
  const range = document.createElement("small");
  range.textContent = "数字范围：0000–9999";
  const lookupResult = document.createElement("p");
  lookupResult.className = "generator-hlr-lookup-result";
  lookupResult.setAttribute("aria-live", "polite");
  const manualInputArea = document.createElement("div");
  manualInputArea.className = "generator-hlr-manual-input";
  manualInputArea.append(manualInput, range);
  manualPanel.append(manualInputArea, lookup, lookupResult);
  const panels = document.createElement("div");
  panels.className = "generator-hlr-panels";
  const automaticPanel = document.createElement("div");
  automaticPanel.className = "generator-hlr-automatic";
  automaticPanel.append(city, hlr);
  panels.append(automaticPanel, manualPanel);
  picker.append(top, panels);

  let activeNetwork = "";
  let loadedNetwork = "";
  let requestedNetwork = "";
  let externallyDisabled = false;
  let loading = false;
  let request = 0;
  let rememberedProvince = "";
  const applyState = () => {
    const manual = manualToggle.checked;
    automaticPanel.hidden = manual;
    manualPanel.hidden = !manual;
    automaticPanel.setAttribute("aria-hidden", String(manual));
    manualPanel.setAttribute("aria-hidden", String(!manual));
    city.hidden = city.dataset.direct === "true";
    province.required = !manual;
    province.disabled = externallyDisabled || loading || manual;
    city.disabled = externallyDisabled || loading || manual || city.hidden;
    hlr.disabled = externallyDisabled || loading || manual || hlr.options.length === 0;
    manualInput.disabled = externallyDisabled || !manual;
    const ordinaryHlr = isOrdinaryMobileHlr(activeNetwork, manualInput.value);
    manualInput.setCustomValidity(activeNetwork === "134" && manualInput.value.startsWith("9")
      ? "1349 属于卫星移动通信号段。" : "");
    lookup.disabled = externallyDisabled || !manual || !ordinaryHlr;
  };
  const loadCities = async (/** @type {string} */ networkCode, preferredProvince = "", preferredCity = "", preferredHlr = "") => {
    const currentRequest = ++request;
    loading = true;
    applyState();
    const provinces = await getMobileHlrProvinceOptions(networkCode);
    if (currentRequest !== request) return;
    fillSelectOptions(province, provinces, preferredProvince || province.value);
    const cities = await getMobileHlrCityOptions(networkCode, province.value);
    if (currentRequest !== request) return;
    fillSelectOptions(city, cities, preferredCity || city.value);
    city.dataset.direct = String(cities.length === 1 && cities[0]?.value === province.value);
    const options = await getMobileHlrOptions(networkCode, province.value, city.value);
    if (currentRequest !== request) return;
    fillSelectOptions(hlr, options, preferredHlr || hlr.value || field.defaultValue);
    loadedNetwork = networkCode;
    loading = false;
    applyState();
    picker.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const loadNetwork = async (/** @type {string} */ networkCode, preferredHlr = "") => {
    if (!networkCode || (networkCode === requestedNetwork && loading && !preferredHlr) || (networkCode === loadedNetwork && !loading && !preferredHlr)) return;
    requestedNetwork = networkCode;
    activeNetwork = networkCode;
    let preferredProvince = "";
    let preferredCity = "";
    if (preferredHlr) {
      const result = await getMobileHlr(`${networkCode}${preferredHlr}`);
      if (result.known) [preferredProvince, preferredCity = preferredProvince] = result.region.split(" / ");
    }
    await loadCities(networkCode, preferredProvince, preferredCity, preferredHlr).catch(error => { requestedNetwork = ""; throw error; });
  };
  province.addEventListener("change", () => { void retryControlLoad(picker, () => loadCities(activeNetwork, province.value)); });
  city.addEventListener("change", () => { void retryControlLoad(picker, () => loadCities(activeNetwork, province.value, city.value)); });
  manualToggle.addEventListener("change", () => {
    lookupResult.textContent = "";
    if (manualToggle.checked) {
      rememberedProvince = province.value;
      province.querySelector("[data-hlr-manual-blank]")?.remove();
      const blank = document.createElement("option");
      blank.value = "";
      blank.textContent = "";
      blank.dataset.hlrManualBlank = "";
      province.append(blank);
      province.value = "";
    } else {
      province.querySelector("[data-hlr-manual-blank]")?.remove();
      if ([...province.options].some((option) => option.value === rememberedProvince)) province.value = rememberedProvince;
      if (activeNetwork !== loadedNetwork) void retryControlLoad(picker, () => loadNetwork(activeNetwork));
    }
    applyState();
  });
  manualInput.addEventListener("input", () => {
    manualInput.value = manualInput.value.normalize("NFKC").replace(/\D/g, "").slice(0, 4);
    lookupResult.textContent = "";
    applyState();
  });
  lookup.addEventListener("click", async () => {
    if (manualInput.value.length !== 4 || !activeNetwork) return;
    lookup.disabled = true;
    lookupResult.textContent = "正在查询…";
    const answer = await getMobileHlr(`${activeNetwork}${manualInput.value}`);
    lookupResult.textContent = answer.known ? answer.region : "未收录该 HLR 识别号的归属地";
    applyState();
  });
  await loadNetwork(field.optionDefaultKey ?? "", field.defaultValue);
  return {
    element: picker,
    isPending: () => !externallyDisabled && loading,
    getValue: () => manualToggle.checked ? manualInput.value : hlr.value,
    setDisabled: (disabled) => { externallyDisabled = disabled; applyState(); },
    updateOptions: (values) => {
      const networkCode = values[field.optionsFrom ?? ""] ?? "";
      activeNetwork = networkCode;
      if (manualToggle.checked) applyState();
      else void retryControlLoad(picker, () => loadNetwork(networkCode));
    },
  };
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @param {(key: string) => Promise<Array<{ value: string, label: string }>>} loadOptions
 * @returns {Promise<GeneratorControl>}
 */
async function createDependentTelephoneSelect(field, labelId, loadOptions) {
  const select = document.createElement("select");
  select.name = field.id;
  select.required = true;
  select.setAttribute("aria-labelledby", labelId);
  let activeKey = "";
  let requestedKey = "";
  let externallyDisabled = false;
  let loading = false;
  let frozen = false;
  let request = 0;
  const applyDisabled = () => { select.disabled = externallyDisabled || loading || frozen || select.options.length === 0; };
  const load = async (/** @type {string} */ key, preferred = "") => {
    if (!key || key === requestedKey || (key === activeKey && !loading)) return;
    requestedKey = key;
    const currentRequest = ++request;
    const directOptions = field.directOptionsBy?.[key];
    loading = !directOptions;
    frozen = false;
    applyDisabled();
    const options = directOptions ?? await loadOptions(key).catch(error => { requestedKey = ""; throw error; });
    if (currentRequest !== request) return;
    const previousValue = select.value;
    fillSelectOptions(select, options, preferred || select.value || field.defaultValue);
    activeKey = key;
    loading = false;
    frozen = Boolean(directOptions?.length === 1);
    applyDisabled();
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };
  await load(field.optionDefaultKey ?? "", field.defaultValue);
  return {
    element: select,
    isPending: () => !externallyDisabled && loading,
    getValue: () => select.value,
    setDisabled: (disabled) => { externallyDisabled = disabled; applyDisabled(); },
    updateOptions: (values) => { void retryControlLoad(select, () => load(values[field.optionsFrom ?? ""] ?? "")); },
  };
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {string} labelId
 * @param {Promise<Array<{ value: string, label: string }>>} optionPromise
 * @returns {Promise<GeneratorControl>}
 */
async function createLoadedSelectControl(field, labelId, optionPromise) {
  const select = document.createElement("select");
  select.name = field.id;
  select.required = true;
  select.setAttribute("aria-labelledby", labelId);
  fillSelectOptions(select, await optionPromise, field.defaultValue);
  return {
    element: select,
    getValue: () => select.value,
    setDisabled: (disabled) => { select.disabled = disabled; },
  };
}

/** @param {import("./core/generator-forms.js").GeneratorField} field @param {string} labelId @returns {Promise<GeneratorControl>} */
async function createPlateAuthorityControl(field, labelId) {
  const { fixedVehiclePlateAuthority, vehiclePlateAuthorityLabel } = await import("./core/vehicle-plates.js");
  const select = document.createElement("select");
  select.name = field.id;
  select.required = true;
  select.setAttribute("aria-labelledby", labelId);
  const { plateAuthorities } = await getCodebooks();
  let activeKey = "";
  let externallyDisabled = false;
  let frozen = false;
  const applyState = () => { select.disabled = externallyDisabled || frozen || select.options.length === 0; };
  /** @param {Record<string, string>} values */
  const updateOptions = (values) => {
    const province = values[field.optionsFrom ?? "province"] ?? "京";
    const category = values[field.categoryFrom ?? "plateCategory"] ?? "small-car";
    const key = `${province}:${category}`;
    if (key === activeKey) return;
    const fixed = fixedVehiclePlateAuthority(province, category);
    const options = fixed ? [fixed] : [...plateAuthorities]
      .filter(([code]) => code.startsWith(province))
      .map(([code, name]) => {
        const authority = code.slice(province.length);
        return { value: authority, label: vehiclePlateAuthorityLabel(province, authority, name) };
      });
    fillSelectOptions(select, options, select.value || field.defaultValue);
    frozen = Boolean(fixed) || options.length === 1;
    activeKey = key;
    applyState();
  };
  updateOptions({ [field.optionsFrom ?? "province"]: "京", [field.categoryFrom ?? "plateCategory"]: "small-car" });
  return {
    element: select,
    getValue: () => select.value,
    setDisabled: (disabled) => { externallyDisabled = disabled; applyState(); },
    updateOptions,
  };
}

/**
 * @param {HTMLSelectElement} select
 * @param {Array<{ value: string, label: string }>} options
 * @param {string} preferred
 */
function fillSelectOptions(select, options, preferred) {
  select.replaceChildren();
  const selectedValue = options.some((option) => option.value === preferred) ? preferred : options[0]?.value ?? "";
  for (const option of options) {
    const item = document.createElement("option");
    item.value = option.value;
    item.textContent = option.label;
    item.selected = option.value === selectedValue;
    select.append(item);
  }
}


/** @param {import("./core/generator-forms.js").GeneratorField} field @param {string} labelId @returns {GeneratorControl} */
function createDateControl(field, labelId) {
  const picker = document.createElement("div");
  picker.className = "generator-date-picker";
  picker.lang = "zh-CN";
  picker.setAttribute("role", "group");
  picker.setAttribute("aria-labelledby", labelId);
  const year = document.createElement("select");
  const month = document.createElement("select");
  const day = document.createElement("select");
  const separators = [document.createElement("span"), document.createElement("span")];
  separators.forEach((separator) => {
    separator.textContent = "-";
    separator.setAttribute("aria-hidden", "true");
  });
  year.setAttribute("aria-label", "年");
  month.setAttribute("aria-label", "月");
  day.setAttribute("aria-label", "日");
  year.title = "年";
  month.title = "月";
  day.title = "日";
  for (const select of [year, month, day]) select.required = true;
  picker.append(year, separators[0], month, separators[1], day);

  const [defaultYear = "1990", defaultMonth = "01", defaultDay = "01"] = field.defaultValue.split("-");
  let minimumYear = field.min ?? 1800;
  let maximumYear = field.max ?? 2099;
  let externallyDisabled = false;
  /** @param {string} preferred */
  const rebuildYears = (preferred) => {
    const options = Array.from({ length: maximumYear - minimumYear + 1 }, (_, index) => {
      const value = String(maximumYear - index);
      return { value, label: value };
    });
    fillSelectOptions(year, options, preferred);
  };
  fillSelectOptions(month, Array.from({ length: 12 }, (_, index) => {
    const value = String(index + 1).padStart(2, "0");
    return { value, label: value };
  }), defaultMonth);
  /** @param {string} preferred */
  const rebuildDays = (preferred) => {
    const count = new Date(Number(year.value), Number(month.value), 0).getDate();
    fillSelectOptions(day, Array.from({ length: count }, (_, index) => {
      const value = String(index + 1).padStart(2, "0");
      return { value, label: value };
    }), preferred);
  };
  rebuildYears(defaultYear);
  rebuildDays(defaultDay);
  year.addEventListener("change", () => rebuildDays(day.value));
  month.addEventListener("change", () => rebuildDays(day.value));

  return {
    element: picker,
    getValue: () => `${year.value}-${month.value}-${day.value}`,
    setDisabled: (disabled) => {
      externallyDisabled = disabled;
      for (const select of [year, month, day]) select.disabled = externallyDisabled;
    },
    setDateRange: (minimum, maximum) => {
      if (minimum === minimumYear && maximum === maximumYear) return;
      const preferred = year.value;
      minimumYear = minimum;
      maximumYear = maximum;
      rebuildYears(preferred);
      rebuildDays(day.value);
    },
  };
}

/** @param {number} length */
function randomOptionIndex(length) {
  if (length <= 1) return 0;
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    globalThis.crypto.getRandomValues(value);
    return value[0] % length;
  }
  return Math.floor(Math.random() * length);
}

/** @param {import("./core/generator-forms.js").GeneratorField} field @param {string} labelId @returns {Promise<GeneratorControl>} */
async function createCountryControl(field, labelId) {
  const select = document.createElement("select");
  select.required = !field.randomizeBlank;
  select.setAttribute("aria-labelledby", labelId);
  const options = await getCountryOptions();
  const randomOptions = options.filter((option) => option.value);
  const preferred = field.randomizeBlank
    ? ""
    : field.randomizeDefault
      ? randomOptions[randomOptionIndex(randomOptions.length)]?.value ?? field.generationFallback ?? "USA|840"
      : field.defaultValue;
  fillSelectOptions(select, options, preferred);
  const createRandomCountryProvider = () => {
    /** @type {Array<{ value: string, label: string }>} */
    let pool = [];
    return () => {
      if (pool.length === 0) {
        pool = [...randomOptions];
        for (let index = pool.length - 1; index > 0; index -= 1) {
          const target = randomOptionIndex(index + 1);
          [pool[index], pool[target]] = [pool[target], pool[index]];
        }
      }
      return pool.pop()?.value ?? field.generationFallback ?? "USA|840";
    };
  };
  return {
    element: select,
    getValue: () => select.value,
    getGenerationValue: () => select.value || (field.randomizeBlank ? createRandomCountryProvider() : ""),
    setDisabled: (disabled) => { select.disabled = disabled; },
  };
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {Awaited<ReturnType<typeof getRegions>>} regions
 * @param {string} labelId
 * @returns {Promise<GeneratorControl>}
 */
async function createInstitutionControl(field, regions, labelId) {
  const picker = document.createElement("div");
  picker.className = "generator-institution-picker";
  picker.setAttribute("role", "group");
  picker.setAttribute("aria-labelledby", labelId);
  const province = document.createElement("select");
  const classification = document.createElement("select");
  const location = document.createElement("select");
  const institution = document.createElement("select");
  for (const control of [province, classification, location, institution]) control.required = true;
  picker.append(
    createInstitutionPickerRow("省级行政区", province, labelId + "-province"),
    createInstitutionPickerRow("学校（机构）类别", classification, labelId + "-classification"),
    createInstitutionPickerRow("所在地", location, labelId + "-location"),
    createInstitutionPickerRow(field.label, institution, labelId + "-institution"),
  );

  const provinces = regions.listProvinces()
    .filter((item) => Number(item.code.slice(0, 2)) <= 65)
    .map((item) => ({ value: item.code.slice(0, 2), label: item.name }));
  fillSelectOptions(province, provinces, field.defaultProvince ?? "11");

  const classificationLabels = new Map([
    ["普通高等学校::本科", "普通高等学校 · 本科学校"],
    ["普通高等学校::专科", "普通高等学校 · 高职（专科）学校"],
    ["成人高等学校::成人高等教育", "成人高等学校"],
  ]);
  const classificationRanks = new Map([
    ["普通高等学校::本科", 0],
    ["普通高等学校::专科", 1],
    ["成人高等学校::成人高等教育", 2],
  ]);
  /** @param {EducationInstitutionResult} item */
  const classificationKey = (item) => item.category + "::" + item.level;
  /** @type {EducationInstitutionResult[]} */
  let institutionRows = [];
  let externallyDisabled = false;
  let loading = false;
  let request = 0;

  const applyDisabled = () => {
    province.disabled = externallyDisabled || loading;
    classification.disabled = externallyDisabled || loading || classification.options.length <= 1;
    location.disabled = externallyDisabled || loading || location.options.length <= 1;
    institution.disabled = externallyDisabled || loading || institution.options.length <= 1;
  };

  const refreshInstitutionOptions = (preferred = "") => {
    const options = institutionRows
      .filter((item) => classificationKey(item) === classification.value && item.region === location.value)
      .map((item) => {
        const value = field.institutionFormat === "identifier" ? item.identifier : item.nationalCode;
        return { value, label: value + " - " + item.name };
      });
    fillSelectOptions(institution, options, preferred || institution.value);
  };

  const refreshLocationOptions = (preferredLocation = "", preferredInstitution = "") => {
    const matching = institutionRows.filter((item) => classificationKey(item) === classification.value);
    const locations = new Map();
    for (const item of matching) {
      const current = locations.get(item.region);
      locations.set(item.region, {
        count: (current?.count ?? 0) + 1,
        code: current?.code && current.code.localeCompare(item.locationCode) < 0
          ? current.code
          : item.locationCode,
      });
    }
    const options = [...locations]
      .sort(([leftName, left], [rightName, right]) => (
        left.code.localeCompare(right.code)
        || leftName.localeCompare(rightName, "zh-CN")
      ))
      .map(([value, detail]) => ({ value, label: value + "（" + detail.count + " 所）" }));
    fillSelectOptions(location, options, preferredLocation || location.value);
    refreshInstitutionOptions(preferredInstitution);
  };

  const refreshClassificationOptions = (preferredInstitution = "") => {
    const preferredItem = institutionRows.find((item) => (
      field.institutionFormat === "identifier" ? item.identifier : item.nationalCode
    ) === preferredInstitution);
    const counts = new Map();
    for (const item of institutionRows) {
      const key = classificationKey(item);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const options = [...counts]
      .sort(([left], [right]) => (
        (classificationRanks.get(left) ?? 99) - (classificationRanks.get(right) ?? 99)
        || left.localeCompare(right, "zh-CN")
      ))
      .map(([value, count]) => ({
        value,
        label: (classificationLabels.get(value) ?? value.replace("::", " · ")) + "（" + count + " 所）",
      }));
    const preferredClassification = preferredItem ? classificationKey(preferredItem) : classification.value;
    fillSelectOptions(classification, options, preferredClassification);
    refreshLocationOptions(preferredItem?.region ?? "", preferredInstitution);
  };

  const loadInstitutions = async (preferred = "") => {
    const currentRequest = ++request;
    loading = true;
    applyDisabled();
    const options = await getEducationInstitutionOptions(province.value);
    if (currentRequest !== request) return;
    institutionRows = options;
    refreshClassificationOptions(preferred);
    loading = false;
    applyDisabled();
    picker.dispatchEvent(new Event("change", { bubbles: true }));
  };

  province.addEventListener("change", () => { void loadInstitutions(); });
  classification.addEventListener("change", () => {
    refreshLocationOptions();
    applyDisabled();
  });
  location.addEventListener("change", () => {
    refreshInstitutionOptions();
    applyDisabled();
  });

  await loadInstitutions(field.defaultValue);
  return {
    element: picker,
    isPending: () => !externallyDisabled && loading,
    getValue: () => institution.value,
    setDisabled: (disabled) => {
      externallyDisabled = disabled;
      applyDisabled();
    },
  };
}

/** @param {import("./core/generator-forms.js").GeneratorField} field @param {string} labelId @returns {Promise<GeneratorControl>} */
async function createSpecialtyControl(field, labelId) {
  const picker = document.createElement("div");
  picker.className = `generator-specialty-picker generator-specialty-picker-${field.specialtyKind}`;
  const level = field.levelOptions ? document.createElement("select") : null;
  const category = document.createElement("select");
  const group = document.createElement("select");
  const specialty = document.createElement("select");
  const selects = [level, category, group, specialty].filter((item) => item instanceof HTMLSelectElement);
  for (const select of selects) select.required = true;
  /** @type {Array<[string, HTMLSelectElement]>} */
  const labeledControls = [];
  if (level) labeledControls.push(["教育层次", level]);
  labeledControls.push(field.specialtyKind === "vocational"
    ? ["专业大类", category]
    : ["学科门类", category]);
  labeledControls.push([field.specialtyKind === "graduate" ? "目录类别" : "专业类", group]);
  labeledControls.push([field.specialtyKind === "graduate" ? "学科专业" : "专业", specialty]);
  picker.append(...labeledControls.map(([text, select], index) => createInstitutionPickerRow(
    text,
    select,
    `${labelId}-${index}`,
  )));

  const normalizedDefault = field.defaultValue.replace(/^S/, "");
  const defaultCategory = normalizedDefault.slice(0, 2);
  if (level) {
    const categoryNumber = Number(defaultCategory);
    const defaultLevel = categoryNumber >= 61 ? "中等职业教育" : categoryNumber >= 41 ? "高等职业教育专科" : "高等职业教育本科";
    fillSelectOptions(level, field.levelOptions ?? [], defaultLevel);
  }
  const categories = level ? field.categoryOptionsByLevel?.[level.value] ?? [] : field.categoryOptions ?? [];
  fillSelectOptions(category, categories, defaultCategory);

  /** @type {Array<import("./core/types.js").EducationSpecialtyResult>} */
  let rows = [];
  let externallyDisabled = false;
  let loading = false;
  let request = 0;
  const applyDisabled = () => {
    for (const select of selects) select.disabled = externallyDisabled || loading;
  };
  /** @param {import("./core/types.js").EducationSpecialtyResult} item */
  const groupKey = (item) => field.specialtyKind === "graduate" ? item.kind ?? "其他" : item.classCode ?? "其他";
  /** @param {import("./core/types.js").EducationSpecialtyResult} item */
  const groupLabel = (item) => field.specialtyKind === "graduate" ? item.kind ?? "其他" : `${item.classCode} - ${item.className}`;
  const updateSpecialties = (preferred = "") => {
    const options = rows.filter((item) => groupKey(item) === group.value)
      .map((item) => ({ value: item.code, label: `${item.code} - ${item.name}` }));
    fillSelectOptions(specialty, options, preferred);
  };
  const loadRows = async (preferred = "") => {
    const currentRequest = ++request;
    loading = true;
    applyDisabled();
    if (field.specialtyKind === "undergraduate") rows = await getUndergraduateMajorOptions(category.value);
    else if (field.specialtyKind === "vocational") rows = await getVocationalMajorOptions(category.value, level?.value ?? "");
    else rows = await getGraduateDisciplineOptions(category.value);
    if (currentRequest !== request) return;
    const groups = [...new Map(rows.map((item) => [groupKey(item), groupLabel(item)])).entries()]
      .map(([value, label]) => ({ value, label }));
    const preferredRow = rows.find((item) => item.code === preferred);
    fillSelectOptions(group, groups, preferredRow ? groupKey(preferredRow) : groups[0]?.value ?? "");
    updateSpecialties(preferred);
    loading = false;
    applyDisabled();
    picker.dispatchEvent(new Event("change", { bubbles: true }));
  };
  if (level) {
    level.addEventListener("change", () => {
      fillSelectOptions(category, field.categoryOptionsByLevel?.[level.value] ?? [], "");
      void loadRows();
    });
  }
  category.addEventListener("change", () => { void loadRows(); });
  group.addEventListener("change", () => updateSpecialties());
  await loadRows(field.defaultValue);
  return {
    element: picker,
    isPending: () => !externallyDisabled && loading,
    getValue: () => specialty.value,
    setDisabled: (disabled) => { externallyDisabled = disabled; applyDisabled(); },
  };
}

/** @param {import("./core/generator-forms.js").GeneratorField} field @param {string} labelId @returns {Promise<GeneratorControl>} */
async function createCourtControl(field, labelId) {
  const picker = document.createElement("div");
  picker.className = "generator-court-picker";
  const route = document.createElement("select");
  const court = document.createElement("select");
  route.required = true;
  court.required = true;
  picker.append(
    createInstitutionPickerRow("法院所属省级单位或系统", route, labelId + "-route"),
    createInstitutionPickerRow("案件承办法院", court, labelId + "-court"),
  );
  const defaultRoute = field.defaultValue === "最高法" ? "最高法" : field.defaultValue[0];
  fillSelectOptions(route, await getCourtRouteOptions(), defaultRoute);
  let externallyDisabled = false;
  let loading = false;
  let request = 0;
  const applyDisabled = () => {
    route.disabled = externallyDisabled;
    court.disabled = externallyDisabled || loading || court.options.length === 0;
  };
  const loadCourts = async (preferred = "") => {
    const currentRequest = ++request;
    loading = true;
    applyDisabled();
    const options = (await getCourtOptions(route.value)).map((item) => ({ value: item.code, label: `${item.code} - ${item.name}` }));
    if (currentRequest !== request) return;
    fillSelectOptions(court, options, preferred);
    loading = false;
    applyDisabled();
    picker.dispatchEvent(new Event("change", { bubbles: true }));
  };
  route.addEventListener("change", () => { void loadCourts(); });
  await loadCourts(field.defaultValue);
  return {
    element: picker,
    isPending: () => !externallyDisabled && loading,
    getValue: () => court.value,
    setDisabled: (disabled) => { externallyDisabled = disabled; applyDisabled(); },
  };
}

/**
 * @param {import("./core/generator-forms.js").GeneratorField} field
 * @param {Awaited<ReturnType<typeof getRegions>>} regions
 * @param {string} labelId
 * @returns {GeneratorControl}
 */
function createRegionControl(field, regions, labelId) {
  const picker = document.createElement("div");
  picker.className = "generator-region-picker" + (field.regionFormat === "prefix2" ? " generator-region-picker-single" : "");
  const province = document.createElement("select");
  const prefecture = document.createElement("select");
  const county = document.createElement("select");
  const selects = field.regionFormat === "prefix2" ? [province]
    : field.regionFormat === "prefix4" ? [province, prefecture]
      : [province, prefecture, county];
  const defaultCode = field.defaultValue.length === 2 ? field.defaultValue + "0000" : field.defaultValue;
  let activeRegions = regions;
  let externallyDisabled = false;
  let loading = false;
  let request = 0;
  /** @type {Array<{ code: string, name: string }>} */
  let prefectures = [];
  /** @type {Array<{ code: string, name: string }>} */
  let counties = [];

  for (const [index, select] of selects.entries()) {
    select.required = true;
    select.setAttribute("aria-labelledby", labelId);
    select.setAttribute("aria-label", ["省级行政区", "地级行政区", "县级行政区"][index]);
    picker.append(select);
  }

  /**
   * @param {HTMLSelectElement} select
   * @param {Array<{ code: string, name: string }>} options
   * @param {string} preferred
   */
  const fill = (select, options, preferred) => {
    select.replaceChildren();
    if (options.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "";
      select.append(option);
      return;
    }
    for (const option of options) {
      const item = document.createElement("option");
      item.value = option.code;
      item.textContent = option.name;
      item.selected = option.code === preferred;
      select.append(item);
    }
  };
  const applyDisabledState = () => {
    province.disabled = externallyDisabled || loading;
    if (field.regionFormat !== "prefix2") {
      const soleMunicipalDistrictGroup = prefectures.length === 1 && prefectures[0]?.name === "市辖区";
      prefecture.disabled = externallyDisabled || loading || prefectures.length === 0 || soleMunicipalDistrictGroup;
      if (field.regionFormat !== "prefix4") county.disabled = externallyDisabled || loading || counties.length === 0;
    }
  };
  const updateCounties = (preferred = "") => {
    counties = prefecture.value ? activeRegions.listCounties(province.value, prefecture.value) : [];
    fill(county, counties, preferred);
    applyDisabledState();
  };
  const populatePrefectures = (preferredPrefecture = "", preferredCounty = "") => {
    prefectures = activeRegions.listPrefectures(province.value);
    fill(prefecture, prefectures, preferredPrefecture);
    if (field.regionFormat !== "prefix4") updateCounties(preferredCounty);
  };
  const loadProvince = async (preferredPrefecture = "", preferredCounty = "") => {
    const currentRequest = ++request;
    loading = true;
    applyDisabledState();
    const nextRegions = await getRegions(province.value);
    if (currentRequest !== request) return;
    activeRegions = nextRegions;
    loading = false;
    populatePrefectures(preferredPrefecture, preferredCounty);
    picker.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const provinceOptions = regions.listProvinces();
  const preferredProvince = provinceOptions.find((item) => item.code.slice(0, 2) === defaultCode.slice(0, 2))?.code ?? provinceOptions[0]?.code ?? "";
  fill(province, provinceOptions, preferredProvince);
  if (field.regionFormat !== "prefix2") {
    populatePrefectures(defaultCode.slice(0, 4) + "00", defaultCode);
    province.addEventListener("change", () => { void loadProvince(); });
    if (field.regionFormat !== "prefix4") prefecture.addEventListener("change", () => updateCounties());
  } else {
    applyDisabledState();
  }

  return {
    element: picker,
    isPending: () => !externallyDisabled && loading,
    getValue: () => {
      if (field.regionFormat === "prefix2") return province.value.slice(0, 2);
      if (field.regionFormat === "prefix4") return (prefecture.value || province.value).slice(0, 4);
      if (field.regionFormat === "shortName") {
        const provinceAbbreviation = PROVINCE_CODES.find((item) => item.numeric.slice(0, 2) === province.value.slice(0, 2))?.abbreviation ?? "";
        /** @param {HTMLSelectElement} select */
        const selectedText = (select) => select.selectedOptions[0]?.textContent?.trim() ?? "";
        /** @param {string} name */
        const shorten = (name) => name.replace(/(?:壮族|回族|维吾尔|朝鲜族|蒙古族|藏族|苗族|侗族|土家族|布依族|哈尼族|彝族|傣族|白族|傈僳族|佤族|拉祜族|纳西族|景颇族|自治州|自治县|自治区|特别行政区|新区|林区|特区|地区|市辖区|市辖县|盟|市|县|区)$/u, "");
        const prefectureName = shorten(selectedText(prefecture));
        const countyName = shorten(selectedText(county));
        return `${provinceAbbreviation}${prefectureName}${countyName}`;
      }
      return county.value || prefecture.value || province.value;
    },
    setDisabled: (disabled) => {
      externallyDisabled = disabled;
      applyDisabledState();
    },
  };
}

/** @param {HTMLElement} element @param {() => Promise<void>} load */
async function retryControlLoad(element, load) {
  const container = element.tagName === "SELECT" ? element.parentElement : element;
  try { await load(); } catch {
    if (!container || container.querySelector(".generator-option-retry")) return;
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "generator-option-retry";
    retry.textContent = "选项未能载入，点击重试";
    retry.addEventListener("click", () => { retry.remove(); void retryControlLoad(element, load); }, { once: true });
    container.append(retry);
  }
}
