import { interpretCitizen15, interpretCitizen18, matchesCitizen15, matchesCitizen18 } from "./citizen.js";
import {
  interpretPermanentResident2023,
  interpretPermanentResidentLegacy,
  matchesPermanentResident2023,
  matchesPermanentResidentLegacy,
} from "./permanent-resident.js";
import { NUMBER_TYPE_ORDER } from "./catalog.js";
import { interpretGeneralNumbers } from "./registry.js";
import { canonicalizeProvincePrefix } from "./provinces.js";
import { interpretChineseTelegraph } from "./chinese-telegraph.js";
import { LIBRARY_CLASSIFICATION_ID, normalizeLibraryClass } from "./library-classification-groups.js";
import { compactNumber, fieldHasFutureDate, normalizeNumber } from "./shared.js";

/** @typedef {import("./types.js").Interpretation} Interpretation */
/** @typedef {import("./types.js").InterpreterContext} InterpreterContext */

const RECOGNIZERS = [
  { types: ["permanent-resident"], matches: matchesPermanentResident2023, interpret: interpretPermanentResident2023 },
  { types: ["permanent-resident"], matches: matchesPermanentResidentLegacy, interpret: interpretPermanentResidentLegacy },
  { types: ["resident-id", "hk-macau-residence", "taiwan-residence"], matches: matchesCitizen18, interpret: interpretCitizen18 },
  { types: ["resident-id"], matches: matchesCitizen15, interpret: interpretCitizen15 },
];

// 特殊优先级仅供内部排序使用；未通过结果仍统一后置。
const SPECIAL_PRIORITY = new Map([
  ["administrative-division-code", 0],
  ["telephone-number", 1],
  ["resident-id", 1],
  ["hk-macau-residence", 1],
  ["taiwan-residence", 1],
  ["permanent-resident", 1],
  ["chinese-telegraph-code", 3],
]);

/** @param {Interpretation} result */
function assignIdentityCatalogId(result) {
  if (result.typeId === "resident-id-18" || result.typeId === "resident-id-15") result.catalogId = "resident-id";
  else if (result.typeId === "residence-81" || result.typeId === "residence-82") result.catalogId = "hk-macau-residence";
  else if (result.typeId === "residence-83") result.catalogId = "taiwan-residence";
  else if (result.typeId.startsWith("permanent-resident")) result.catalogId = "permanent-resident";
  return result;
}

/**
 * 返回所有匹配结果；未通过结果后置，其余结果依次按内部特殊优先级、校验置信度和目录顺序稳定排序。
 * @param {string} raw
 * @param {InterpreterContext} context
 * @param {string} [typeId] 专属解析页的类型范围；不影响主页的多类型自动识别。
 * @returns {Promise<Interpretation[]>}
 */
export async function interpretNumbers(raw, context, typeId) {
  const normalized = normalizeNumber(raw);
  const compact = compactNumber(normalized);
  const provinceAliasCandidate = canonicalizeProvincePrefix(compact);
  /** @type {Interpretation[]} */
  const results = [];

  for (const recognizer of RECOGNIZERS) {
    if (typeId && !recognizer.types.includes(typeId)) continue;
    if (recognizer.matches(compact)) {
      const parsed = assignIdentityCatalogId(await recognizer.interpret(compact, context));
      if (!typeId || parsed.catalogId === typeId) results.push(parsed);
    }
  }
  results.push(...await interpretGeneralNumbers(compact, context, typeId, normalized));
  if (typeId === LIBRARY_CLASSIFICATION_ID || (!typeId && compact.length <= 30 && normalizeLibraryClass(raw))) {
    const { interpretLibraryClassification } = await import("./library-classification.js");
    const classification = await interpretLibraryClassification(raw, typeId === LIBRARY_CLASSIFICATION_ID);
    if (classification) results.push(classification);
  }
  if (!typeId || typeId === "chinese-telegraph-code") {
    const telegraph = await interpretChineseTelegraph(raw);
    if (telegraph) results.push(telegraph);
  }
  if (provinceAliasCandidate !== compact) {
    const existingTypeIds = new Set(results.map((result) => result.typeId));
    for (const result of await interpretGeneralNumbers(provinceAliasCandidate, context, typeId, normalized)) {
      if (!existingTypeIds.has(result.typeId)) results.push(result);
    }
  }
  for (const result of results) {
    for (const field of result.fields) {
      if (fieldHasFutureDate(field)) field.future = true;
    }
  }
  results.sort((left, right) => {
    const invalidDifference = Number(left.tone === "invalid") - Number(right.tone === "invalid");
    if (invalidDifference !== 0) return invalidDifference;
    const priorityDifference = (SPECIAL_PRIORITY.get(left.catalogId ?? left.typeId) ?? 2)
      - (SPECIAL_PRIORITY.get(right.catalogId ?? right.typeId) ?? 2);
    if (priorityDifference !== 0) return priorityDifference;
    const confidenceDifference = Number(left.tone === "warning") - Number(right.tone === "warning");
    if (confidenceDifference !== 0) return confidenceDifference;
    return (NUMBER_TYPE_ORDER.get(left.catalogId ?? left.typeId) ?? Number.MAX_SAFE_INTEGER)
      - (NUMBER_TYPE_ORDER.get(right.catalogId ?? right.typeId) ?? Number.MAX_SAFE_INTEGER);
  });

  if (results.length > 0 || typeId) return results;

  let reason = "号码长度或字符组合不属于当前支持的格式。";
  if (/^9/.test(compact) && compact.length === 18) {
    reason = "疑似 2023 版永居证号码，但应为 17 位数字加 1 位数字或 X。";
  } else if (/^[A-Z]/.test(compact) && compact.length === 15) {
    reason = "疑似旧版永居证号码，但应为 3 位拉丁字母加 12 位数字。";
  } else if (/^[\dX]+$/.test(compact) && [15, 18].includes(compact.length)) {
    reason = "数字长度接近身份号码，但未满足现有类型的关键结构约束。";
  }

  return [{
    normalized: normalized || "—",
    typeId: "unknown",
    title: "未识别 – 号码类型",
    tone: "invalid",
    status: "无法识别",
    fields: [{ label: "问题", value: reason, tone: "invalid" }],
    notes: ["空格、全半角、英文字母大小写及常见中英文标点均已自动处理；请检查是否漏输或多输字符。"],
  }];
}

/**
 * 兼容单结果调用方：返回完成优先级排序后的首个结果。
 * @param {string} raw
 * @param {InterpreterContext} context
 * @returns {Promise<Interpretation>}
 */
export async function interpretNumber(raw, context) {
  return (await interpretNumbers(raw, context))[0];
}
