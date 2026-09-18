import {
  checksumDescription,
  parseFullDate,
  sexFromSequence,
} from "./shared.js";
import { CITIZEN_PROVINCE_CODES } from "./regions.js";

/** @typedef {import("./types.js").Interpretation} Interpretation */
/** @typedef {import("./types.js").InterpreterContext} InterpreterContext */

const RESIDENCE_TITLES = new Map([
  ["810000", "中华人民共和国港澳居民居住证 – 公民身份号码（香港居民）"],
  ["820000", "中华人民共和国港澳居民居住证 – 公民身份号码（澳门居民）"],
  ["830000", "中华人民共和国台湾居民居住证 – 公民身份号码"],
]);

/** @param {string} number */
export function matchesCitizen18(number) {
  return /^\d{17}[\dX]$/.test(number) && CITIZEN_PROVINCE_CODES.has(number.slice(0, 2));
}

/** @param {string} number */
export function matchesCitizen15(number) {
  return (
    /^\d{15}$/.test(number) &&
    CITIZEN_PROVINCE_CODES.has(number.slice(0, 2)) &&
    !["81", "82", "83"].includes(number.slice(0, 2))
  );
}

/** @param {string} areaCode */
function titleForArea(areaCode) {
  return RESIDENCE_TITLES.get(areaCode) ?? "中华人民共和国居民身份证 – 公民身份号码";
}

/**
 * @param {string} number
 * @param {InterpreterContext} context
 * @returns {Promise<Interpretation>}
 */
export async function interpretCitizen18(number, context) {
  const areaCode = number.slice(0, 6);
  const date = parseFullDate(number.slice(6, 14));
  const region = context.regions.lookupArea(areaCode);
  const checksum = checksumDescription(number.slice(0, 17), number.at(-1) ?? "");
  const sequence = number.slice(14, 17);
  const isFixedResidenceCode = RESIDENCE_TITLES.has(areaCode);
  const impossibleAreaLevel = areaCode.endsWith("00") && !isFixedResidenceCode;
  const reservedResidencePrefix = ["81", "82", "83"].includes(areaCode.slice(0, 2)) && !isFixedResidenceCode;
  const invalidProvincePrefix = !CITIZEN_PROVINCE_CODES.has(areaCode.slice(0, 2));
  const invalidSequence = sequence === "000";
  const hardFailure = !date.valid || !checksum.valid || impossibleAreaLevel || reservedResidencePrefix || invalidProvincePrefix || invalidSequence;
  const warning = !hardFailure && !region.known;
  const notes = [region.note];
  if (impossibleAreaLevel) notes.push("居民公民身份号码的地址码应具体到县级；该号码使用了汇总级代码。");
  if (reservedResidencePrefix) notes.push("港澳台居民居住证必须使用 810000、820000 或 830000 固定地址码。");
  if (invalidProvincePrefix) notes.push("地址码的省级前缀不在公民身份号码法定代码范围内。");
  if (invalidSequence) notes.push("顺序码应从 001 开始，不能为 000。");
  notes.push("校验通过只说明编码结构自洽，不等同于联网核验证件真伪。");

  return {
    normalized: number,
    typeId: isFixedResidenceCode ? `residence-${areaCode.slice(0, 2)}` : "resident-id-18",
    title: titleForArea(areaCode),
    tone: hardFailure ? "invalid" : "valid",
    status: hardFailure ? "编码校验未通过" : warning ? "编码通过，区划需核对" : "编码结构与校验通过",
    fields: [
      { label: "行政区划", value: region.display, tone: region.known ? undefined : "warning" },
      { label: "出生日期", value: date.value, tone: date.valid ? undefined : "invalid" },
      { label: "性别", value: sexFromSequence(sequence) },
      { label: "校验结果", value: checksum.value, tone: checksum.valid ? "valid" : "invalid" },
    ],
    notes,
  };
}

/**
 * @param {string} number
 * @param {InterpreterContext} context
 * @returns {Promise<Interpretation>}
 */
export async function interpretCitizen15(number, context) {
  const areaCode = number.slice(0, 6);
  const sequence = number.slice(12, 15);
  const isCentenarianCode = ["996", "997", "998", "999"].includes(sequence);
  const date = parseFullDate(`${isCentenarianCode ? "18" : "19"}${number.slice(6, 12)}`);
  const region = context.regions.lookupArea(areaCode);
  const impossibleAreaLevel = areaCode.endsWith("00");
  const invalidProvincePrefix = !CITIZEN_PROVINCE_CODES.has(areaCode.slice(0, 2)) || ["81", "82", "83"].includes(areaCode.slice(0, 2));
  const invalidSequence = sequence === "000";
  const hardFailure = !date.valid || impossibleAreaLevel || invalidProvincePrefix || invalidSequence;
  const notes = [region.note, "第一代 15 位编码不含校验位，因此只能检查结构、日期和区划。"];
  if (isCentenarianCode) notes.push("顺序码 996—999 是第一代编码中百岁以上老人的特定编号，出生世纪按 1800 年代解读。");
  if (impossibleAreaLevel) notes.push("居民身份号码的地址码应具体到县级；该号码使用了汇总级代码。");
  if (invalidProvincePrefix) notes.push("地址码的省级前缀不在第一代居民身份号码法定代码范围内。");
  if (invalidSequence) notes.push("顺序码应从 001 开始，不能为 000。");

  return {
    normalized: number,
    typeId: "resident-id-15",
    title: "中华人民共和国居民身份证 – 公民身份号码",
    tone: hardFailure ? "invalid" : "warning",
    status: hardFailure ? "编码结构未通过" : "第一代编码结构符合",
    fields: [
      { label: "编码版本", value: "第一代编码（15 位）" },
      { label: "行政区划", value: region.display, tone: region.known ? undefined : "warning" },
      { label: "出生日期", value: date.value, tone: date.valid ? undefined : "invalid" },
      { label: "性别", value: sexFromSequence(sequence) },
      { label: "校验结果", value: "无校验位（第一代编码规则）", tone: "warning" },
    ],
    notes,
  };
}
