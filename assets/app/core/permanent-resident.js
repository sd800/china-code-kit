import {
  checksumDescription,
  oldPermitChecksumDescription,
  parseFullDate,
  parseTwoDigitDate,
  sexFromSequence,
} from "./shared.js";
import { APPLICATION_PROVINCE_CODES } from "./regions.js";

/** @typedef {import("./types.js").Interpretation} Interpretation */
/** @typedef {import("./types.js").InterpreterContext} InterpreterContext */

export const PERMANENT_RESIDENT_TITLE = "中华人民共和国外国人永久居留身份证 – 证件号码";

/** @param {string} number */
export function matchesPermanentResident2023(number) {
  return /^9\d{16}[\dX]$/.test(number);
}

/** @param {string} number */
export function matchesPermanentResidentLegacy(number) {
  return /^[A-Z]{3}\d{12}$/.test(number);
}

/**
 * 2023 版永居证与直接采用该号码的其他业务编号必须共享同一套校验。
 * @param {string} number
 * @param {InterpreterContext} context
 */
export async function inspectPermanentResident2023(number, context) {
  const applicationCode = number.slice(1, 3);
  const countryCode = number.slice(3, 6);
  const date = parseFullDate(number.slice(6, 14));
  const sequence = number.slice(14, 17);
  const checksum = checksumDescription(number.slice(0, 17), number.at(-1) ?? "");
  const application = context.regions.lookupApplication(applicationCode);
  const country = await context.getCountry(countryCode);
  const validApplicationPrefix = APPLICATION_PROVINCE_CODES.has(applicationCode);
  const validSequence = sequence !== "000";
  const hardFailure = !date.valid || !checksum.valid || !country.known || !validApplicationPrefix || !validSequence;
  const warning = !hardFailure && !application.known;
  const notes = [
    application.note,
    "新版号码第 1 位固定为 9，第 18 位采用与公民身份号码相同的 MOD 11-2 校验。",
    "校验通过只说明编码结构自洽，不等同于联网核验证件真伪。",
  ];
  if (!validApplicationPrefix) notes.unshift("首次申领地省级代码不在法定代码范围内。");
  if (!validSequence) notes.unshift("新版永居证顺序码应从 001 开始，不能为 000。");

  return {
    applicationCode,
    countryCode,
    date,
    sequence,
    checksum,
    application,
    country,
    validApplicationPrefix,
    validSequence,
    hardFailure,
    warning,
    fields: [
      { label: "版本", value: "2023 版（18 位，俗称“五星卡”）" },
      { label: "首次申领地", value: application.display, tone: validApplicationPrefix ? undefined : /** @type {const} */ ("invalid") },
      {
        label: "国籍代码与名称",
        value: country.known ? `${country.numeric} · ${country.name}（${country.alpha3}）` : `${countryCode} · 未知代码`,
        tone: country.known ? undefined : /** @type {const} */ ("invalid"),
      },
      { label: "出生日期", value: date.value, tone: date.valid ? undefined : /** @type {const} */ ("invalid") },
      { label: "性别", value: sexFromSequence(sequence) },
      { label: "校验结果", value: checksum.value, tone: checksum.valid ? /** @type {const} */ ("valid") : /** @type {const} */ ("invalid") },
    ],
    notes,
  };
}

/**
 * @param {string} number
 * @param {InterpreterContext} context
 * @returns {Promise<Interpretation>}
 */
export async function interpretPermanentResident2023(number, context) {
  const details = await inspectPermanentResident2023(number, context);

  return {
    normalized: number,
    typeId: "permanent-resident-2023",
    title: PERMANENT_RESIDENT_TITLE,
    tone: details.hardFailure ? "invalid" : details.warning ? "warning" : "valid",
    status: details.hardFailure ? "编码校验未通过" : details.warning ? "编码通过，申领地需核对" : "编码结构与校验通过",
    fields: details.fields,
    notes: details.notes,
  };
}

/**
 * @param {string} number
 * @param {InterpreterContext} context
 * @returns {Promise<Interpretation>}
 */
export async function interpretPermanentResidentLegacy(number, context) {
  const countryCode = number.slice(0, 3);
  const applicationCode = number.slice(3, 7);
  const date = parseTwoDigitDate(number.slice(7, 13));
  const checksum = oldPermitChecksumDescription(number.slice(0, 14), number.at(-1) ?? "");
  const application = context.regions.lookupApplication(applicationCode);
  const country = await context.getCountry(countryCode);
  const validApplicationPrefix = APPLICATION_PROVINCE_CODES.has(applicationCode.slice(0, 2));
  const hardFailure = !date.valid || !checksum.valid || !country.known || !validApplicationPrefix;
  const warning = !hardFailure && (!application.known || date.ambiguous);
  const notes = [
    application.note,
    "旧版号码的顺序码不编码性别，不能从号码推断持证人性别。",
    "15 位编码用于 2004 版外国人永久居留证及 2017 版外国人永久居留身份证。",
  ];
  if (date.ambiguous) notes.unshift("旧版号码只保存出生年份后两位；两个世纪都可能时，本工具保留两种日期而不擅自判断。");
  if (!validApplicationPrefix) notes.unshift("首次申领地代码不在法定省级代码范围内。");

  return {
    normalized: number,
    typeId: "permanent-resident-legacy",
    title: PERMANENT_RESIDENT_TITLE,
    tone: hardFailure ? "invalid" : warning ? "warning" : "valid",
    status: hardFailure ? "编码校验未通过" : warning ? "编码通过，部分信息需核对" : "编码结构与校验通过",
    fields: [
      { label: "版本", value: "2004/2017 版（15 位）" },
      { label: "首次申领地", value: application.display, tone: validApplicationPrefix ? undefined : "invalid" },
      {
        label: "国籍代码与名称",
        value: country.known ? `${country.alpha3} · ${country.name}（数字代码 ${country.numeric}）` : `${countryCode} · 未知代码`,
        tone: country.known ? undefined : "invalid",
      },
      { label: "出生日期", value: date.value, tone: date.valid ? (date.ambiguous ? "warning" : undefined) : "invalid" },
      { label: "性别", value: "号码未编码，无法推断", tone: "warning" },
      { label: "校验结果", value: checksum.value, tone: checksum.valid ? "valid" : "invalid" },
    ],
    notes,
  };
}
