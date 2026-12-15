import { libraryClassLevelLabel } from "./core/library-classification-groups.js";

/** @typedef {import("./core/types.js").Interpretation} Interpretation */

const SCHOOL_INFORMATION_FIELD_LABELS = new Set([
  "学校名称",
  "学校（机构）类别",
  "主管部门",
  "所在地",
  "办学层次",
  "办学性质",
]);

const GROUPED_EDUCATION_RESULT_SECTIONS = new Map([
  ["degree-certificate", "学位信息"],
  ["higher-education-certificate", "学历信息"],
]);

/** @param {Interpretation["fields"]} fields @param {boolean} [degreeInformation] */
function createResultGrid(fields, degreeInformation = false) {
  const grid = document.createElement("dl");
  grid.className = "result-grid";
  if (degreeInformation) grid.classList.add("degree-information-grid");
  for (const field of fields) {
    const item = document.createElement("div");
    item.className = "result-item";
    if (field.wide || (degreeInformation && field.label === "学位证书编号")) item.classList.add("result-item-wide");
    if (degreeInformation && field.label === "顺序号") item.classList.add("result-item-row-start");
    if (field.tone) item.dataset.tone = field.tone;
    const label = document.createElement("dt");
    label.textContent = field.label;
    const value = document.createElement("dd");
    value.append(document.createTextNode(field.value));
    if (field.future) {
      const future = document.createElement("span");
      future.className = "future-date-note";
      future.textContent = "(未来日期)";
      value.append(future);
    }
    item.append(label, value);
    grid.append(item);
  }
  return grid;
}

/** @param {Interpretation} interpretation */
function createInterpretationDetails(interpretation) {
  if (interpretation.classificationPath?.length) {
    const sections = document.createElement("div");
    sections.className = "result-sections";
    const section = document.createElement("section");
    const heading = document.createElement("h3");
    heading.className = "result-section-title";
    heading.textContent = "已收录的分类层级";
    const path = document.createElement("ol");
    path.className = "library-class-path";
    if (interpretation.classificationDivision) {
      const root = document.createElement("li");
      root.className = "library-class-division";
      const label = document.createElement("span");
      label.className = "library-class-level";
      label.textContent = libraryClassLevelLabel(1);
      const title = document.createElement("span");
      title.textContent = interpretation.classificationDivision;
      root.append(label, title);
      path.append(root);
    }
    for (const [index, { code, name }] of interpretation.classificationPath.entries()) {
      const row = document.createElement("li");
      const level = document.createElement("span");
      level.className = "library-class-level";
      level.textContent = libraryClassLevelLabel(index + 2);
      const number = document.createElement("code");
      number.textContent = code;
      const title = document.createElement("span");
      title.textContent = name;
      if (code === interpretation.normalized) row.setAttribute("aria-current", "true");
      row.append(level, number, title);
      path.append(row);
    }
    section.append(heading, path);
    // 路径末行已经给出精确类名，未收录时另保留提示字段。
    if (interpretation.tone === "warning") sections.append(createResultGrid(interpretation.fields));
    sections.append(section);
    return sections;
  }
  const informationTitle = GROUPED_EDUCATION_RESULT_SECTIONS.get(interpretation.typeId);
  if (!informationTitle) return createResultGrid(interpretation.fields);

  const sections = document.createElement("div");
  sections.className = "result-sections";
  const schoolFields = interpretation.fields
    .filter((field) => SCHOOL_INFORMATION_FIELD_LABELS.has(field.label));
  const certificateFields = interpretation.fields
    .filter((field) => !SCHOOL_INFORMATION_FIELD_LABELS.has(field.label));

  /** @param {string} title @param {Interpretation["fields"]} fields */
  const appendSection = (title, fields) => {
    const section = document.createElement("section");
    section.className = "result-section";
    const heading = document.createElement("h3");
    heading.className = "result-section-title";
    heading.textContent = title;
    section.append(heading, createResultGrid(fields, interpretation.typeId === "degree-certificate" && title === informationTitle));
    sections.append(section);
  };
  if (schoolFields.length) appendSection("学校信息", schoolFields);
  appendSection(informationTitle, certificateFields);
  return sections;
}

/** @param {Interpretation} interpretation @param {boolean} [nested] */
export function createInterpretationCard(interpretation, nested = false) {
  const card = document.createElement("article");
  card.className = nested ? "result-card result-card-nested" : "result-card";
  card.dataset.type = interpretation.typeId;

  const head = document.createElement("div");
  head.className = "result-head";
  const identity = document.createElement("div");
  const kicker = document.createElement("p");
  kicker.className = "result-kicker";
  kicker.textContent = "号码类型";
  const title = document.createElement("h2");
  title.textContent = interpretation.title;
  const number = document.createElement("span");
  number.className = "result-number";
  number.textContent = interpretation.normalized;
  identity.append(kicker, title);
  // 首页电码已作为独立整行字段展示；专属页保留带复制按钮的号码区域。
  if (!(interpretation.typeId === "chinese-telegraph-code"
    && interpretation.fields.some(field => field.label === "中文电码"))) identity.append(number);
  head.append(identity, createStatusBadge(interpretation));

  const details = createInterpretationDetails(interpretation);

  const notes = document.createElement("ul");
  notes.className = "result-notes";
  for (const note of interpretation.notes) {
    const item = document.createElement("li");
    item.textContent = note;
    notes.append(item);
  }
  card.append(head, details, notes);
  return card;
}

/** @param {Interpretation} interpretation */
export function createStatusBadge(interpretation) {
  const status = document.createElement("span");
  status.className = "status-badge";
  status.dataset.tone = interpretation.status === "格式符合" ? "valid" : interpretation.tone;
  status.textContent = interpretation.status;
  return status;
}
