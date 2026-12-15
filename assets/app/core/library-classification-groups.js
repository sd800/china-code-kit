import { normalizeNumber } from "./shared.js";

export const LIBRARY_CLASSIFICATION_ID = "chinese-library-classification";

/** @type {Array<[string, string]>} */
export const LIBRARY_CLASS_GROUPS = [
  ["A", "马克思主义、列宁主义、毛泽东思想、邓小平理论"],
  ["B", "哲学、宗教"], ["C", "社会科学总论"], ["D", "政治、法律"],
  ["E", "军事"], ["F", "经济"], ["G", "文化、科学、教育、体育"],
  ["H", "语言、文字"], ["I", "文学"], ["J", "艺术"], ["K", "历史、地理"],
  ["N", "自然科学总论"], ["O", "数理科学和化学"], ["P", "天文学、地球科学"],
  ["Q", "生物科学"], ["R", "医药、卫生"], ["S", "农业科学"],
  ["T", "工业技术"], ["U", "交通运输"], ["V", "航空、航天"],
  ["X", "环境科学、安全科学"], ["Z", "综合性图书"],
];

export const LIBRARY_CLASS_GROUP_NAMES = new Map(LIBRARY_CLASS_GROUPS);

export const LIBRARY_CLASS_DIVISIONS = [
  { id: "marxism", name: LIBRARY_CLASS_GROUP_NAMES.get("A") ?? "", groups: "A" },
  { id: "philosophy", name: "哲学", groups: "B" },
  { id: "social-sciences", name: "社会科学", groups: "CDEFGHIJK" },
  { id: "natural-sciences", name: "自然科学", groups: "NOPQRSTUVX" },
  { id: "general-works", name: "综合性图书", groups: "Z" },
];

export const LIBRARY_CLASS_DIVISION_BY_GROUP = new Map(
  LIBRARY_CLASS_DIVISIONS.flatMap(({ id, name, groups }) => [...groups].map(group => /** @type {const} */ ([group, { id, name }]))),
);

/** @param {number} level */
export function libraryClassLevelLabel(level) {
  if (level === 1) return "基本部类";
  if (level === 2) return "大类";
  return `第 ${level} 级`;
}

/** @param {string} raw */
export function normalizeLibraryClass(raw) {
  const value = normalizeNumber(raw)
    .replace(/^(?:CLC|中图法分类号|中图分类号|分类号):?/, "")
    .replace(/[·•。]/g, ".");
  const match = /^([A-Z]{1,2})((?:\d{3}\.)*\d{1,12}|)$/.exec(value);
  if (!match || !LIBRARY_CLASS_GROUP_NAMES.has(match[1][0])) return "";
  const [, letters, separatedDigits] = match;
  const digits = separatedDigits.replaceAll(".", "");
  if (digits.length > 12) return "";
  return letters + digits.replace(/(\d{3})(?=\d)/g, "$1.");
}
