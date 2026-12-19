import { PROVINCE_CODES } from "./provinces.js";
import { APPLICATION_PROVINCE_CODES } from "./regions.js";
import { createTelegraphCodebook } from "./telegraph-codebook.js";
import { TELEGRAPH_CHARACTERS } from "../../data/chinese-telegraph/mainland.js";
import { LIBRARY_CLASS_DIVISIONS, LIBRARY_CLASS_GROUPS, normalizeLibraryClass } from "./library-classification-groups.js";
import { PUBLICATION_CLASS_GROUPS, CN_CLASS_OPTIONS_BY_GROUP, CN_REGION_PROVINCES, CN_REGION_OPTIONS_BY_PROVINCE, LEGACY_BOOK_CLASS_OPTIONS, cnSequenceRange } from "./publication-codes.js";
import { getFixedTelephonePlan } from "./telephone-numbering.js";
import {
  chargeBlockCarrier, CHARGE_GROUPS, formatChargeTelephone, formatIotTelephone, formatProtectedTelephone, formatSatelliteTelephone,
  IOT_GENERATOR_PREFIXES, isOrdinaryMobileHlr, isSpecialMobileNetwork, PUBLIC_SHORT_NUMBERS, SATELLITE_GENERATOR_PREFIXES,
} from "./telephone-services.js";
import {
  COURT_CASE_TYPE_GROUP_OPTIONS,
  COURT_CASE_TYPE_OPTIONS_BY_GROUP,
} from "./court-case-types.js";
import { SCHOOL_IDENTIFIER_CATEGORY_OPTIONS } from "./education-codes.js";
import {
  HEALTH_ORGANIZATION_FINAL_OPTIONS_BY_MIDDLE,
  HEALTH_ORGANIZATION_LARGE_OPTIONS,
  HEALTH_ORGANIZATION_MIDDLE_OPTIONS_BY_LARGE,
} from "./health-organization-categories.js";
import { calculateIcao731, calculateMod112, checkMod112, compactNumber, parseFullDate } from "./shared.js";
import { calculateFinancialInstitutionCheck, calculateMod1110, calculateOrganizationCodeCheck, calculateSpecialEquipmentCheck, checkUnifiedSocialCredit, formatIsbn } from "./standards.js";
import { RADIOACTIVE_DOMESTIC_PRODUCERS, RADIOACTIVE_NUCLIDES, RADIOACTIVE_SOURCE_CATEGORIES } from "./radioactive-source.js";
import {
  VEHICLE_PLATE_2026_ENERGY_LETTERS,
  VEHICLE_PLATE_CATEGORY_OPTIONS_BY_PROVINCE,
  VEHICLE_PLATE_ENERGY_LETTERS,
  VEHICLE_PLATE_PROVINCE_OPTIONS,
} from "./vehicle-plates.js";

/**
 * @typedef GeneratorField
 * @property {string} id
 * @property {string} label
 * @property {"text" | "number" | "date" | "select" | "radio" | "checkbox" | "randomizable" | "custom-random" | "custom-select" | "region" | "country" | "country-alpha2" | "country-alpha3" | "institution" | "specialty" | "court" | "industry" | "film-country" | "film-version" | "plate-authority" | "telephone-area" | "mobile-network" | "mobile-hlr" | "library-class"} type
 * @property {string} defaultValue
 * @property {string} [customValue]
 * @property {string} [generationFallback]
 * @property {Array<{ value: string, label: string }>} [options]
 * @property {string[]} [disabledValues]
 * @property {Record<string, Array<{ value: string, label: string }>>} [optionsBy]
 * @property {Record<string, Array<{ value: string, label: string }>>} [directOptionsBy]
 * @property {string} [optionsFrom]
 * @property {string} [categoryFrom]
 * @property {string} [optionDefaultKey]
 * @property {string} [pattern]
 * @property {(value: string) => string} [validate]
 * @property {number} [min]
 * @property {number} [max]
 * @property {number} [maxLength]
 * @property {string} [placeholder]
 * @property {string} [hint]
 * @property {string} [controlLabel]
 * @property {string} [rangeHint]
 * @property {"text" | "numeric"} [inputMode]
 * @property {"full" | "prefix2" | "prefix4" | "shortName"} [regionFormat]
 * @property {"nationalCode" | "identifier"} [institutionFormat]
 * @property {string} [defaultProvince]
 * @property {"undergraduate" | "vocational" | "graduate"} [specialtyKind]
 * @property {Array<{ value: string, label: string }>} [categoryOptions]
 * @property {Array<{ value: string, label: string }>} [levelOptions]
 * @property {Record<string, Array<{ value: string, label: string }>>} [categoryOptionsByLevel]
 * @property {boolean} [randomizeDefault]
 * @property {boolean} [randomizeBlank]
 * @property {"text" | "number"} [inputType]
 * @property {{ field: string, values: string[] }} [when]
 * @property {Array<{ field: string, values: string[] }>} [whenAll]
 * @property {{ field: string, values: string[] }} [unless]
 *
 * @typedef GeneratorFormConfig
 * @property {GeneratorField[]} fields
 * @property {boolean | ((values: Record<string, string>) => boolean)} randomized
 * @property {(values: Record<string, string>, index: number) => string} create
 */

const DIGITS = "0123456789";
const NON_ZERO_DIGITS = "123456789";
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const ALPHANUMERIC = `${DIGITS}${LETTERS}`;
const VIN_CHARACTERS = `${DIGITS}ABCDEFGHJKLMNPRSTUVWXYZ`;
const VIN_YEAR_SEQUENCE = "ABCDEFGHJKLMNPRSTVWXY123456789";
const VIN_YEAR_OPTIONS = [...VIN_YEAR_SEQUENCE].map((code, index) => {
  const years = [1980 + index, 2010 + index, 2040 + index].filter((year) => year <= 2099);
  return /** @type {[string, string]} */ ([code, `${code} · ${years.join(" / ")} 年款`]);
});
const USCC_CHARACTERS = "0123456789ABCDEFGHJKLMNPQRTUWXY";
const USCC_WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];
const ORGANIZATION_CODE_CHARACTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const VIN_VALUES = new Map(Object.entries({
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
}));
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
const RANDOM_FIELD_SENTINEL = "__RANDOM__";
const DIPLOMATIC_INSTITUTION_RANDOM_CODES = "101/102/103/104/105/106/107/108/109/110/111/112/113/114/115/116/117/118/119/120/121/122/123/124/125/126/127/128/129/130/131/132/133/134/135/136/137/138/139/140/141/142/143/144/145/146/147/148/149/150/151/152/153/154/155/156/157/158/160/161/162/163/164/165/166/167/168/169/170/171/172/173/174/175/176/177/178/179/180/181/182/183/184/185/186/187/188/189/190/191/192/193/194/195/196/197/198/199/200/201/202/203/204/205/206/207/208/209/210/211/212/213/214/215/216/217/218/219/220/221/222/223/224/225/226/227/228/229/230/231/232/233/234/235/236/237/238/239/240/241/242/243/244/245/246/247/248/249/250/251/252/253/254/255/256/257/258/260/261/262/263/264/265/266/267/268/269/270/271/272/273/274/275/276/277/278/279/280/159/259/300/301/302/303/304/305/306/307/308/309/310/311/312/313/314/315/317/318/319/321/323/326".split("/");
/** @type {Array<[string, string]>} */
const MINERAL_CATEGORY_OPTIONS = [
  ["1", "1 · 能源矿产（含油气矿产）"], ["2", "2 · 黑色金属矿产"], ["3", "3 · 有色金属矿产"],
  ["4", "4 · 贵金属、铂族金属矿产"], ["5", "5 · 稀有稀土及分散元素矿产"],
  ["6", "6 · 非金属矿产"], ["7", "7 · 建材矿产"], ["8", "8 · 水气矿产"],
];
/** @type {Array<[string, string]>} */
const EXPLORATION_TRANSFER_OPTIONS = [
  ["1", "1 · 申请在先（仅适用于 2020 年 5 月 1 日前批准设立的探矿权）"],
  ["2", "2 · 招标"], ["3", "3 · 拍卖"], ["4", "4 · 挂牌"], ["5", "5 · 协议出让"],
  ["6", "6 · 政府出资（仅适用于 2020 年 5 月 1 日前批准设立的探矿权）"],
];
/** @type {Array<[string, string]>} */
const MINING_TRANSFER_OPTIONS = [
  ["1", "1 · 探矿权转采矿权"], ["2", "2 · 协议出让"],
  ["3", "3 · 招标拍卖挂牌（仅适用于 2020 年 5 月 1 日前批准设立的采矿权）"],
  ["4", "4 · 招标"], ["5", "5 · 拍卖"], ["6", "6 · 挂牌"],
];

/** @type {Map<string, GeneratorFormConfig>} */
const CONFIGS = new Map();
const telegraphCodebook = createTelegraphCodebook(TELEGRAPH_CHARACTERS);

/** @param {number} maximum */
function randomIndex(maximum) {
  if (globalThis.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    globalThis.crypto.getRandomValues(values);
    return values[0] % maximum;
  }
  return Math.floor(Math.random() * maximum);
}

/** @param {string} alphabet @param {number} length */
function randomCharacters(alphabet, length) {
  return Array.from({ length }, () => alphabet[randomIndex(alphabet.length)]).join("");
}

/** @param {number} length */
function randomSerial(length) {
  const value = randomCharacters(DIGITS, length);
  if (!/^0+$/.test(value)) return value;
  return `${NON_ZERO_DIGITS[randomIndex(NON_ZERO_DIGITS.length)]}${value.slice(1)}`;
}

/** @param {string} sex */
function personSerial(sex) {
  const parity = sex.toLowerCase() === "female" ? "02468" : "13579";
  const serial = `${randomCharacters(DIGITS, 2)}${parity[randomIndex(parity.length)]}`;
  return serial === "000" ? "002" : serial;
}

/** @param {string} raw */
function dateDigits(raw) {
  return raw.replaceAll("-", "");
}

/** @param {string} raw @param {boolean} [allowLegacy] */
function citizenIdentityError(raw, allowLegacy = false) {
  const value = compactNumber(raw).toUpperCase();
  if (allowLegacy && /^\d{15}$/.test(value)) {
    const century = Number(value.slice(12)) >= 996 ? "18" : "19";
    return parseFullDate(century + value.slice(6, 12)).valid && value.slice(12) !== "000"
      ? "" : "公民身份号码中的出生日期或顺序码不符合编码规则。";
  }
  if (!/^\d{17}[\dX]$/.test(value)) return "请输入完整的 18 位公民身份号码。";
  if (!parseFullDate(value.slice(6, 14)).valid || value.slice(14, 17) === "000") {
    return "公民身份号码中的出生日期或顺序码不符合编码规则。";
  }
  return checkMod112(value) ? "" : "公民身份号码的校验码不正确，请核对输入。";
}

/** @param {string} raw */
function permanentResident2023Error(raw) {
  const value = compactNumber(raw).toUpperCase();
  if (!/^9\d{16}[\dX]$/.test(value)) return "请输入完整的 18 位 2023 版外国人永久居留身份证号码。";
  if (!APPLICATION_PROVINCE_CODES.has(value.slice(1, 3))) return "首次申领地省级代码不符合编码规则。";
  if (!parseFullDate(value.slice(6, 14)).valid || value.slice(14, 17) === "000") {
    return "号码中的出生日期或顺序码不符合编码规则。";
  }
  return checkMod112(value) ? "" : "号码的校验码不正确，请核对输入。";
}

/** @param {string} raw */
function verifiedPermanentResident2023(raw) {
  const error = permanentResident2023Error(raw);
  if (error) throw new Error(error);
  return compactNumber(raw).toUpperCase();
}

/** @param {string} raw @param {boolean} [allowLegacy] */
function verifiedCitizenIdentity(raw, allowLegacy = false) {
  const error = citizenIdentityError(raw, allowLegacy);
  if (error) throw new Error(error);
  return compactNumber(raw).toUpperCase();
}

/** @param {string} raw */
function unifiedSocialCreditError(raw) {
  const value = compactNumber(raw).toUpperCase();
  if (!/^[159Y][1239][0-9A-HJ-NP-RTUWXY]{16}$/.test(value)) return "请输入完整的 18 位统一社会信用代码。";
  return checkUnifiedSocialCredit(value) ? "" : "统一社会信用代码的本体代码或校验码不正确。";
}

/** @param {string} raw */
function verifiedUnifiedSocialCredit(raw) {
  const error = unifiedSocialCreditError(raw);
  if (error) throw new Error(error);
  return compactNumber(raw).toUpperCase();
}

/** @param {string} raw */
function fixedPollutantSourceError(raw) {
  const value = compactNumber(raw).toUpperCase();
  if (!/^[159Y][1239][0-9A-HJ-NP-RTUWXY]{16}(?!000)\d{3}[LP]$/.test(value)) {
    return "请输入完整的 22 位固定污染源代码。";
  }
  return unifiedSocialCreditError(value.slice(0, 18));
}

/** @param {string} raw */
function verifiedFixedPollutantSource(raw) {
  const error = fixedPollutantSourceError(raw);
  if (error) throw new Error(error);
  return compactNumber(raw).toUpperCase();
}

/** @param {string} body17 */
function unifiedSocialCredit(body17) {
  const total = [...body17].reduce((sum, character, index) => {
    return sum + USCC_CHARACTERS.indexOf(character) * USCC_WEIGHTS[index];
  }, 0);
  return `${body17}${USCC_CHARACTERS[(31 - (total % 31)) % 31]}`;
}

/** @param {string} body */
function organizationCode(body) {
  return `${body}${calculateOrganizationCodeCheck(body)}`;
}

/** @param {string} body */
function isbn13(body) {
  const total = [...body].reduce((sum, character, index) => sum + Number(character) * (index % 2 ? 3 : 1), 0);
  return `${body}${(10 - (total % 10)) % 10}`;
}

/** @param {string} body */
function issn(body) {
  const total = [...body].reduce((sum, character, index) => sum + Number(character) * (8 - index), 0);
  const remainder = (11 - (total % 11)) % 11;
  return `${body}${remainder === 10 ? "X" : remainder}`;
}

/** @param {string} body */
function patentApplication(body) {
  const weights = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5];
  const total = [...body].reduce((sum, character, index) => sum + Number(character) * weights[index], 0);
  const remainder = total % 11;
  return `${body}${remainder === 10 ? "X" : remainder}`;
}

/** @param {string} source */
function vin(source) {
  const total = [...source].reduce((sum, character, index) => {
    const value = /\d/.test(character) ? Number(character) : VIN_VALUES.get(character) ?? 0;
    return sum + value * VIN_WEIGHTS[index];
  }, 0);
  const check = total % 11;
  return `${source.slice(0, 8)}${check === 10 ? "X" : check}${source.slice(9)}`;
}

/** @param {string} id @param {GeneratorField[]} fields @param {GeneratorFormConfig["create"]} create @param {GeneratorFormConfig["randomized"]} [randomized] */
function configure(id, fields, create, randomized = true) {
  if (CONFIGS.has(id)) throw new Error(`生成表单重复注册：${id}`);
  CONFIGS.set(id, Object.freeze({ fields, create, randomized }));
}

/** @param {string} id @param {string} label @param {string} defaultValue @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function text(id, label, defaultValue, options = {}) {
  return { id, label, defaultValue, type: "text", ...options };
}

/** @param {string} id @param {string} label @param {string} defaultValue @param {ReadonlyArray<readonly [string, string]>} values @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function select(id, label, defaultValue, values, options = {}) {
  return { id, label, defaultValue, type: "select", options: values.map(([value, optionLabel]) => ({ value, label: optionLabel })), ...options };
}

/** @param {string} id @param {string} label @param {string} defaultValue @param {Array<[string, string]>} values @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function radio(id, label, defaultValue, values, options = {}) {
  return { id, label, defaultValue, type: "radio", options: values.map(([value, optionLabel]) => ({ value, label: optionLabel })), ...options };
}

/** @param {string} id @param {string} label @param {string} defaultValue @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function randomizable(id, label, defaultValue, options = {}) {
  return { id, label, defaultValue, type: "randomizable", inputType: "text", ...options };
}

/** @param {string} id @param {string} label @param {string} customValue @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function customRandom(id, label, customValue, options = {}) {
  return { id, label, defaultValue: RANDOM_FIELD_SENTINEL, customValue, type: "custom-random", inputType: "text", ...options };
}

/** @param {string} id @param {string} label @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function checkbox(id, label, options = {}) {
  return { id, label, defaultValue: "", type: "checkbox", ...options };
}

/** @param {string} id @param {string} label @param {string} defaultValue @param {ReadonlyArray<readonly [string, string]>} values @returns {GeneratorField} */
function customSelect(id, label, defaultValue, values, options = {}) {
  return {
    id,
    label,
    defaultValue,
    type: "custom-select",
    options: values.map(([value, optionLabel]) => ({ value, label: optionLabel })),
    ...options,
  };
}

/** @param {number} [minimum] */
function yearValue(minimum = 1900) {
  return String(Math.max(minimum, Math.min(new Date().getFullYear(), 2099)));
}

/** @param {number} [minimum] @param {string} [id] @param {string} [label] @param {number} [maximum] @returns {GeneratorField} */
function yearField(minimum = 1900, id = "year", label = "年份", maximum = 2099) {
  const values = Array.from({ length: maximum - minimum + 1 }, (_, index) => {
    const value = String(maximum - index);
    return /** @type {[string, string]} */ ([value, value]);
  });
  const defaultValue = String(Math.min(maximum, Number(yearValue(minimum))));
  return select(id, label, defaultValue, values);
}

/** @param {string} [id] @param {string} [label] @returns {GeneratorField} */
function monthField(id = "month", label = "月份") {
  return select(id, label, String(new Date().getMonth() + 1).padStart(2, "0"), Array.from({ length: 12 }, (_, index) => {
    const value = String(index + 1).padStart(2, "0");
    return /** @type {[string, string]} */ ([value, `${index + 1} 月`]);
  }));
}

/** @param {string} [id] @param {string} [label] @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function dateField(id = "date", label = "出生日期", options = {}) {
  return { id, label, defaultValue: "1990-01-01", type: "date", min: 1800, max: 2099, ...options };
}

function localDateValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const acceptedProvinceCodes = PROVINCE_CODES.filter((province) => {
  const prefix = Number(province.numeric.slice(0, 2));
  return prefix <= 65 || [71, 81, 82].includes(prefix);
});
/** @param {{ numeric: string, name: string }} province */
const generationProvinceName = (province) => province.numeric === "810000" ? "香港特别行政区"
  : province.numeric === "820000" ? "澳门特别行政区"
    : province.numeric === "710000" ? "台湾地区"
      : province.name;
/** @type {Array<[string, string]>} */
const PROVINCE_OPTIONS = acceptedProvinceCodes.map((province) => [province.abbreviation, generationProvinceName(province)]);
/** @type {Array<[string, string]>} */
const RADIO_APPROVAL_REGION_OPTIONS = acceptedProvinceCodes.map((province) => /** @type {[string, string]} */ ([province.numeric.slice(0, 2), `${province.numeric.slice(0, 2)} - ${generationProvinceName(province)}`]))
  .concat([["99", "99 - 境外其他国家和地区"]]);
/** @type {Array<[string, string]>} */
const PROVINCE_ALPHA_OPTIONS = acceptedProvinceCodes.map((province) => [province.alpha, `${province.alpha} - ${generationProvinceName(province)}`]);
/** @type {Array<[string, string]>} */
const MAINLAND_ID_PREFIX_OPTIONS = acceptedProvinceCodes
  .filter((province) => Number(province.numeric.slice(0, 2)) <= 65)
  .map((province) => [province.numeric.slice(0, 2), `${province.numeric.slice(0, 2)} - ${province.name}`]);
/** @type {Array<[string, string]>} */
const SPECIAL_EQUIPMENT_AUTHORITY_OPTIONS = [
  ["10", "10 · 市场监管总局"],
  ...MAINLAND_ID_PREFIX_OPTIONS,
];
/** @type {Array<[string, string]>} */
const SKILL_EVALUATION_PROVINCE_OPTIONS = [
  ...PROVINCE_CODES
    .filter((province) => Number(province.numeric.slice(0, 2)) <= 65)
    .map((province) => /** @type {[string, string]} */ ([province.numeric.slice(0, 2), `${province.numeric.slice(0, 2)} · ${province.name}`])),
  ["66", "66 · 新疆生产建设兵团"],
  ...PROVINCE_CODES
    .filter((province) => [71, 81, 82].includes(Number(province.numeric.slice(0, 2))))
    .map((province) => /** @type {[string, string]} */ ([province.numeric.slice(0, 2), `${province.numeric.slice(0, 2)} · ${province.name}`])),
];

/** @type {Array<[string, string]>} */
const NATURAL_RESOURCE_TYPES = [
  ["00", "00 · 海域"], ["10", "10 · 无居民海岛"], ["11", "11 · 领海基点所在海岛"], ["12", "12 · 其他海岛"],
  ["20", "20 · 自然保护地"], ["21", "21 · 国家公园"], ["22", "22 · 自然保护区"], ["23", "23 · 自然公园"], ["24", "24 · 其他自然保护地"],
  ["30", "30 · 水流"], ["31", "31 · 河流"], ["32", "32 · 湖泊"], ["33", "33 · 水库水面"], ["34", "34 · 冰川及永久积雪"],
  ["40", "40 · 国务院确定的重点国有林区"], ["50", "50 · 湿地"], ["60", "60 · 森林"], ["70", "70 · 草原"],
  ["80", "80 · 荒地"], ["90", "90 · 探明储量的矿产资源"],
];

/** @type {Array<[string, string]>} */
const SURVEY_DESIGN_PROFESSIONS = [
  ["S", "S · 一级注册结构工程师"], ["S2", "S2 · 二级注册结构工程师"], ["AY", "AY · 注册土木工程师（岩土）"],
  ["F", "F · 注册化工工程师"], ["CN", "CN · 注册公用设备工程师（暖通空调）"],
  ["CS", "CS · 注册公用设备工程师（给水排水）"], ["CD", "CD · 注册公用设备工程师（动力）"],
  ["DF", "DF · 注册电气工程师（发输变电）"], ["DG", "DG · 注册电气工程师（供配电）"],
];

const SURVEY_REGION_OPTIONS = Object.fromEntries(SURVEY_DESIGN_PROFESSIONS.map(([profession]) => [
  profession,
  MAINLAND_ID_PREFIX_OPTIONS.flatMap(([value, label]) => profession === "S2" && value === "44"
    ? [{ value, label }, { value: "440", label: "440 - 深圳市（二级注册结构工程师）" }]
    : [{ value, label }]),
]));

/** @type {Array<[string, string]>} */
const CONSTRUCTION_SPECIAL_OPERATIONS = [
  ["01", "01 · 建筑电工"], ["02", "02 · 建筑架子工（普通脚手架）"], ["03", "03 · 建筑架子工（附着升降脚手架）"],
  ["04", "04 · 建筑起重司索信号工"], ["05", "05 · 建筑起重机械司机（塔式起重机）"],
  ["06", "06 · 建筑起重机械司机（施工升降机）"], ["07", "07 · 建筑起重机械司机（物料提升机）"],
  ["08", "08 · 建筑起重机械安装拆卸工（塔式起重机）"], ["09", "09 · 建筑起重机械安装拆卸工（施工升降机）"],
  ["10", "10 · 建筑起重机械安装拆卸工（物料提升机）"], ["11", "11 · 高处作业吊篮安装拆卸工"],
  ["99", "99 · 省级以上住房城乡建设主管部门认定的其他工种"],
];

/** 兽药批准文号地区顺序按 GB/T 2260 省级行政区顺序排列，代码值沿用农业主管部门编号表。 */
/** @type {Array<[string, string]>} */
const VETERINARY_PROVINCE_OPTIONS = [
  ["01", "01 · 北京市"], ["02", "02 · 天津市"], ["03", "03 · 河北省"], ["04", "04 · 山西省"],
  ["05", "05 · 内蒙古自治区"], ["06", "06 · 辽宁省"], ["07", "07 · 吉林省"], ["08", "08 · 黑龙江省"],
  ["09", "09 · 上海市"], ["10", "10 · 江苏省"], ["11", "11 · 浙江省"], ["12", "12 · 安徽省"],
  ["13", "13 · 福建省"], ["14", "14 · 江西省"], ["15", "15 · 山东省"], ["16", "16 · 河南省"],
  ["17", "17 · 湖北省"], ["18", "18 · 湖南省"], ["19", "19 · 广东省"], ["20", "20 · 广西壮族自治区"],
  ["21", "21 · 海南省"], ["23", "23 · 重庆市"], ["22", "22 · 四川省"], ["24", "24 · 贵州省"],
  ["25", "25 · 云南省"], ["26", "26 · 西藏自治区"], ["27", "27 · 陕西省"], ["28", "28 · 甘肃省"],
  ["29", "29 · 青海省"], ["30", "30 · 宁夏回族自治区"], ["31", "31 · 新疆维吾尔自治区"],
];

/** @type {Array<[string, string]>} */
const SEX_OPTIONS = [["male", "男"], ["female", "女"]];
/** @type {Array<[string, string]>} */
const DIRECTION_OPTIONS = [["1", "进口"], ["0", "出口"]];
const ALNUM_PATTERN = "[0-9A-HJ-NP-Z]+";
/** @type {Array<[string, string]>} */
const FOOD_CATEGORY_OPTIONS = [
  ["101", "101 · 粮食加工品"], ["102", "102 · 食用油、油脂及其制品"], ["103", "103 · 调味品"], ["104", "104 · 肉制品"], ["105", "105 · 乳制品"], ["106", "106 · 饮料"], ["107", "107 · 方便食品"], ["108", "108 · 饼干"], ["109", "109 · 罐头"], ["110", "110 · 冷冻饮品"], ["111", "111 · 速冻食品"], ["112", "112 · 薯类和膨化食品"], ["113", "113 · 糖果制品"], ["114", "114 · 茶叶及相关制品"], ["115", "115 · 酒类"], ["116", "116 · 蔬菜制品"], ["117", "117 · 水果制品"], ["118", "118 · 炒货食品及坚果制品"], ["119", "119 · 蛋制品"], ["120", "120 · 可可及焙烤咖啡产品"], ["121", "121 · 食糖"], ["122", "122 · 水产制品"], ["123", "123 · 淀粉及淀粉制品"], ["124", "124 · 糕点"], ["125", "125 · 豆制品"], ["126", "126 · 蜂产品"], ["127", "127 · 保健食品"], ["128", "128 · 特殊医学用途配方食品"], ["129", "129 · 婴幼儿配方食品"], ["130", "130 · 特殊膳食食品"], ["131", "131 · 其他食品"], ["201", "201 · 食品添加剂"], ["202", "202 · 食品用香精"], ["203", "203 · 复配食品添加剂"],
];
/** @type {Array<[string, string]>} */
const USCC_DEPARTMENT_OPTIONS = [
  ["1", "1 · 机构编制"], ["2", "2 · 外交"], ["3", "3 · 司法行政"], ["4", "4 · 文化"],
  ["5", "5 · 民政"], ["6", "6 · 旅游"], ["7", "7 · 宗教"], ["8", "8 · 工会"],
  ["9", "9 · 市场监督管理"], ["A", "A · 中央军委改革和编制办公室"], ["N", "N · 农业"], ["Y", "Y · 其他"],
];
/** @type {Record<string, Array<[string, string]>>} */
const USCC_ORGANIZATION_TYPE_OPTIONS = {
  1: [["1", "1 · 机关"], ["2", "2 · 事业单位"], ["3", "3 · 编办直接管理机构编制的群众团体"], ["9", "9 · 其他"]],
  2: [["1", "1 · 外国常驻新闻机构"], ["9", "9 · 其他"]],
  3: [
    ["1", "1 · 律师执业机构"], ["2", "2 · 公证处"], ["3", "3 · 基层法律服务所"],
    ["4", "4 · 司法鉴定机构"], ["5", "5 · 仲裁委员会"], ["9", "9 · 其他"],
  ],
  4: [["1", "1 · 外国在华文化中心"], ["9", "9 · 其他"]],
  5: [["1", "1 · 社会团体"], ["2", "2 · 民办非企业单位"], ["3", "3 · 基金会"], ["9", "9 · 其他"]],
  6: [["1", "1 · 外国旅游部门常驻代表机构"], ["2", "2 · 港澳台地区旅游部门常驻内地（大陆）代表机构"], ["9", "9 · 其他"]],
  7: [["1", "1 · 宗教活动场所"], ["2", "2 · 宗教院校"], ["9", "9 · 其他"]],
  8: [["1", "1 · 基层工会"], ["9", "9 · 其他"]],
  9: [["1", "1 · 企业"], ["2", "2 · 个体工商户"], ["3", "3 · 农民专业合作社"]],
  A: [["1", "1 · 军队事业单位"], ["9", "9 · 其他"]],
  N: [["1", "1 · 组级集体经济组织"], ["2", "2 · 村级集体经济组织"], ["3", "3 · 乡镇级集体经济组织"], ["9", "9 · 其他"]],
  Y: [["1", "1 · 其他"]],
};
const USCC_ORGANIZATION_TYPE_GROUPS = Object.fromEntries(
  Object.entries(USCC_ORGANIZATION_TYPE_OPTIONS).map(([department, options]) => [
    department,
    options.map(([value, label]) => ({ value, label })),
  ]),
);

/** @type {Array<[string, string]>} */
const FINANCIAL_PRIMARY_OPTIONS = [
  ["A", "A · 货币当局"],
  ["B", "B · 监管当局"],
  ["C", "C · 银行业存款类金融机构"],
  ["D", "D · 银行业非存款类金融机构"],
  ["E", "E · 证券业金融机构"],
  ["F", "F · 保险业金融机构"],
  ["G", "G · 交易及结算类金融机构"],
  ["H", "H · 金融控股公司"],
  ["Z", "Z · 其他"],
];
/** @type {Record<string, Array<[string, string]>>} */
const FINANCIAL_SECONDARY_OPTIONS = {
  A: [["1", "1 · 中国人民银行"], ["2", "2 · 国家外汇管理局"]],
  B: [["1", "1 · 中国银行业监督管理委员会"], ["2", "2 · 中国证券监督管理委员会"], ["3", "3 · 中国保险监督管理委员会"]],
  C: [["1", "1 · 银行"], ["2", "2 · 城市信用合作社（含联社）"], ["3", "3 · 农村信用合作社（含联社）"], ["4", "4 · 农村资金互助社"], ["5", "5 · 财务公司"]],
  D: [["1", "1 · 信托公司"], ["2", "2 · 金融资产管理公司"], ["3", "3 · 金融租赁公司"], ["4", "4 · 汽车金融公司"], ["5", "5 · 贷款公司"], ["6", "6 · 货币经纪公司"]],
  E: [["1", "1 · 证券公司"], ["2", "2 · 证券投资基金管理公司"], ["3", "3 · 期货公司"], ["4", "4 · 投资咨询公司"]],
  F: [["1", "1 · 财产保险公司"], ["2", "2 · 人身保险公司"], ["3", "3 · 再保险公司"], ["4", "4 · 保险资产管理公司"], ["5", "5 · 保险经纪公司"], ["6", "6 · 保险代理公司"], ["7", "7 · 保险公估公司"], ["8", "8 · 企业年金"]],
  G: [["1", "1 · 交易所"], ["2", "2 · 登记结算类机构"]],
  H: [["1", "1 · 中央金融控股公司"], ["2", "2 · 其他金融控股公司"]],
  Z: [["1", "1 · 小额贷款公司"]],
};
const FINANCIAL_SECONDARY_OPTION_GROUPS = Object.fromEntries(Object.entries(FINANCIAL_SECONDARY_OPTIONS)
  .map(([primary, options]) => [primary, options.map(([value, label]) => ({ value, label }))]));

/** @type {GeneratorField[]} */
const ISBN_PUBLISHER_FIELDS = [
  select("publisherLength", "出版者号长度", "4", [["2", "2 位（00～09）"], ["3", "3 位（100～499）"], ["4", "4 位（5000～7999）"], ["5", "5 位（80000～89999）"], ["6", "6 位（900000～999999）"]]),
  text("publisher2", "出版者号", "03", { pattern: "0[0-9]", maxLength: 2, inputMode: "numeric", when: { field: "publisherLength", values: ["2"] }, hint: "由 ISBN 管理机构分配" }),
  text("publisher3", "出版者号", "302", { pattern: "[1-4][0-9]{2}", maxLength: 3, inputMode: "numeric", when: { field: "publisherLength", values: ["3"] }, hint: "由 ISBN 管理机构分配" }),
  text("publisher4", "出版者号", "7302", { pattern: "[5-7][0-9]{3}", maxLength: 4, inputMode: "numeric", when: { field: "publisherLength", values: ["4"] }, hint: "由 ISBN 管理机构分配" }),
  text("publisher5", "出版者号", "80000", { pattern: "8[0-9]{4}", maxLength: 5, inputMode: "numeric", when: { field: "publisherLength", values: ["5"] }, hint: "由 ISBN 管理机构分配" }),
  text("publisher6", "出版者号", "900000", { pattern: "9[0-9]{5}", maxLength: 6, inputMode: "numeric", when: { field: "publisherLength", values: ["6"] }, hint: "由 ISBN 管理机构分配" }),
];

/** @param {Record<string, string>} values */
function createChinaIsbn(values) {
  const publisherLength = Number(values.publisherLength);
  const publisher = values[`publisher${publisherLength}`];
  const publication = randomSerial(8 - publisherLength);
  const number = isbn13(`${values.prefix}${values.group}${publisher}${publication}`);
  return {
    number,
    standard: `ISBN ${values.prefix}-${values.group}-${publisher}-${publication}-${number.at(-1)}`,
  };
}

/** @type {Array<[string, string]>} */
const VAT_INVOICE_TYPE_OPTIONS = [
  ["04", "04 · 增值税普通发票（折叠票，二联）"],
  ["05", "05 · 增值税普通发票（折叠票，五联）"],
  ["06", "06 · 增值税普通发票（卷票，57 mm）"],
  ["07", "07 · 增值税普通发票（卷票，76 mm）"],
  ["13", "13 · 增值税电子专用发票"],
];

/** @type {Record<string, Array<[string, string]>>} */
const DEGREE_CERTIFICATE_OPTION_GROUPS = {
  "4": [
    ["ordinary", "普通学士学位"], ["double", "普通学士学位（双学位）"], ["second", "普通学士学位（第二学位）"],
    ["adult", "成人高等教育学士学位"], ["selfStudy", "高等教育自学考试学士学位"],
    ["professional", "专业学位"], ["international", "来华留学人员学士学位"],
  ],
  "3": [
    ["ordinary", "普通硕士学位"], ["professional", "专业学位"],
    ["teacherMaster", "两课教师、中职教师或高校教师硕士学位"],
    ["equivalent", "具有研究生毕业同等学力人员所获硕士学位"], ["international", "来华留学人员硕士学位"],
  ],
  "2": [
    ["ordinary", "普通博士学位"], ["professional", "专业学位"],
    ["equivalent", "具有研究生毕业同等学力人员所获博士学位"], ["international", "来华留学人员博士学位"],
  ],
};
const DEGREE_CERTIFICATE_OPTION_GROUP_OBJECTS = Object.fromEntries(Object.entries(DEGREE_CERTIFICATE_OPTION_GROUPS)
  .map(([level, options]) => [level, options.map(([value, label]) => ({ value, label }))]));
/** @type {Array<[string, string]>} */
const PROFESSIONAL_DEGREE_OPTIONS = [
  ["F", "F · 法律硕士"], ["Y", "Y · 教育硕士"], ["C", "C · 工程硕士"],
  ["J", "J · 建筑学硕士或学士"], ["A", "A · 农业推广硕士"], ["B", "B · 兽医博士或硕士"],
  ["L", "L · 临床医学博士或硕士"], ["D", "D · 口腔医学博士或硕士"], ["G", "G · 公共卫生硕士"],
  ["E", "E · 公共管理硕士"], ["S", "S · 工商管理硕士（MBA）"], ["I", "I · 高级管理人员工商管理硕士（EMBA）"],
  ["K", "K · 会计硕士"],
];
/** @type {Record<string, Array<{ value: string, label: string }>>} */
const PROFESSIONAL_DEGREE_OPTION_GROUPS = {
  "4": PROFESSIONAL_DEGREE_OPTIONS.filter(([code]) => code === "J").map(([value, label]) => ({ value, label })),
  "3": PROFESSIONAL_DEGREE_OPTIONS.map(([value, label]) => ({ value, label })),
  "2": PROFESSIONAL_DEGREE_OPTIONS.filter(([code]) => ["B", "L", "D"].includes(code)).map(([value, label]) => ({ value, label })),
};

const HIGHER_EDUCATION_LEVEL_OPTIONS = [
  { value: "01", label: "博士研究生" }, { value: "02", label: "硕士研究生" },
  { value: "04", label: "第二学士学位" }, { value: "05", label: "本科" }, { value: "06", label: "专科（含高职）" },
];
const HIGHER_EDUCATION_LEVEL_OPTIONS_BY_TYPE = Object.fromEntries([
  ["1", HIGHER_EDUCATION_LEVEL_OPTIONS],
  ...["5", "7", "8"].map((type) => [type, HIGHER_EDUCATION_LEVEL_OPTIONS.filter(({ value }) => ["05", "06"].includes(value))]),
  ["9", HIGHER_EDUCATION_LEVEL_OPTIONS.filter(({ value }) => value !== "04")],
]);

/** @type {Array<[string, string]>} */
const FIXED_ASSET_DEPARTMENT_OPTIONS = [
  ["02", "02 · 外交部"], ["04", "04 · 国家发展改革委"], ["05", "05 · 教育部"],
  ["06", "06 · 科技部"], ["07", "07 · 工业和信息化部"], ["08", "08 · 国家民委"],
  ["09", "09 · 公安部"], ["10", "10 · 国家安全部"], ["11", "11 · 民政部"],
  ["12", "12 · 司法部"], ["13", "13 · 财政部"], ["14", "14 · 人力资源社会保障部"],
  ["15", "15 · 自然资源部"], ["16", "16 · 生态环境部"], ["17", "17 · 住房城乡建设部"],
  ["18", "18 · 交通运输部"], ["19", "19 · 水利部"], ["20", "20 · 农业农村部"],
  ["21", "21 · 商务部"], ["22", "22 · 文化和旅游部"], ["23", "23 · 国家卫生健康委"],
  ["24", "24 · 退役军人事务部"], ["25", "25 · 应急管理部"], ["26", "26 · 中国人民银行"],
  ["27", "27 · 审计署"], ["28", "28 · 国务院国资委"], ["29", "29 · 海关总署"],
  ["30", "30 · 税务总局"], ["31", "31 · 市场监管总局"], ["32", "32 · 广电总局"],
  ["33", "33 · 体育总局"], ["34", "34 · 国家统计局"], ["35", "35 · 国家国际发展合作署"],
  ["36", "36 · 国家医保局"], ["38", "38 · 国管局"], ["39", "39 · 国家新闻出版署"],
  ["40", "40 · 国家版权局"], ["41", "41 · 国家宗教事务局"], ["42", "42 · 国务院港澳办"],
  ["44", "44 · 国务院侨办"], ["45", "45 · 国务院台办"], ["46", "46 · 国家网信办"],
  ["47", "47 · 国务院新闻办"], ["54", "54 · 中国气象局"], ["55", "55 · 金融监管部门（原银保监会代码）"],
  ["56", "56 · 中国证监会"], ["59", "59 · 国家粮食和储备局"], ["60", "60 · 国家能源局"],
  ["61", "61 · 国家国防科工局"], ["62", "62 · 国家烟草专卖局"], ["63", "63 · 国家移民管理局"],
  ["64", "64 · 国家林草局"], ["65", "65 · 国家铁路局"], ["66", "66 · 中国民航局"],
  ["67", "67 · 国家邮政局"], ["68", "68 · 国家文物局"], ["69", "69 · 国家中医药管理局"],
  ["70", "70 · 煤矿安全监管部门（原煤矿安监局代码）"], ["71", "71 · 国家外汇管理局"],
  ["72", "72 · 国家药监局"], ["73", "73 · 国家知识产权局"], ["75", "75 · 国家档案局"],
  ["76", "76 · 国家保密局"], ["77", "77 · 国家密码管理局"], ["79", "79 · 中央编办"],
  ["89", "89 · 审批局、政务服务管理局或大数据局"], ["99", "99 · 其他未列入编码表的业务部门"],
];
const FIXED_ASSET_PROJECT_TYPE_OPTIONS = {
  public: [
    ["01", "01 · 基本建设项目"], ["02", "02 · 技术改造项目"], ["03", "03 · 单纯购置项目"],
    ["04", "04 · 信息化项目"], ["05", "05 · 其他项目"],
  ],
  classified: [
    ["11", "11 · 涉密基本建设项目"], ["12", "12 · 涉密技术改造项目"], ["13", "13 · 涉密单纯购置项目"],
    ["14", "14 · 涉密信息化项目"], ["15", "15 · 涉密其他项目"],
  ],
};
const FIXED_ASSET_PROJECT_TYPE_GROUPS = Object.fromEntries(Object.entries(FIXED_ASSET_PROJECT_TYPE_OPTIONS)
  .map(([kind, options]) => [kind, options.map(([value, label]) => ({ value, label }))]));

/** 旅行社许可证沿用主管部门公布的省市拼音代码，并按行政区划代码顺序排列。 */
const TRAVEL_REGION_OPTIONS = [
  ["BJ", "北京市"], ["TJ", "天津市"], ["HE", "河北省"], ["SX", "山西省"], ["NM", "内蒙古自治区"],
  ["LN", "辽宁省"], ["JL", "吉林省"], ["HLJ", "黑龙江省"], ["SH", "上海市"], ["JS", "江苏省"],
  ["ZJ", "浙江省"], ["AH", "安徽省"], ["FJ", "福建省"], ["JX", "江西省"], ["SD", "山东省"],
  ["HEN", "河南省"], ["HUB", "湖北省"], ["HUN", "湖南省"], ["GD", "广东省"], ["GX", "广西壮族自治区"],
  ["HAN", "海南省"], ["CQ", "重庆市"], ["SC", "四川省"], ["GZ", "贵州省"], ["YN", "云南省"],
  ["XZ", "西藏自治区"], ["SN", "陕西省"], ["GS", "甘肃省"], ["QH", "青海省"], ["NX", "宁夏回族自治区"],
  ["XJ", "新疆维吾尔自治区"],
].map(([value, name]) => /** @type {[string, string]} */ ([value, `${value} · ${name}`]));


/** @type {Array<[string, string]>} */
const UNDERGRADUATE_DISCIPLINE_OPTIONS = [
  ["01", "01 · 哲学"], ["02", "02 · 经济学"], ["03", "03 · 法学"], ["04", "04 · 教育学"],
  ["05", "05 · 文学"], ["06", "06 · 历史学"], ["07", "07 · 理学"], ["08", "08 · 工学"],
  ["09", "09 · 农学"], ["10", "10 · 医学"], ["12", "12 · 管理学"], ["13", "13 · 艺术学"], ["14", "14 · 交叉学科"],
];
/** @type {Array<[string, string]>} */
const GRADUATE_DISCIPLINE_OPTIONS = [
  ...UNDERGRADUATE_DISCIPLINE_OPTIONS.slice(0, 10),
  ["11", "11 · 军事学"],
  ...UNDERGRADUATE_DISCIPLINE_OPTIONS.slice(10),
];
const VOCATIONAL_CATEGORY_NAMES = [
  "农林牧渔大类", "资源环境与安全大类", "能源动力与材料大类", "土木建筑大类", "水利大类",
  "装备制造大类", "生物与化工大类", "轻工纺织大类", "食品药品与粮食大类", "交通运输大类",
  "电子与信息大类", "医药卫生大类", "财经商贸大类", "旅游大类", "文化艺术大类",
  "新闻传播大类", "教育与体育大类", "公安与司法大类", "公共管理与服务大类",
];
/** @param {number} start */
const vocationalCategoryOptions = (start) => VOCATIONAL_CATEGORY_NAMES.map((name, index) => {
  const code = String(start + index);
  return { value: code, label: `${code} · ${name}` };
});
const VOCATIONAL_LEVEL_OPTIONS = [
  { value: "中等职业教育", label: "中等职业教育" },
  { value: "高等职业教育专科", label: "高等职业教育专科" },
  { value: "高等职业教育本科", label: "高等职业教育本科" },
];
const VOCATIONAL_CATEGORIES_BY_LEVEL = {
  中等职业教育: vocationalCategoryOptions(61),
  高等职业教育专科: vocationalCategoryOptions(41),
  高等职业教育本科: vocationalCategoryOptions(21),
};

/** @param {Array<[string, string]>} options */
const toOptions = (options) => options.map(([value, label]) => ({ value, label }));

/** @param {string} id @param {string} label @param {"nationalCode" | "identifier"} format @param {string} defaultValue */
function institutionField(id, label, format, defaultValue) {
  return { id, label, defaultValue, type: /** @type {const} */ ("institution"), institutionFormat: format, defaultProvince: "11" };
}

/** @param {"undergraduate" | "vocational" | "graduate"} kind @param {string} defaultValue @returns {GeneratorField} */
function specialtyField(kind, defaultValue) {
  if (kind === "vocational") {
    return {
      id: "code", label: "专业目录选择", defaultValue, type: /** @type {const} */ ("specialty"), specialtyKind: kind,
      levelOptions: VOCATIONAL_LEVEL_OPTIONS, categoryOptionsByLevel: VOCATIONAL_CATEGORIES_BY_LEVEL,
    };
  }
  const categories = kind === "undergraduate" ? UNDERGRADUATE_DISCIPLINE_OPTIONS : GRADUATE_DISCIPLINE_OPTIONS;
  return {
    id: "code", label: "专业目录选择", defaultValue, type: /** @type {const} */ ("specialty"), specialtyKind: kind,
    categoryOptions: toOptions(categories),
  };
}

/** @param {string} [id] @param {string} [label] @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function provinceField(id = "province", label = "省级行政区", options = {}) {
  return select(id, label, "京", PROVINCE_OPTIONS, options);
}

/** @param {string} [id] @param {string} [label] @returns {GeneratorField} */
function provinceAlphaField(id = "provinceAlpha", label = "省级行政区") {
  return select(id, label, "BJ", PROVINCE_ALPHA_OPTIONS);
}

/** @param {string} [id] @param {string} [label] @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function provinceNumericField(id = "provinceCode", label = "省级代码", options = {}) {
  return { id, label, defaultValue: "11", type: "region", regionFormat: "prefix2", ...options };
}

/** @param {string} [id] @param {string} [label] @param {Partial<GeneratorField>} [options] @returns {GeneratorField} */
function areaField(id = "areaCode", label = "县级行政区划代码", options = {}) {
  const regionFormat = options.regionFormat ?? "full";
  const generationFallback = options.generationFallback ?? options.defaultValue ?? ({
    full: "110105",
    prefix2: "11",
    prefix4: "1101",
    shortName: "京朝阳",
  }[regionFormat] ?? "110105");
  return { id, label, defaultValue: "110105", type: "region", regionFormat: "full", ...options, generationFallback };
}

/** @param {string} areaCode */
function provinceAbbreviationForArea(areaCode) {
  return PROVINCE_CODES.find((province) => province.numeric.slice(0, 2) === areaCode.slice(0, 2))?.abbreviation ?? "";
}

/** @param {string} abbreviation */
function provinceNumericPrefixForAbbreviation(abbreviation) {
  return PROVINCE_CODES.find((province) => province.abbreviation === abbreviation)?.numeric.slice(0, 2) ?? "";
}

/** @param {Record<string, string>} values */
function citizen(values) {
  const date = dateDigits(values.birthDate);
  if (values.version === "15") {
    const female = values.sex.toLowerCase() === "female";
    const centenarianSequences = female ? ["996", "998"] : ["997", "999"];
    const sequence = Number(date.slice(0, 4)) < 1900
      ? centenarianSequences[randomIndex(centenarianSequences.length)]
      : String(randomIndex(female ? 497 : 498) * 2 + (female ? 2 : 1)).padStart(3, "0");
    return `${values.areaCode}${date.slice(2)}${sequence}`;
  }
  const body = `${values.areaCode}${date}${personSerial(values.sex)}`;
  return `${body}${calculateMod112(body)}`;
}

/**
 * 仅供依赖公民身份号码的类型使用；默认按内容生成，也可选择手动输入完整号码。
 * @param {{ when?: { field: string, values: string[] }, allowLegacy?: boolean }} [options]
 * @returns {GeneratorField[]}
 */
function citizenIdentityFields(options = {}) {
  const when = options.when;
  const generated = { when, unless: { field: "identityManual", values: ["true"] } };
  return [
    radio("identityManual", "公民身份号码字段来源", "false", [["false", "按内容生成"], ["true", "手动输入"]], { when }),
    text("identityNumber", "公民身份号码", "11010519491231002X", {
      pattern: options.allowLegacy ? "[0-9]{15}|[0-9]{17}[0-9Xx]" : "[0-9]{17}[0-9Xx]",
      maxLength: 18,
      validate: (value) => citizenIdentityError(value, options.allowLegacy),
      whenAll: [...(when ? [when] : []), { field: "identityManual", values: ["true"] }],
    }),
    areaField("identityArea", "身份号码地址（县级行政区划）", generated),
    dateField("identityBirth", "出生日期", generated),
    select("identitySex", "性别", "male", SEX_OPTIONS, generated),
  ];
}

/** @param {Record<string, string>} values @param {boolean} [allowLegacy] */
function embeddedCitizenIdentity(values, allowLegacy = false) {
  if (values.identityManual === "true") return verifiedCitizenIdentity(values.identityNumber, allowLegacy);
  return citizen({ version: "18", areaCode: values.identityArea, birthDate: values.identityBirth, sex: values.identitySex });
}

/** @param {Record<string, string>} values */
function stationarySource(values) {
  return `${verifiedUnifiedSocialCredit(values.uscc)}${randomSerial(3)}${values.specialMark}`;
}

// 跨类型共用字段与编排函数
const isbnBaseFields = [select("prefix", "ISBN 前缀", "978", [["978", "978"]]), select("group", "出版地区组号", "7", [["7", "7 · 中国大陆"]]), ...ISBN_PUBLISHER_FIELDS];

const travelFilingFields = [
  select("region", "所属旅行社许可地区", "BJ", TRAVEL_REGION_OPTIONS),
  select("business", "所属旅行社业务类别", "", [["", "一般旅行社业务"], ["CJ", "出境旅游业务"], ["WZ", "外商投资旅行社"]]),
  text("parentSerial", "所属旅行社许可证序号", "00001", { pattern: "[0-9]{5}", maxLength: 5, inputMode: "numeric" }),
  text("cityCode", "设立城市名称拼音字母代码", "BJ", { pattern: "[A-Za-z]{2,8}", maxLength: 8, hint: "该代码由省级文化和旅游主管部门确定，并无全国统一代码表" }),
];

const overseasCertificateFields = [
  radio("authority", "颁证机关", "provincial", [["provincial", "省级商务主管部门"], ["ministry", "商务部"]]),
  provinceNumericField("provinceCode", "省级商务主管部门所在地", { when: { field: "authority", values: ["provincial"] } }),
  yearField(2009, "year", "颁证年份"),
];

/** @param {Record<string, string>} values */
const overseasCertificateNumber = (values) => {
  const location = values.authority === "ministry" ? "1000" : `${values.provinceCode}00`;
  return `${location}${values.year}${randomSerial(5)}`;
};

const parcelFields = [areaField(), text("cadastral", "地籍区代码", "001", { pattern: "[0-9]{3}", maxLength: 3, hint: "由所在地不动产登记机构按地籍区划编制" }), text("subCadastral", "地籍子区代码", "001", { pattern: "[0-9]{3}", maxLength: 3, hint: "由所在地不动产登记机构按地籍子区编制" }), select("parcelType", "宗地特征码", "ZB", [["GA", "国家土地所有权宗地"], ["JA", "集体土地所有权宗地"], ["ZB", "建设用地使用权宗地（地表）"], ["ZS", "建设用地使用权宗地（地上）"], ["ZX", "建设用地使用权宗地（地下）"], ["ZC", "宅基地使用权宗地"], ["ZD", "土地承包经营权宗地（耕地）"], ["ZE", "土地承包经营权宗地（林地）"], ["ZF", "土地承包经营权宗地（草地）"], ["ZL", "林地使用权宗地"], ["ZN", "农用地使用权宗地（非林地）"], ["ZH", "海域使用权宗海"], ["ZG", "无居民海岛使用权海岛"], ["ZW", "使用权未确定或有争议的宗地"], ["ZY", "其他使用权宗地"]]), select("attachmentType", "定着物特征码", "F", [["F", "房屋等建筑物、构筑物"], ["L", "森林或林木"], ["Q", "其他类型定着物"], ["W", "无定着物"]])];

// 身份证件
configure("resident-id", [
  select("version", "编码版本", "18", [["18", "第二代（18位）"], ["15", "第一代（15位）"]]),
  areaField("areaCode", "地址码（县级行政区划）"),
  dateField("birthDate", "出生日期"),
  select("sex", "性别", "male", SEX_OPTIONS),
], citizen);
configure("hk-macau-residence", [select("areaCode", "居民来源", "810000", [["810000", "香港居民"], ["820000", "澳门居民"]]), dateField("birthDate"), select("sex", "性别", "male", SEX_OPTIONS)], (values) => {
  const body = `${values.areaCode}${dateDigits(values.birthDate)}${personSerial(values.sex)}`;
  return `${body}${calculateMod112(body)}`;
});
configure("taiwan-residence", [dateField("birthDate"), select("sex", "性别", "male", SEX_OPTIONS)], (values) => {
  const body = `830000${dateDigits(values.birthDate)}${personSerial(values.sex)}`;
  return `${body}${calculateMod112(body)}`;
});
configure("permanent-resident", [
  select("version", "证件版本", "2023", [["2023", "2023 版（18 位）"], ["2004", "2004/2017 版（15位）"]]),
  provinceNumericField("applicationProvince", "首次申领地（省级行政区）"),
  select("applicationOffice", "首次申领地后两位代码", "00", Array.from({ length: 100 }, (_, index) => {
    const value = String(index).padStart(2, "0");
    return [value, value];
  }), { when: { field: "version", values: ["2004"] } }),
  { id: "country", label: "国籍", defaultValue: "", generationFallback: "USA|840", type: "country", randomizeBlank: true },
  dateField("birthDate"),
  select("sex", "性别", "male", SEX_OPTIONS, { when: { field: "version", values: ["2023"] } }),
], (values) => {
  const [countryAlpha3, countryNumeric] = values.country.split("|");
  if (values.version === "2004") {
    const body = `${countryAlpha3}${values.applicationProvince}${values.applicationOffice}${dateDigits(values.birthDate).slice(2)}${randomSerial(1)}`;
    return `${body}${calculateIcao731(body)}`;
  }
  const body = `9${values.applicationProvince}${countryNumeric}${dateDigits(values.birthDate)}${personSerial(values.sex)}`;
  return `${body}${calculateMod112(body)}`;
});
configure("driver-file", [areaField("issuingArea", "发证机关行政区划")], (values) => `${values.issuingArea}${randomSerial(6)}`);
configure("chinese-telegraph-code", [
  text("characters", "汉字内容", "中国", {
    maxLength: 768, placeholder: "输入一个或多个汉字",
    hint: "支持连续输入多个汉字，最多 128 字；按中国大陆电码表逐字转换。",
    validate: telegraphCodebook.validate,
  }),
], values => telegraphCodebook.encode(values.characters), false);

// 教育
configure("degree-certificate", [
  radio("numberingRule", "编号规则", "current", [["current", "现行规则（2016 年起）"], ["historical", "历史规则（2006–2015 年）"]]),
  select("level", "学位级别", "4", [["4", "学士"], ["3", "硕士"], ["2", "博士"]]),
  { id: "certificateType", label: "证书类别", defaultValue: "ordinary", type: "select", options: DEGREE_CERTIFICATE_OPTION_GROUP_OBJECTS["4"], optionsFrom: "level", optionsBy: DEGREE_CERTIFICATE_OPTION_GROUP_OBJECTS, when: { field: "numberingRule", values: ["historical"] } },
  { id: "professionalType", label: "专业学位类别", defaultValue: "J", type: "select", options: PROFESSIONAL_DEGREE_OPTION_GROUPS["4"], optionsFrom: "level", optionsBy: PROFESSIONAL_DEGREE_OPTION_GROUPS, whenAll: [{ field: "numberingRule", values: ["historical"] }, { field: "certificateType", values: ["professional"] }] },
  institutionField("schoolCode", "学位授予单位", "nationalCode", "10001"),
  { ...yearField(2016, "currentYear", "授予年份"), when: { field: "numberingRule", values: ["current"] } },
  { ...yearField(2006, "historicalYear", "授予年份", 2015), when: { field: "numberingRule", values: ["historical"] } },
], (values) => {
  const year = values.numberingRule === "current" ? values.currentYear : values.historicalYear;
  if (values.numberingRule === "current") {
    return `${values.schoolCode}${values.level}${year}${randomSerial(6)}`;
  }
  const allowedCertificateTypes = DEGREE_CERTIFICATE_OPTION_GROUPS[values.level] ?? [];
  if (!allowedCertificateTypes.some(([value]) => value === values.certificateType)) {
    throw new Error(`学位级别 ${values.level} 不支持证书类别 ${values.certificateType}`);
  }
  if (values.certificateType === "professional"
    && !(PROFESSIONAL_DEGREE_OPTION_GROUPS[values.level] ?? []).some(({ value }) => value === values.professionalType)) {
    throw new Error(`学位级别 ${values.level} 不支持专业学位类别 ${values.professionalType}`);
  }
  const prefix = values.certificateType === "adult" || values.certificateType === "selfStudy" ? "C"
    : values.certificateType === "professional" ? "Z"
      : values.certificateType === "teacherMaster" ? "Q"
        : values.certificateType === "equivalent" ? "T"
          : values.certificateType === "international" ? "L" : "";
  const marker = values.certificateType === "double" ? "S"
    : values.certificateType === "second" ? "E"
      : values.certificateType === "selfStudy" ? "Z"
        : values.certificateType === "professional" ? values.professionalType : "";
  const serial = marker ? `${marker}${randomSerial(5)}` : randomSerial(6);
  return `${prefix}${values.schoolCode}${values.level}${year}${serial}`;
});
configure("higher-education-certificate", [
  radio("certificateStructure", "证书编号结构", "institution", [["institution", "学校或教育机构颁发"], ["selfStudy", "自学考试及学历文凭考试"]]),
  { ...institutionField("schoolCode", "学校或其他教育机构", "nationalCode", "10001"), when: { field: "certificateStructure", values: ["institution"] } },
  select("educationType", "办学类型", "1", [["1", "普通高等教育"], ["5", "成人高等教育"], ["7", "网络教育"], ["8", "开放教育"], ["9", "外国留学生"]], { when: { field: "certificateStructure", values: ["institution"] } }),
  { ...yearField(2001, "institutionYear", "毕业年份"), whenAll: [{ field: "certificateStructure", values: ["institution"] }, { field: "educationType", values: ["1", "5", "7", "8"] }] },
  { ...yearField(2011, "foreignStudentYear", "毕业年份"), whenAll: [{ field: "certificateStructure", values: ["institution"] }, { field: "educationType", values: ["9"] }] },
  { id: "institutionLevel", label: "培养层次", defaultValue: "05", type: "select", options: HIGHER_EDUCATION_LEVEL_OPTIONS, optionsFrom: "educationType", optionsBy: HIGHER_EDUCATION_LEVEL_OPTIONS_BY_TYPE, when: { field: "certificateStructure", values: ["institution"] } },
  radio("institutionSerialLength", "编号长度", "6", [["6", "18 位（6 位证书顺序号）"], ["5", "17 位（5 位证书顺序号）"]], { whenAll: [{ field: "certificateStructure", values: ["institution"] }, { field: "educationType", values: ["1", "5", "7", "8"] }] }),
  select("selfStudyLevel", "培养层次", "5", [["5", "本科"], ["6", "专科（含高职）"]], { when: { field: "certificateStructure", values: ["selfStudy"] } }),
  areaField("examArea", "考试地区", { when: { field: "certificateStructure", values: ["selfStudy"] } }),
  { ...yearField(2001, "selfStudyYear", "毕业年份"), when: { field: "certificateStructure", values: ["selfStudy"] } },
  select("examSession", "考试考次", "1", [["1", "上半年"], ["2", "下半年"]], { when: { field: "certificateStructure", values: ["selfStudy"] } }),
  select("examCheckDigit", "校验代码（考试机构赋值）", "0", [...DIGITS].map((digit) => [digit, digit]), { when: { field: "certificateStructure", values: ["selfStudy"] }, hint: "公开规则未公布该字段的计算算法，请按考试机构赋值选择；此分支仅生成结构示例。" }),
], (values) => values.certificateStructure === "selfStudy"
  ? `6${values.selfStudyLevel}${values.examArea}${values.selfStudyYear.slice(-2)}${values.examSession}${randomSerial(5)}${values.examCheckDigit}`
  : `${values.schoolCode}${values.educationType}${values.educationType === "9" ? values.foreignStudentYear : values.institutionYear}${values.institutionLevel}${randomSerial(values.educationType === "9" ? 6 : Number(values.institutionSerialLength))}`);
configure("undergraduate-major-code", [specialtyField("undergraduate", "080901")], (values) => values.code, false);
configure("vocational-education-major-code", [specialtyField("vocational", "510201")], (values) => values.code, false);
configure("graduate-discipline-major-code", [specialtyField("graduate", "0812")], (values) => values.code, false);
configure("student-registration-number", [
  select("kind", "学籍号类型", "G", [["G", "G · 以公民身份号码为基础并经身份信息核查的正式学籍号"], ["J", "J · 无公民身份号码学生的正式学籍号"], ["L", "L · 临时学籍号"]]),
  ...citizenIdentityFields({ when: { field: "kind", values: ["G"] } }),
  areaField("schoolArea", "学校所在行政区划", { when: { field: "kind", values: ["J", "L"] } }),
  dateField("birthDate", "出生日期", { when: { field: "kind", values: ["J", "L"] } }),
  select("sex", "性别", "male", SEX_OPTIONS, { when: { field: "kind", values: ["J"] } }),
], (values) => {
  if (values.kind === "G") return `G${embeddedCitizenIdentity(values)}`;
  const base = `${values.schoolArea}${dateDigits(values.birthDate)}`;
  if (values.kind === "L") return `L${base}${randomSerial(4)}`;
  const body = `${base}${personSerial(values.sex)}`;
  return `${values.kind}${body}${calculateMod112(body)}`;
}, (values) => values.kind !== "G" || values.identityManual !== "true");
configure("teacher-qualification", [
  yearField(1996, "year", "认定年份"),
  provinceNumericField("provinceCode", "认定省级行政区"),
  text("institution", "教师资格认定机构代码", "001", { pattern: "[0-9]{3}", maxLength: 3 }),
  select("type", "教师资格种类", "3", [["1", "幼儿园教师资格"], ["2", "小学教师资格"], ["3", "初级中学教师资格"], ["4", "高级中学教师资格"], ["5", "中等职业学校教师资格"], ["6", "中等职业学校实习指导教师资格"], ["7", "高等学校教师资格"]]),
  radio("numberingEdition", "性别代码规则", "current", [["current", "2008 年升级后"], ["legacy", "早期规则"]]),
  {
    id: "sex", label: "持证人性别", defaultValue: "1", type: "select", optionsFrom: "numberingEdition",
    options: [{ value: "1", label: "男" }, { value: "2", label: "女" }],
    optionsBy: {
      current: [{ value: "1", label: "男" }, { value: "2", label: "女" }],
      legacy: [{ value: "0", label: "男" }, { value: "1", label: "女" }],
    },
  },
], (values) => `${values.year}${values.provinceCode}${values.institution}${values.type}${values.sex}${randomSerial(6)}`);
configure("school-institution-identifier", [
  radio("generationMode", "生成方式", "directory", [["directory", "从本地高等学校名录选择"], ["structure", "按标识码结构生成"]]),
  { ...institutionField("code", "学校（机构）", "identifier", "4111010001"), when: { field: "generationMode", values: ["directory"] } },
  select("schoolCategory", "学校（机构）类别", "41", SCHOOL_IDENTIFIER_CATEGORY_OPTIONS, { when: { field: "generationMode", values: ["structure"] } }),
  provinceNumericField("schoolProvince", "学校（机构）所在省级行政区", { when: { field: "generationMode", values: ["structure"] } }),
], (values) => values.generationMode === "directory"
  ? values.code
  : `${values.schoolCategory}${values.schoolProvince}${randomSerial(6)}`,
(values) => values.generationMode === "structure");
configure("school-personnel-base-identifier", [
  select("kind", "人员代码类型", "G", [["G", "G · 以公民身份号码为基础生成"], ["J", "J · 无公民身份号码人员自编码"]]),
  ...citizenIdentityFields({ when: { field: "kind", values: ["G"] } }),
  areaField("schoolArea", "学校（机构）所在行政区划", { when: { field: "kind", values: ["J"] } }),
  dateField("birthDate", "出生日期", { when: { field: "kind", values: ["J"] } }),
  select("sex", "性别", "male", SEX_OPTIONS, { when: { field: "kind", values: ["J"] } }),
], (values) => {
  if (values.kind === "G") return `G${embeddedCitizenIdentity(values)}`;
  const body = `${values.schoolArea}${dateDigits(values.birthDate)}${personSerial(values.sex)}`;
  return `${values.kind}${body}${calculateMod112(body)}`;
}, (values) => values.kind !== "G" || values.identityManual !== "true");
configure("putonghua-certificate", [provinceNumericField(), yearField(1994, "year", "测试年份"), text("station", "测试站代码", "001", { pattern: "[0-9]{3}", maxLength: 3 })], (values) => `${values.provinceCode}${values.year}${values.station}${randomSerial(6)}`);

// 新闻出版
configure("china-standard-book-number", [
  select("bookVersion", "编码版本", "current", [["current", "现行规则（13 位）"], ["isbn10", "历史规则（10 位）"], ["classified", "历史规则（10 位，含分类种次号）"]]),
  ...isbnBaseFields.map(field => field.id === "prefix" ? { ...field, when: { field: "bookVersion", values: ["current"] } } : field),
  select("classCode", "图书分类号", "TP", LEGACY_BOOK_CLASS_OPTIONS, { when: { field: "bookVersion", values: ["classified"] } }),
], (values) => {
  const isbn = createChinaIsbn(values);
  if (values.bookVersion === "current") return isbn.standard;
  const body = isbn.number.slice(3, -1);
  const sum = [...body].reduce((total, digit, index) => total + Number(digit) * (10 - index), 0);
  const check = (11 - sum % 11) % 11;
  const standard = formatIsbn(body + (check === 10 ? "X" : check));
  return values.bookVersion === "classified" ? `${standard} / ${values.classCode}·${randomSerial(4)}` : standard;
});
configure("isbn", isbnBaseFields, (values) => createChinaIsbn(values).standard);
configure("cn-serial-publication", [
  radio("kind", "出版物类别", "journal", [["journal", "期刊"], ["newspaper", "报纸"]]),
  select("medium", "出版载体", "print", [["print", "印刷版"], ["network", "网络版"], ["electronic", "连续型电子出版物（光盘、磁盘等）"]]),
  select("regionProvince", "登记地区", "11", CN_REGION_PROVINCES),
  { ...select("region", "刊号地区代码", "11", CN_REGION_OPTIONS_BY_PROVINCE["11"].map(option => [option.value, option.label])),
    optionsFrom: "regionProvince", optionsBy: CN_REGION_OPTIONS_BY_PROVINCE, when: { field: "regionProvince", values: ["11", "31"] } },
  select("classGroup", "学科大类", "A", PUBLICATION_CLASS_GROUPS.map(([code, name]) => [code, `${code} - ${name}`]), { when: { field: "kind", values: ["journal"] } }),
  { ...select("classCode", "期刊分类号", "A", [["A", CN_CLASS_OPTIONS_BY_GROUP.A[0].label]], { when: { field: "kind", values: ["journal"] } }),
    optionsFrom: "classGroup", optionsBy: CN_CLASS_OPTIONS_BY_GROUP },
], (values) => {
  const [minimum, maximum] = cnSequenceRange(values.medium, values.kind);
  const sequence = String(minimum + randomIndex(maximum - minimum + 1)).padStart(4, "0");
  const regionOptions = CN_REGION_OPTIONS_BY_PROVINCE[values.regionProvince];
  const region = regionOptions.some(option => option.value === values.region) ? values.region : regionOptions[0].value;
  return `CN ${region}-${sequence}${values.kind === "journal" ? "/" + values.classCode : ""}`;
});
configure("issn", [], () => { const value = issn(randomSerial(7)); return `ISSN ${value.slice(0, 4)}-${value.slice(4)}`; });
configure("chinese-library-classification", [
  select("classDivision", "基本部类", "social-sciences", LIBRARY_CLASS_DIVISIONS.map(({ id, name }) => [id, name])),
  select("classGroup", "大类", "I", LIBRARY_CLASS_GROUPS
    .filter(([code]) => LIBRARY_CLASS_DIVISIONS.find(({ id }) => id === "social-sciences")?.groups.includes(code))
    .map(([code, name]) => [code, code + " - " + name]), {
    optionsFrom: "classDivision",
    optionsBy: Object.fromEntries(LIBRARY_CLASS_DIVISIONS.map(({ id, groups }) => [
      id, LIBRARY_CLASS_GROUPS.filter(([code]) => groups.includes(code)).map(([code, name]) => ({ value: code, label: code + " - " + name })),
    ])),
  }),
  { id: "classCode", label: "逐级选择类目", type: "library-class", defaultValue: "I", optionsFrom: "classGroup" },
], ({ classGroup, classCode }) => {
  if (classCode[0] !== classGroup || normalizeLibraryClass(classCode) !== classCode) throw new Error("请选择该大类下已收录的类目");
  return classCode;
}, false);

// 广播电影电视
configure("film-script-filing", [select("filmType", "影片类别", "剧", [["剧", "故事影片"], ["动", "动画影片"], ["纪", "纪录影片"], ["科", "科教影片"], ["特", "特种影片"], ["虚", "虚拟现实影片"]]), yearField(2004, "year", "备案年份")], (values) => `影${values.filmType}备字〔${values.year}〕第${randomSerial(5)}号`);
configure("co-produced-film-filing", [yearField(2004, "year", "备案年份")], (values) => `影合立字〔${values.year}〕第${randomSerial(4)}号`);
configure("film-public-screening-license", [select("filmType", "影片类别", "故", [["故", "故事片"], ["动", "动画片"], ["纪", "纪录片"], ["科", "科教片"], ["特", "特种电影"], ["合", "合作摄制"], ["进", "进口片"], ["虚", "虚拟现实"]]), yearField(1949, "year", "审查年份")], (values) => `电审${values.filmType}字〔${values.year}〕第${randomSerial(5)}号`);
configure("film-distribution-license", [yearField(2004, "year", "发证年份")], (values) => `影证发字〔${values.year}〕第${randomSerial(4)}号`);
configure("film-sequence-identifier", [{ id: "country", label: "国家或地区", defaultValue: "001", type: "film-country" }, { id: "version", label: "影片版本", defaultValue: "1", type: "film-version" }, select("filmType", "影片类型", "0", [["0", "0 · 故事片"], ["1", "1 · 动画片"], ["2", "2 · 纪录片"], ["3", "3 · 科教片"]]), yearField(2025, "year", "影片年份")], (values) => `${values.country}${values.version}${randomSerial(4)}${values.filmType}${values.year.slice(-3)}`);
configure("co-production-film-license", [yearField(1979, "year", "发证年份")], (values) => `影合证字〔${values.year}〕第${randomSerial(4)}号`);

// 市场
configure("unified-social-credit-identifier", [
  select("department", "登记管理部门", "9", USCC_DEPARTMENT_OPTIONS),
  { id: "organizationType", label: "机构类别", defaultValue: "1", type: "select", options: USCC_ORGANIZATION_TYPE_GROUPS["9"], optionsFrom: "department", optionsBy: USCC_ORGANIZATION_TYPE_GROUPS },
  radio("registrationLevel", "登记管理机关层级", "local", [["local", "地方"], ["national", "国家"]]),
  areaField("areaCode", "登记管理机关行政区划", { when: { field: "registrationLevel", values: ["local"] } }),
  customRandom("subjectCode", "主体标识码本体代码", "12345678", {
    pattern: "[0-9A-HJ-NP-RTUWXY]{8}", maxLength: 8,
    rangeHint: "输入范围：8 位数字或大写英文字母（不使用 I、O、S、V、Z）",
  }),
], (values) => {
  const subjectBody = values.subjectCode === RANDOM_FIELD_SENTINEL
    ? randomCharacters(USCC_CHARACTERS, 8)
    : values.subjectCode;
  const subjectCode = organizationCode(subjectBody);
  const registrationArea = values.registrationLevel === "national" ? "100000" : values.areaCode;
  return unifiedSocialCredit(`${values.department}${values.organizationType}${registrationArea}${subjectCode}`);
}, (values) => values.subjectCode === RANDOM_FIELD_SENTINEL);
configure("organization-identifier", [], () => {
  const body = randomCharacters(ORGANIZATION_CODE_CHARACTERS, 8);
  const code = organizationCode(body);
  return `${code.slice(0, 8)}-${code[8]}`;
});
configure("fixed-asset-project", [
  radio("platform", "赋码平台", "local", [["local", "地方平台"], ["central", "中央平台"]]),
  areaField("areaCode", "赋码机关所属地区", { when: { field: "platform", values: ["local"] } }),
  yearField(2016, "year", "正式受理年份"),
  monthField("month", "正式受理月份"),
  select("department", "中央业务指导部门", "04", FIXED_ASSET_DEPARTMENT_OPTIONS),
  radio("confidentiality", "项目保密属性", "public", [["public", "非涉密项目"], ["classified", "涉密项目"]]),
  {
    id: "projectType", label: "项目类型", defaultValue: "01", type: "select", optionsFrom: "confidentiality",
    options: FIXED_ASSET_PROJECT_TYPE_GROUPS.public,
    optionsBy: FIXED_ASSET_PROJECT_TYPE_GROUPS,
  },
], (values) => {
  const time = `${values.year.slice(-2)}${values.month}`;
  const area = values.platform === "central" ? "000000" : values.areaCode;
  const body = `${time}${area}${values.department}${values.projectType}${randomSerial(5)}`;
  return `${time}-${area}-${values.department}-${values.projectType}-${body.slice(-5)}${calculateMod1110(body)}`;
});
configure("food-production-license", [select("category", "食品类别编码", "101", FOOD_CATEGORY_OPTIONS), areaField()], (values) => {
  const body = `${values.category}${values.areaCode}${randomSerial(4)}`;
  return `SC${body}${calculateMod1110(body)}`;
});
configure("food-operation-license", [select("business", "主体业态", "1", [["1", "食品销售经营者"], ["2", "餐饮服务经营者"], ["3", "集中用餐单位食堂"]]), areaField()], (values) => {
  const body = `${values.business}${values.areaCode}${randomSerial(6)}`;
  return `JY${body}${calculateMod1110(body)}`;
});
configure("prepackaged-food-filing", [select("business", "业态类型", "1", [["1", "批发"], ["2", "零售"]]), areaField(), select("checkCode", "校验码（备案机关赋值）", "1", [...DIGITS].map((digit) => [digit, digit]))], (values) => `YB${values.business}${values.areaCode}${randomSerial(6)}${values.checkCode}`);
configure("industrial-product-license", [
  select("issuingAuthority", "签发机关（市场监督管理部门）", "", [["", "总局"], ...PROVINCE_OPTIONS]),
  text("category", "产品类别代码", "01", { pattern: "[0-9]{2}", maxLength: 2 }),
  text("product", "产品品种代码", "001", { pattern: "[0-9]{3}", maxLength: 3 }),
], (values) => `${values.issuingAuthority ? `（${values.issuingAuthority}）` : ""}XK${values.category}-${values.product}-${randomSerial(5)}`);
configure("special-equipment-identifier", [
  radio("edition", "编码版本", "current", [["current", "TSG 08—2026（20 位，含校验位）"], ["legacy", "TSG 08—2017（17 位）"]]),
  text("basicCode", "设备基本代码", "3110", { pattern: "[0-9]{4}", maxLength: 4, inputMode: "numeric", hint: "按《特种设备目录》的设备品种代码填写" }),
  select("authority", "制造许可审批机关", "10", SPECIAL_EQUIPMENT_AUTHORITY_OPTIONS),
  text("manufacturerCurrent", "制造单位许可证顺序号", "980", { pattern: "[0-9A-Za-z]{3}", maxLength: 3, when: { field: "edition", values: ["current"] } }),
  text("manufacturerLegacy", "制造单位许可证顺序号", "980", { pattern: "[0-9]{3}", maxLength: 3, inputMode: "numeric", when: { field: "edition", values: ["legacy"] } }),
  yearField(2000, "year", "制造年份"),
], (values) => {
  const manufacturer = `${values.authority}${values.edition === "legacy" ? values.manufacturerLegacy : values.manufacturerCurrent}`;
  if (values.edition === "legacy") return `${values.basicCode}${manufacturer}${values.year}${randomSerial(4)}`;
  const body = `${values.basicCode}${manufacturer}${values.year}${randomSerial(6)}`;
  return `${body}${calculateSpecialEquipmentCheck(body)}`;
});

// 商务
configure("patent-document", [
  select("numberKind", "号码类别", "application", [["application", "专利申请号（CN + 申请号）"], ["patent", "专利号（ZL + 申请号）"], ["document", "专利文献号（CN + 文献号 + 种类代码）"]]),
  { ...yearField(2003, "year", "申请年份"), when: { field: "numberKind", values: ["application", "patent"] } },
  select("patentType", "申请种类", "1", [["1", "发明专利申请"], ["2", "实用新型专利申请"], ["3", "外观设计专利申请"], ["8", "进入中国国家阶段的 PCT 发明专利申请"], ["9", "进入中国国家阶段的 PCT 实用新型专利申请"]], { when: { field: "numberKind", values: ["application", "patent"] } }),
  select("documentType", "专利文献种类", "A", [["A", "A · 发明专利申请公布"], ["B", "B · 发明专利授权公告"], ["U", "U · 实用新型专利授权公告"], ["S", "S · 外观设计专利授权公告"]], { when: { field: "numberKind", values: ["document"] } }),
], (values) => {
  if (values.numberKind === "document") {
    const leading = values.documentType === "U" ? "2" : values.documentType === "S" ? "3" : "1";
    return `CN${leading}${randomSerial(8)}${values.documentType}`;
  }
  const number = patentApplication(`${values.year}${values.patentType}${randomSerial(7)}`);
  const formatted = `${number.slice(0, 12)}.${number[12]}`;
  return values.numberKind === "patent" ? `ZL${formatted}` : `CN ${formatted}`;
});
configure("import-license", [yearField(2000, "year", "签发年份"), text("authority", "发证机构代码", "AA", { pattern: "(?:[0-9]{2}|[A-Za-z]{2})", maxLength: 2, hint: "按签发年度的进出口许可证发证机构名录填写" })], (values) => `${values.year.slice(-2)}-${values.authority}-${randomSerial(6)}`);
configure("export-license", [yearField(2000, "year", "签发年份"), text("authority", "发证机构代码", "AA", { pattern: "(?:[0-9]{2}|[A-Za-z]{2})", maxLength: 2, hint: "按签发年度的进出口许可证发证机构名录填写" })], (values) => `${values.year.slice(-2)}-${values.authority}-${randomSerial(6)}`);
configure("foreign-labor-license", [
  areaField("region", "发证地区"),
  yearField(2004, "qualificationYear", "取得经营资格年份"),
], (values) => `L${values.region.slice(0, 4)}${values.qualificationYear}${randomSerial(4)}`);
configure("overseas-investment-certificate", overseasCertificateFields, overseasCertificateNumber);
configure("overseas-institution-certificate", overseasCertificateFields, overseasCertificateNumber);
configure("customs-declaration", [text("customs", "申报海关代码", "0100", { pattern: "[0-9]{4}", maxLength: 4 }), yearField(1990, "year", "申报年份"), select("direction", "进出口标志", "1", DIRECTION_OPTIONS)], (values) => `${values.customs}${values.year}${values.direction}${randomSerial(9)}`);
configure("customs-preentry", [text("customs", "预录入关区代码", "0101", { pattern: "[0-9]{4}", maxLength: 4 }), yearField(1990, "year", "预录入年份"), select("direction", "进出口标志", "0", DIRECTION_OPTIONS)], (values) => `${values.customs}${values.year}${values.direction}${randomSerial(9)}`);
configure("trademark-registration", [], () => randomSerial(8));

// 人力资源和社会保障
configure("foreigner-social-security", [
  select("basis", "编制依据", "document", [["document", "护照或 2004/2017 版永居证件"], ["permanent2023", "2023 版外国人永久居留身份证"]]),
  { id: "country", label: "国家或地区", defaultValue: "DEU", type: "country-alpha3", when: { field: "basis", values: ["document"] } },
  select("reserved", "预留位", "0", [...DIGITS].map((digit) => [digit, digit === "0" ? "0 · 默认" : `${digit} · 特殊情况`]), { when: { field: "basis", values: ["document"] } }),
  text("documentNumber", "有效证件号码", "G0123456", { pattern: "[0-9A-Za-z]{1,14}", maxLength: 14, hint: "护照须保留全部字母和数字；旧版永居证填写第 4—15 位", when: { field: "basis", values: ["document"] } }),
  text("permanentNumber", "2023 版永居身份证号码", "932682198501010017", { pattern: "9[0-9]{16}[0-9Xx]", maxLength: 18, hint: "该 18 位号码将直接作为社会保障号码", validate: permanentResident2023Error, when: { field: "basis", values: ["permanent2023"] } }),
], (values) => values.basis === "permanent2023" ? verifiedPermanentResident2023(values.permanentNumber) : `${values.country}${values.reserved}${compactNumber(values.documentNumber)}`, false);
configure("vocational-skill-certificate", [
  select("evaluator", "评价机构类别", "S", [["S", "社会培训评价组织"], ["Y", "用人单位"]]),
  radio("filingAuthority", "备案管理部门", "provincial", [["provincial", "省级人力资源社会保障部门"], ["national", "人力资源社会保障部"]]),
  select("provincialInstitutionCode", "评价机构代码", "0000", [["0000", "0000 · 省级备案固定代码"]], { when: { field: "filingAuthority", values: ["provincial"] } }),
  text("nationalInstitutionCode", "评价机构代码", "0001", {
    pattern: "(?!0000)[0-9]{4}", maxLength: 4, inputMode: "numeric", rangeHint: "输入范围：0001–9999",
    validate: (value) => /^(?!0000)\d{4}$/.test(value) ? "" : "请输入 0001–9999 范围内的四位评价机构代码。",
    when: { field: "filingAuthority", values: ["national"] },
  }),
  select("provinceCode", "评价机构（站点）所在地", "11", SKILL_EVALUATION_PROVINCE_OPTIONS),
  text("siteSequence", "评价机构（站点）序列码", "000001", { pattern: "[0-9]{6}", maxLength: 6, inputMode: "numeric", hint: "由所在地省级人力资源社会保障部门赋码" }),
  yearField(2019, "year", "证书核发年份"),
  select("level", "职业技能等级", "3", [["1", "一级 / 高级技师"], ["2", "二级 / 技师"], ["3", "三级 / 高级工"], ["4", "四级 / 中级工"], ["5", "五级 / 初级工"]]),
], (values) => `${values.evaluator}${values.filingAuthority === "national" ? values.nationalInstitutionCode : "0000"}${values.provinceCode}${values.siteSequence}${values.year.slice(-2)}${values.level}${randomSerial(6)}`);

// 文化和旅游
configure("travel-agency-license", [
  select("region", "许可地区", "BJ", TRAVEL_REGION_OPTIONS),
  select("business", "业务类别", "", [["", "一般旅行社业务"], ["CJ", "出境旅游业务"], ["WZ", "外商投资旅行社"]]),
], (values) => `L-${values.region}${values.business ? `-${values.business}` : ""}${randomSerial(5)}`);
configure("travel-agency-branch", travelFilingFields, (values) => `L-${values.region}${values.business ? `-${values.business}` : ""}${values.parentSerial}-${values.cityCode}${randomSerial(3)}`);
configure("travel-agency-outlet", travelFilingFields, (values) => `L-${values.region}${values.business ? `-${values.business}` : ""}${values.parentSerial}-${values.cityCode}${randomSerial(3)}`);

// 工业和信息化
const CHARGE_BLOCKS_BY_GROUP = Object.fromEntries(CHARGE_GROUPS.map(([group]) => [
  group,
  Array.from({ length: 100 }, (_, index) => {
    const code = group + String(index).padStart(2, "0");
    return { value: code, label: `${code.slice(3)} - ${chargeBlockCarrier(code)}` };
  }),
]));

configure("telephone-number", [
  radio("telephoneType", "电话号码类别", "fixed", [
    ["fixed", "固定电话号码"], ["mobile", "移动电话号码"], ["charge", "400 / 800 业务号码"],
    ["short", "服务短号码"], ["satellite", "卫星移动通信号码"], ["iot", "物联网号码"], ["protected", "700 号码保护服务"],
  ]),
  select("telephoneZone", "大区中心局", "beijing", [
    ["beijing", "北京中心局（3 字头）"],
    ["shanghai", "上海市"],
    ["tianjin", "天津市"],
    ["chongqing", "重庆市"],
    ["shenyang", "沈阳中心局（4 字头）"],
    ["nanjing", "南京中心局（5 字头）"],
    ["6", "6 字头"],
    ["wuhan", "武汉中心局（7 字头）"],
    ["chengdu", "成都中心局（8 字头）"],
    ["xian", "西安中心局（9 字头）"],
    ["guangzhou", "广州市"],
  ], { when: { field: "telephoneType", values: ["fixed"] } }),
  {
    id: "areaCode",
    label: "长途区号",
    defaultValue: "010",
    type: "telephone-area",
    optionsFrom: "telephoneZone",
    optionDefaultKey: "beijing",
    directOptionsBy: {
      shanghai: [{ value: "021", label: "021 - 上海市" }],
      tianjin: [{ value: "022", label: "022 - 天津市" }],
      chongqing: [{ value: "023", label: "023 - 重庆市" }],
      guangzhou: [{ value: "020", label: "020 - 广州市" }],
    },
    when: { field: "telephoneType", values: ["fixed"] },
  },
  select("carrierGroup", "运营商类别", "china-mobile", [["china-mobile", "中国移动"], ["china-unicom", "中国联通"], ["china-telecom", "中国电信"], ["other", "其他运营商"]], { when: { field: "telephoneType", values: ["mobile"] } }),
  { id: "networkCode", label: "公众移动通信网网号", defaultValue: "138", type: "mobile-network", optionsFrom: "carrierGroup", optionDefaultKey: "china-mobile", when: { field: "telephoneType", values: ["mobile"] } },
  { id: "hlr", label: "HLR识别号（号码原始规划地区）", defaultValue: "0013", type: "mobile-hlr", optionsFrom: "networkCode", optionDefaultKey: "138", when: { field: "telephoneType", values: ["mobile"] } },
  select("chargeGroup", "业务号段", "4000", CHARGE_GROUPS.map(([code, carrier]) => [code, `${code} - ${carrier || "分段分配"}`]), {
    when: { field: "telephoneType", values: ["charge"] },
  }),
  {
    id: "chargeBlock", label: "数据库标识码", defaultValue: "400000", type: "select",
    options: CHARGE_BLOCKS_BY_GROUP["4000"], optionsBy: CHARGE_BLOCKS_BY_GROUP, optionsFrom: "chargeGroup",
    when: { field: "telephoneType", values: ["charge"] },
  },
  select("shortNumber", "公开服务号码", "12345", [...PUBLIC_SHORT_NUMBERS].map(([code, name]) => [code, `${code} - ${name}`]), {
    when: { field: "telephoneType", values: ["short"] },
  }),
  select("satellitePrefix", "卫星移动通信网号段", "17400", SATELLITE_GENERATOR_PREFIXES.map(([code, name]) => [code, `${code} - ${name}`]), {
    when: { field: "telephoneType", values: ["satellite"] },
  }),
  select("iotPrefix", "物联网网号段", "1400", IOT_GENERATOR_PREFIXES.map(([code, name]) => [code, `${code} - ${name}`]), {
    when: { field: "telephoneType", values: ["iot"] },
  }),
  text("protectedService", "业务台号码", "70000000000", {
    inputMode: "numeric", maxLength: 11, pattern: "700[0-9]{8}", hint: "填写 700 开头的 11 位业务台号码。",
    when: { field: "telephoneType", values: ["protected"] },
  }),
], (values) => {
  if (values.telephoneType === "charge") {
    if (!CHARGE_BLOCKS_BY_GROUP[values.chargeGroup]?.some(({ value }) => value === values.chargeBlock)) throw new Error("请选择该业务号段下的数据库标识码");
    return formatChargeTelephone(values.chargeBlock + randomSerial(4));
  }
  if (values.telephoneType === "short") {
    if (!PUBLIC_SHORT_NUMBERS.has(values.shortNumber)) throw new Error("请选择已收录的公开服务号码");
    return values.shortNumber;
  }
  if (values.telephoneType === "satellite") {
    if (!SATELLITE_GENERATOR_PREFIXES.some(([code]) => code === values.satellitePrefix)) throw new Error("请选择卫星移动通信网号段");
    const standard = formatSatelliteTelephone(values.satellitePrefix + randomSerial(11 - values.satellitePrefix.length));
    return `${standard}\n+86 ${standard}`;
  }
  if (values.telephoneType === "iot") {
    if (!IOT_GENERATOR_PREFIXES.some(([code]) => code === values.iotPrefix)) throw new Error("请选择物联网网号段");
    const length = values.iotPrefix.length === 4 ? 13 : 11;
    return formatIotTelephone(values.iotPrefix + randomSerial(length - values.iotPrefix.length));
  }
  if (values.telephoneType === "protected") {
    if (!/^700\d{8}$/.test(values.protectedService)) throw new Error("请填写 700 开头的 11 位业务台号码");
    return formatProtectedTelephone(values.protectedService + randomSerial(4));
  }
  if (values.telephoneType === "fixed") {
    const plan = getFixedTelephonePlan(values.areaCode);
    if (!plan) throw new Error("未收录该区号的固定电话编号规则");
    const length = plan.subscriberLength;
    if (!length) return `${values.areaCode}\n+86 ${values.areaCode.slice(1)}`;
    const subscriber = `${randomCharacters("2345678", 1)}${randomCharacters(DIGITS, length - 1)}`;
    const split = length === 8 ? 4 : 3;
    return `${values.areaCode}-${subscriber}\n+86 ${values.areaCode.slice(1)} ${subscriber.slice(0, split)} ${subscriber.slice(split)}`;
  }
  if (isSpecialMobileNetwork(values.networkCode) || !isOrdinaryMobileHlr(values.networkCode, values.hlr)) {
    throw new Error("请选择普通移动电话号码的网号和 HLR 识别号");
  }
  const subscriber = randomSerial(4);
  return `${values.networkCode} ${values.hlr} ${subscriber}\n+86 ${values.networkCode} ${values.hlr} ${subscriber}`;
}, (values) => {
  const plan = getFixedTelephonePlan(values.areaCode);
  return values.telephoneType !== "short" && (values.telephoneType !== "fixed" || !plan?.retired || Boolean(plan.subscriberLength));
});
configure("radio-model-approval", [
  yearField(2023, "applicationYear", "申请年份"),
  select("deviceType", "设备类型", "C", [["C", "C · 公众网移动通信设备"], ["F", "F · 专用无线通信设备"], ["J", "J · 无线接入设备"], ["G", "G · 广播发射设备"], ["L", "L · 雷达设备"], ["D", "D · 导航设备"], ["W", "W · 卫星通信设备"], ["Z", "Z · 其他设备"]]),
  select("region", "申请企业注册地", "11", RADIO_APPROVAL_REGION_OPTIONS),
  text("enterpriseCode", "企业代码", "AA1", { pattern: "(?=.*[0-9])[0-9A-HJ-NP-Z]{3}", maxLength: 3, hint: "首次申请时由系统随机分配，长期有效；3 位且至少含 1 位数字，不使用 I、O" }),
  text("autonomousCode", "自主代码", "A001", { pattern: "[0-9A-HJ-NP-Z][0-9]{3}", maxLength: 4, hint: "由申请企业编制；首位为数字或大写字母，后三位为数字，不使用 I、O" }),
  checkbox("restrictedModule", "设备附加标识", { controlLabel: "限制性非独立操作使用的无线电发射模块" }),
], (values) => `CMIIT ID: ${values.applicationYear.slice(-2)}${values.deviceType}${values.region}${values.enterpriseCode.toUpperCase()}${values.autonomousCode.toUpperCase()}${values.restrictedModule === "true" ? "（M）" : ""}`, false);
configure("network-access-mark", [text("modelNumber", "型号编号（前 6 位）", "123456", { pattern: "[0-9A-Za-z]{6}", maxLength: 6, hint: "型号编号随进网许可一并取得" })], (values) => `${values.modelNumber}${randomCharacters(ALPHANUMERIC, 15)}`);

// 交通
configure("vehicle-plate", [
  radio("vehicleAttribute", "车辆属性", "civilian", [["civilian", "非军用车辆"], ["military", "军用车辆"]], { disabledValues: ["military"] }),
  select("province", "省级行政区", "京", VEHICLE_PLATE_PROVINCE_OPTIONS),
  select(
    "plateCategory",
    "机动车号牌分类",
    "small-car",
    (VEHICLE_PLATE_CATEGORY_OPTIONS_BY_PROVINCE["京"] ?? []).map(({ value, label }) => [value, label]),
    { optionsFrom: "province", optionsBy: VEHICLE_PLATE_CATEGORY_OPTIONS_BY_PROVINCE },
  ),
  { id: "authority", label: "发牌机关代号", defaultValue: "A", type: "plate-authority", optionsFrom: "province", categoryFrom: "plateCategory", unless: { field: "plateCategory", values: ["embassy-car", "consulate-car"] } },
  randomizable("diplomaticInstitution", "驻华外交机构编号", "101", {
    inputType: "number", min: 101, max: 399, inputMode: "numeric", hint: "数字范围：101–399",
    when: { field: "plateCategory", values: ["embassy-car", "consulate-car"] },
  }),
  radio("hmtRegion", "入出境地区", "港", [["港", "香港特别行政区"], ["澳", "澳门特别行政区"]], {
    when: { field: "plateCategory", values: ["hmt-entry"] },
  }),
  radio("energyType", "新能源汽车能源类型", "pure", [["pure", "纯电动汽车"], ["non-pure", "非纯电动汽车"]], {
    when: { field: "plateCategory", values: ["small-nev", "large-nev"] },
  }),
  checkbox("allowNewPureEnergy", "新号段", {
    controlLabel: "允许纯电动汽车 P/Q/R/S/T 新号段",
    hint: "依照 GA 36-2018/XG2-2026",
    when: { field: "plateCategory", values: ["small-nev", "large-nev"] },
    whenAll: [{ field: "energyType", values: ["pure"] }],
  }),
  checkbox("allowNewNonPureEnergy", "新号段", {
    controlLabel: "允许非纯电动汽车 L/M/N 新号段",
    hint: "依照 GA 36-2018/XG2-2026",
    when: { field: "plateCategory", values: ["small-nev", "large-nev"] },
    whenAll: [{ field: "energyType", values: ["non-pure"] }],
  }),
  radio("newEnergySequenceFormat", "号牌序号编排", "random", [["random", "随机"], ["double", "双字母"], ["single", "单字母"]], {
    when: { field: "plateCategory", values: ["small-nev", "large-nev"] },
  }),
  select("motorcycleKind", "摩托车号牌类别", "ordinary", [["ordinary", "普通摩托车号牌"], ["moped", "轻便摩托车号牌"], ["coach", "教练摩托车号牌"], ["police", "警用摩托车号牌"]], {
    when: { field: "plateCategory", values: ["motorcycle"] },
  }),
  select("temporaryUse", "临时行驶用途", "ordinary", [["ordinary", "一般临时行驶"], ["test", "试验车"], ["oversize", "特型车"]], {
    when: { field: "plateCategory", values: ["temporary"] },
  }),
  radio("style2002Layout", "字符排列", "digits-first", [["digits-first", "三个数字＋三个字母"], ["letters-first", "三个字母＋三个数字"]], {
    when: { field: "plateCategory", values: ["style-2002"] },
  }),
], (values) => {
  const prefix = `${values.province}${values.authority}`;
  const nonPureEnergy = values.energyType === "non-pure";
  const allow2026Energy = nonPureEnergy
    ? values.allowNewNonPureEnergy === "true"
    : values.allowNewPureEnergy === "true";
  const energyTypeKey = nonPureEnergy ? "non-pure" : "pure";
  const newEnergyLetters = `${VEHICLE_PLATE_ENERGY_LETTERS[energyTypeKey]}${allow2026Energy ? VEHICLE_PLATE_2026_ENERGY_LETTERS[energyTypeKey] : ""}`;
  const newEnergyLetter = randomCharacters(newEnergyLetters, 1);
  const diplomaticInstitution = values.diplomaticInstitution === RANDOM_FIELD_SENTINEL
    ? DIPLOMATIC_INSTITUTION_RANDOM_CODES[randomIndex(DIPLOMATIC_INSTITUTION_RANDOM_CODES.length)]
    : values.diplomaticInstitution;
  const sequenceFormat = values.newEnergySequenceFormat === "random"
    ? (randomIndex(2) === 0 ? "double" : "single")
    : values.newEnergySequenceFormat;
  switch (values.plateCategory) {
    case "small-nev": {
      const sequence = sequenceFormat === "single"
        ? `${newEnergyLetter}${randomSerial(5)}`
        : `${newEnergyLetter}${randomCharacters(LETTERS, 1)}${randomSerial(4)}`;
      return `${prefix}·${sequence}`;
    }
    case "large-nev": {
      const sequence = sequenceFormat === "single" ? `${randomSerial(5)}${newEnergyLetter}` : `${randomSerial(4)}${randomCharacters(LETTERS, 1)}${newEnergyLetter}`;
      return `${prefix}·${sequence}`;
    }
    case "trailer": return `${prefix}·${randomSerial(5)}挂`;
    case "embassy-car": return `${diplomaticInstitution}·${randomSerial(3)}使`;
    case "consulate-car": return `${values.province}${diplomaticInstitution}·${randomSerial(2)}领`;
    case "hmt-entry": return `粤Z·${randomSerial(5)}${values.hmtRegion}`;
    case "coach-car": return `${prefix}·${randomSerial(5)}学`;
    case "police-car": return `${values.province}·${values.authority}${randomSerial(4)}警`;
    case "motorcycle": {
      if (values.motorcycleKind === "police") return `${values.province}${values.authority}·${randomSerial(4)}警`;
      const suffix = values.motorcycleKind === "coach" ? "学" : "";
      return `${prefix}·${randomSerial(5)}${suffix}`;
    }
    case "temporary": {
      const suffix = values.temporaryUse === "test" ? "试" : values.temporaryUse === "oversize" ? "超" : "";
      return `${prefix}·${randomSerial(5)}${suffix}`;
    }
    case "style-2002": {
      const letters = randomCharacters(LETTERS, 3);
      const digits = randomSerial(3);
      const left = values.style2002Layout === "letters-first" ? letters : digits;
      const right = values.style2002Layout === "letters-first" ? digits : letters;
      const separator = ["京", "津"].includes(values.province) ? "-" : "·";
      return `${prefix}·${left}${separator}${right}`;
    }
    default: return `${prefix}·${randomSerial(5)}`;
  }
});
configure("vin", [text("wmi", "世界制造厂识别代号（WMI）", "LHG", { pattern: "[0-9A-HJ-NPR-Z]{3}", maxLength: 3, hint: "WMI 由车辆制造商获得分配；当前未内置全球制造商完整名录" }), text("vds", "车辆描述部分（第 4—8 位）", "CM826", { pattern: "[0-9A-HJ-NPR-Z]{5}", maxLength: 5, hint: "该部分由制造商按车型属性编制" }), select("modelYear", "车型年份代码（第 10 位）", "R", VIN_YEAR_OPTIONS), text("plant", "装配厂代码（第 11 位）", "0", { pattern: "[0-9A-HJ-NPR-Z]", maxLength: 1, hint: "装配厂代码由制造商自行规定" })], (values) => vin(`${values.wmi}${values.vds}0${values.modelYear}${values.plant}${randomSerial(6)}`));
configure("ship-identification", [
  yearField(2011, "keelYear", "安放龙骨年份"),
  select("checkDigit", "校验码（主管机关赋值）", "0", [...DIGITS].map((digit) => [digit, digit])),
], (values) => `CN${values.keelYear}${randomSerial(6)}${values.checkDigit}`);
configure("road-transport-certificate", [areaField()], (values) => `${values.areaCode}${randomSerial(6)}`);

// 财政与金融
configure("financial-institution-identifier", [
  select("primaryClassification", "金融机构一级分类", "C", FINANCIAL_PRIMARY_OPTIONS),
  { id: "secondaryClassification", label: "金融机构二级分类", defaultValue: "1", type: "select", options: FINANCIAL_SECONDARY_OPTION_GROUPS.C, optionsFrom: "primaryClassification", optionsBy: FINANCIAL_SECONDARY_OPTION_GROUPS },
  text("institutionCode", "金融机构三级分码", "0001", { pattern: "(?:000[1-9]|00[1-9][0-9]|0[1-9][0-9]{2}|[1-9][0-9]{3})", maxLength: 4, inputMode: "numeric", hint: "长度为四位，采用阿拉伯数字 0001～9999，在同一二级分类内按顺序编码" }),
  select("regionKind", "地区代码类型", "domestic", [["domestic", "境内"], ["overseas", "境外（含港澳台地区）"]]),
  provinceNumericField("domesticRegion", "境内省级行政区", { when: { field: "regionKind", values: ["domestic"] } }),
  { id: "overseasRegion", label: "境外地区代码（两字符拉丁字母代码）", defaultValue: "HK", type: "country-alpha2", when: { field: "regionKind", values: ["overseas"] } },
], (values) => {
  const region = values.regionKind === "overseas" ? values.overseasRegion : values.domesticRegion;
  const body = `${values.primaryClassification}${values.secondaryClassification}${values.institutionCode}${region}${randomSerial(5)}`;
  return `${body}${calculateFinancialInstitutionCheck(body)}`;
});
configure("bookkeeping-license", [areaField("region", "发证地区"), yearField(2016, "year", "发证年份")], (values) => `DLJZ${values.region}${values.year}${randomSerial(4)}`);
configure("fiscal-electronic-bill", [
  select("regulator", "票据监管机构所属行政区", "00", [["00", "00 · 中央"], ...MAINLAND_ID_PREFIX_OPTIONS]),
  text("classification", "财政电子票据分类编码", "01", { pattern: "[0-9]{2}", maxLength: 2, inputMode: "numeric", hint: "由财政部统一编码" }),
  text("type", "财政电子票据种类编码", "01", { pattern: "[0-9]{2}", maxLength: 2, inputMode: "numeric", hint: "按所签发的财政票据种类填写" }),
  yearField(2017, "year", "票据赋码年份"),
], (values) => `${values.regulator}${values.classification}${values.type}${values.year.slice(-2)}${randomSerial(10)}`);
configure("digital-invoice-number", [
  yearField(2021, "year", "开票年份"),
  provinceNumericField("region", "开票方所在省级税务局"),
  text("channel", "开具渠道代码", "1", { pattern: "[0-9]", maxLength: 1, inputMode: "numeric", hint: "由电子发票服务平台按开具渠道赋值" }),
], (values) => `${values.year.slice(-2)}${values.region}${values.channel}${randomSerial(15)}`);
configure("invoice-code", [
  radio("structure", "发票代码结构", "ordinary12", [["ordinary12", "12 位普通发票分类代码"], ["vat12", "12 位增值税发票代码"], ["vat10", "10 位增值税发票代码（历史结构）"]]),
  select("taxAuthority", "税务机关代码", "1", [["1", "1 · 省级税务机关"], ["2", "2 · 原地方税务局（历史代码）"]], { when: { field: "structure", values: ["ordinary12"] } }),
  areaField("taxRegion", "税务地区", { regionFormat: "prefix4", defaultValue: "1100" }),
  { ...yearField(2004, "ordinaryYear", "印制年份"), when: { field: "structure", values: ["ordinary12"] } },
  { ...yearField(2017, "vatYear", "印制年份"), when: { field: "structure", values: ["vat12"] } },
  { ...yearField(1995, "legacyYear", "制版年份"), when: { field: "structure", values: ["vat10"] } },
  select("industry", "行业代码", "1", [["0", "0 · 其他"], ["1", "1 · 工业或交通运输业"], ["2", "2 · 商业或建筑业"], ["3", "3 · 加工修理修配业或金融保险业"], ["4", "4 · 收购业或邮电通信业"], ["5", "5 · 水电业或文化体育业"], ["6", "6 · 其他或娱乐业"], ["7", "7 · 服务业"], ["8", "8 · 转让无形资产"], ["9", "9 · 销售不动产"]], { when: { field: "structure", values: ["ordinary12"] } }),
  text("detailedType", "细化发票种类代码", "0001", { pattern: "[0-9]{4}", maxLength: 4, inputMode: "numeric", hint: "由省级税务机关按票种和批次编制", when: { field: "structure", values: ["ordinary12"] } }),
  select("vatType", "票种与规格", "04", VAT_INVOICE_TYPE_OPTIONS, { when: { field: "structure", values: ["vat12"] } }),
  select("language", "文字版本", "1", [["1", "1 · 中文"], ["2", "2 · 中英文"], ["3", "3 · 藏汉文"], ["4", "4 · 维汉文"]], { when: { field: "structure", values: ["vat10"] } }),
  select("copies", "发票联次", "4", [["2", "2 · 二联"], ["3", "3 · 三联"], ["4", "4 · 四联"], ["5", "5 · 五联"], ["6", "6 · 六联"], ["7", "7 · 七联"]], { when: { field: "structure", values: ["vat10"] } }),
  select("amountVersion", "金额版本", "0", [["0", "0 · 电脑版"], ["1", "1 · 万元版"], ["2", "2 · 十万元版"], ["3", "3 · 百万元版"], ["4", "4 · 千万元版"]], { when: { field: "structure", values: ["vat10"] } }),
], (values) => {
  if (values.structure === "ordinary12") return `${values.taxAuthority}${values.taxRegion}${values.ordinaryYear.slice(-2)}${values.industry}${values.detailedType}`;
  if (values.structure === "vat12") return `0${values.taxRegion}${values.vatYear.slice(-2)}${randomSerial(3)}${values.vatType}`;
  return `${values.taxRegion}${values.legacyYear.slice(-2)}${randomCharacters(NON_ZERO_DIGITS, 1)}${values.language}${values.copies}${values.amountVersion}`;
}, (values) => values.structure !== "ordinary12");

// 司法
configure("court-case-number", [
  yearField(1949, "year", "收案年度"),
  { id: "court", label: "案件承办法院", defaultValue: "京0105", type: "court" },
  select("caseGroup", "案件一级类别", "civil", COURT_CASE_TYPE_GROUP_OPTIONS),
  customSelect("caseType", "案件类型", "民初", COURT_CASE_TYPE_OPTIONS_BY_GROUP.civil.map(({ value, label }) => /** @type {[string, string]} */ ([value, label])), { optionsFrom: "caseGroup", optionsBy: COURT_CASE_TYPE_OPTIONS_BY_GROUP }),
], (values) => {
  const sequence = values.caseType === "刑核"
    ? String(randomIndex(90_000_000) + 10_000_000)
    : String(randomIndex(99_999) + 1);
  return `（${values.year}）${values.court}${values.caseType}${sequence}号`;
});
configure("notarial-certificate", [
  yearField(1949, "year", "出证年度"),
  provinceField("province", "公证机构所在省级行政区"),
  text("institutionSign", "所在地简称与公证机构字号", "长安", { pattern: "[\u3400-\u9FFF]{1,11}", maxLength: 11, hint: "直辖市填写公证机构字号；其他地区依次填写所在地简称和公证机构字号" }),
], (values) => `（${values.year}）${values.province}${values.institutionSign}证字第${randomSerial(5)}号`);
configure("legal-professional-qualification", [
  select("category", "证书类别", "A", [["A", "A 类"], ["B", "B 类"], ["C", "C 类"]]),
  yearField(2002, "year", "授予年份"),
  areaField("area", "申请地（省、地级行政区）", { regionFormat: "prefix4" }),
], (values) => `${values.category}${values.year}${values.area}${randomSerial(6)}`);

// 国土
configure("administrative-division-code", [
  radio("codeForm", "代码形式", "numeric", [["numeric", "数字代码"], ["alpha", "省级字母代码"]]),
  radio("administrativeLevel", "行政区划层级", "county", [["province", "省级"], ["prefecture", "地级"], ["county", "县级"]], { when: { field: "codeForm", values: ["numeric"] } }),
  provinceNumericField("provinceCode", "省级行政区", { whenAll: [{ field: "codeForm", values: ["numeric"] }, { field: "administrativeLevel", values: ["province"] }] }),
  areaField("prefectureCode", "地级行政区", { regionFormat: "prefix4", whenAll: [{ field: "codeForm", values: ["numeric"] }, { field: "administrativeLevel", values: ["prefecture"] }] }),
  areaField("countyCode", "县级行政区", { whenAll: [{ field: "codeForm", values: ["numeric"] }, { field: "administrativeLevel", values: ["county"] }] }),
  select("provinceAlpha", "省级行政区", "BJ", PROVINCE_ALPHA_OPTIONS, { when: { field: "codeForm", values: ["alpha"] } }),
], (values) => {
  if (values.codeForm === "alpha") return `CN-${values.provinceAlpha}`;
  if (values.administrativeLevel === "province") return `${values.provinceCode}0000`;
  if (values.administrativeLevel === "prefecture") return `${values.prefectureCode}00`;
  return values.countyCode;
}, false);
configure("real-estate-unit", parcelFields, (values) => `${values.areaCode}${values.cadastral}${values.subCadastral}${values.parcelType}${randomCharacters(ALPHANUMERIC, 5)}${values.attachmentType}${randomCharacters(ALPHANUMERIC, 8)}`);
configure("natural-resource-unit", [
  radio("scope", "登记单元范围", "single", [["single", "单一行政区划内"], ["cross", "跨省级行政区划"]]),
  areaField("area", "登记单元所在行政区划", { unless: { field: "scope", values: ["cross"] } }),
  select("authorityLevel", "首次登记机构级别", "4", [["1", "1 · 国家级"], ["2", "2 · 省级"], ["3", "3 · 地级"], ["4", "4 · 县级"]]),
  select("resourceType", "自然资源类型", "31", NATURAL_RESOURCE_TYPES),
], (values) => `${values.scope === "cross" ? "860000" : values.area}${values.authorityLevel}${values.resourceType}${randomSerial(6)}`);
const mineralRightsAuthorityFields = () => [
  radio("authorityLevel", "发证机关", "local", [["local", "地方自然资源主管部门"], ["national", "自然资源部"]]),
  areaField("authorityArea", "发证机关所在地", { when: { field: "authorityLevel", values: ["local"] } }),
  yearField(1986, "issueYear", "发证年份"),
  monthField("issueMonth", "发证月份"),
  select("mineralCategory", "矿产分类", "6", MINERAL_CATEGORY_OPTIONS),
];
configure("exploration-license", [
  ...mineralRightsAuthorityFields(),
  select("transferMethod", "出让方式", "5", EXPLORATION_TRANSFER_OPTIONS),
], (values) => `T${values.authorityLevel === "national" ? "100000" : values.authorityArea}${values.issueYear}${values.issueMonth}${values.mineralCategory}0${values.transferMethod}${randomSerial(7)}`);
configure("mining-license", [
  ...mineralRightsAuthorityFields(),
  select("associationType", "共伴生类型", "1", [["1", "1 · 非油气矿产单一矿种"], ["2", "2 · 非油气矿产有伴生矿种"], ["3", "3 · 油气矿产"]]),
  select("transferMethod", "出让方式", "2", MINING_TRANSFER_OPTIONS),
], (values) => `C${values.authorityLevel === "national" ? "100000" : values.authorityArea}${values.issueYear}${values.issueMonth}${values.mineralCategory}${values.associationType}${values.transferMethod}${randomSerial(7)}`);
configure("pollutant-unit", [text("uscc", "排污单位统一社会信用代码", "911101051234567883", { pattern: "[159Y][1239][0-9A-HJ-NP-RTUWXY]{16}", maxLength: 18, hint: "该主体代码具有实际意义，不会随机生成", validate: unifiedSocialCreditError })], (values) => verifiedUnifiedSocialCredit(values.uscc), false);
configure("stationary-source", [text("uscc", "排污单位统一社会信用代码", "911101051234567883", { pattern: "[159Y][1239][0-9A-HJ-NP-RTUWXY]{16}", maxLength: 18, validate: unifiedSocialCreditError }), select("specialMark", "赋码机关", "P", [["P", "P · 国家赋码"], ["L", "L · 省、市、区县级赋码"]])], stationarySource);
configure("production-facility", [text("source", "固定污染源代码", "911101051234567883001P", { pattern: "[159Y][1239][0-9A-HJ-NP-RTUWXY]{16}(?!000)[0-9]{3}[LP]", maxLength: 22, validate: fixedPollutantSourceError })], (values) => `${verifiedFixedPollutantSource(values.source)}-MF-${randomSerial(4)}`);
configure("pollution-treatment-facility", [text("source", "固定污染源代码", "911101051234567883001P", { pattern: "[159Y][1239][0-9A-HJ-NP-RTUWXY]{16}(?!000)[0-9]{3}[LP]", maxLength: 22, validate: fixedPollutantSourceError }), select("element", "环境要素", "A", [["A", "废气"], ["W", "废水"], ["N", "噪声"], ["S", "固体废物"]])], (values) => `${verifiedFixedPollutantSource(values.source)}-T${values.element}-${randomSerial(3)}`);
configure("discharge-outlet", [text("source", "固定污染源代码", "911101051234567883001P", { pattern: "[159Y][1239][0-9A-HJ-NP-RTUWXY]{16}(?!000)[0-9]{3}[LP]", maxLength: 22, validate: fixedPollutantSourceError }), select("element", "环境要素", "A", [["A", "废气"], ["W", "废水"]])], (values) => `${verifiedFixedPollutantSource(values.source)}-D${values.element}-${randomSerial(3)}`);
configure("pollutant-discharge-license", [text("uscc", "责任单位统一社会信用代码", "911101051234567883", { pattern: "[159Y][1239][0-9A-HJ-NP-RTUWXY]{16}", maxLength: 18, validate: unifiedSocialCreditError }), select("specialMark", "赋码机关", "P", [["P", "P · 国家赋码"], ["L", "L · 省、市、区县级赋码"]])], stationarySource);
configure("radioactive-source", [
  radio("origin", "放射源来源", "domestic", [["domestic", "国内生产"], ["imported", "国外生产"]]),
  { ...customSelect("producer", "国内生产单位代码", "04", [...RADIOACTIVE_DOMESTIC_PRODUCERS].map(([code, name]) => [code, `${code} · ${name}`])), when: { field: "origin", values: ["domestic"] } },
  { id: "country", label: "生产国家或地区", defaultValue: "US", type: "country-alpha2", when: { field: "origin", values: ["imported"] } },
  yearField(2005, "year", "出厂年份"),
  select("nuclide", "核素", "CS", [...RADIOACTIVE_NUCLIDES].map(([code, name]) => [code, `${code} · ${name}`])),
  select("category", "出厂时放射源类别", "3", [...RADIOACTIVE_SOURCE_CATEGORIES].filter(([code]) => code !== "N").map(([code, name]) => [code, `${code} · ${name}`])),
], (values) => {
  const origin = values.origin === "imported" ? values.country : values.producer;
  return `${origin}${values.year.slice(-2)}${values.nuclide}${randomSerial(5)}${values.category}`;
});
configure("water-taking-license", [
  select("authorityLevel", "发证机关级别", "D", [["A", "A · 国家级（流域管理机构）"], ["B", "B · 省级"], ["C", "C · 市级"], ["D", "D · 区县级"]]),
  areaField("authorityArea", "发证机关所在地"),
  select("waterSource", "主水源类型", "S", [["S", "S · 地表水"], ["G", "G · 地下水"]]),
  yearField(1988, "year", "首次发证年份"),
], (values) => `${values.authorityLevel}${values.authorityArea}${values.waterSource}${values.year}${randomSerial(4)}`);
configure("supervision-engineer", [yearField(2022, "year", "发证年份")], (values) => `${values.year.slice(-2)}10${randomSerial(6)}`);

// 建设
configure("construction-permit", [
  areaField("authorityArea", "发证机关所在地"),
  dateField("issueDate", "发证日期", { defaultValue: localDateValue(), min: 1999 }),
  select("projectClass", "工程分类", "01", [["01", "01 · 房屋建筑工程"], ["02", "02 · 市政基础设施工程"]]),
], (values) => `${values.authorityArea}${dateDigits(values.issueDate)}${randomSerial(2)}${values.projectClass}`);
configure("class-one-constructor", [
  provinceField("province", "初始注册省级行政区"),
  yearField(2003, "qualificationYear", "资格证书取得年份"),
  yearField(2003, "registrationYear", "初始注册年份"),
], (values) => `${values.province}1${provinceNumericPrefixForAbbreviation(values.province)}${values.qualificationYear}${values.registrationYear}-${randomSerial(5)}`);
configure("survey-design-engineer", [
  select("profession", "注册专业类别", "AY", SURVEY_DESIGN_PROFESSIONS),
  yearField(1997, "initialYear", "初次批准注册年份"),
  { id: "region", label: "注册地区", defaultValue: "11", type: "select", options: SURVEY_REGION_OPTIONS.AY, optionsFrom: "profession", optionsBy: SURVEY_REGION_OPTIONS },
], (values) => `${values.profession}${values.initialYear}${values.region}${randomSerial(5)}`);
configure("construction-safety-license", [
  provinceField("province", "发证省级行政区"),
  yearField(2004, "year", "发证年份"),
], (values) => `（${values.province}）JZ安许证字〔${values.year}〕${randomSerial(6)}号`);
configure("construction-special-operation", [
  provinceField("province", "发证省级行政区"),
  text("cityCode", "发证城市代码", "A", { pattern: "[A-Za-z]", maxLength: 1, hint: "由省级住房城乡建设主管部门统一编排的 1 位英文字母" }),
  select("operation", "操作类别", "01", CONSTRUCTION_SPECIAL_OPERATIONS),
  yearField(2008, "year", "发证年份"),
], (values) => `${values.province}${values.cityCode.toUpperCase()}${values.operation}${values.year}${randomSerial(6)}`);
configure("construction-safety-personnel", [
  provinceField("province", "发证省级行政区"),
  select("category", "人员类别", "A", [["A", "A · 企业主要负责人"], ["B", "B · 项目负责人"], ["C1", "C1 · 专职安全生产管理人员（机械）"], ["C2", "C2 · 专职安全生产管理人员（土建）"], ["C3", "C3 · 专职安全生产管理人员（综合）"]]),
  yearField(2004, "year", "发证年份"),
], (values) => `${values.province}建安${values.category}（${values.year}）${randomSerial(7)}号`);

// 农业
configure("seed-license", [
  select("business", "生产经营类型", "D", [["A", "A · 实行选育生产经营相结合"], ["B", "B · 主要农作物杂交种子及其亲本种子"], ["C", "C · 其他主要农作物种子"], ["D", "D · 非主要农作物种子"], ["E", "E · 种子进出口"], ["F", "F · 外商投资企业"], ["G", "G · 转基因农作物种子"], ["BC", "B、C · 主要农作物种子组合许可"], ["BCD", "B、C、D · 多类型组合许可"]]),
  radio("authorityLevel", "核发机关", "local", [["local", "地方农业农村主管部门"], ["national", "农业农村部"]]),
  areaField("authorityRegion", "发证机关所在地", { regionFormat: "shortName", unless: { field: "authorityLevel", values: ["national"] } }),
  yearField(2016, "firstIssueYear", "首次发证年份"),
], (values) => `${values.business}（${values.authorityLevel === "national" ? "农" : values.authorityRegion}）农种许字（${values.firstIssueYear}）第${randomSerial(4)}号`);
configure("pesticide-production-license", [provinceField()], (values) => `农药生许（${values.province}）${randomSerial(4)}号`);
configure("pesticide-operation-license", [
  areaField("authority", "发证机关所在地"),
  select("business", "经营类别", "2", [["1", "1 · 经营所有农药"], ["2", "2 · 经营限制使用农药以外的农药"]]),
], (values) => `农药经许（${provinceAbbreviationForArea(values.authority)}）${values.authority}${values.business}${randomSerial(4)}号`);
configure("veterinary-drug-approval", [
  select("category", "批准文号类别", "兽药字", [["兽药字", "兽药产品"], ["兽药添字", "兽药添加剂产品"], ["兽药生字", "兽用生物制品"], ["兽药原字", "兽药原料药"], ["兽药临字", "临床试验用兽药"]]),
  select("provinceCode", "生产企业所在省级行政区", "01", VETERINARY_PROVINCE_OPTIONS),
  text("enterpriseCode", "生产企业编号", "001", { pattern: "[0-9]{3}", maxLength: 3, inputMode: "numeric" }),
  text("productCode", "产品品种编号", "0001", { pattern: "[0-9]{4}", maxLength: 4, inputMode: "numeric" }),
], (values) => `${values.category}${values.provinceCode}${values.enterpriseCode}${values.productCode}`, false);
configure("agricultural-driver-file", [areaField()], (values) => `${values.areaCode}${randomSerial(6)}`);
configure("organic-product-certificate", [
  radio("institutionKind", "认证机构类型", "domestic", [["domestic", "境内认证机构"], ["foreign", "境外认证机构"]]),
  text("domesticInstitution", "认证机构批准号顺序码", "001", { pattern: "[0-9]{3,4}", maxLength: 4, inputMode: "numeric", when: { field: "institutionKind", values: ["domestic"] } }),
  text("foreignInstitution", "境外认证机构批准号顺序码", "F01", { pattern: "F[0-9]{2,3}", maxLength: 4, when: { field: "institutionKind", values: ["foreign"] } }),
  yearField(2005, "year", "认证年份"),
  checkbox("childCertificate", "子证书", { controlLabel: "生成子证书编号" }),
], (values) => {
  const institution = values.institutionKind === "foreign" ? values.foreignInstitution : values.domesticInstitution;
  const base = `${institution}-OP-${values.year.slice(-2)}-${randomSerial(5)}`;
  return values.childCertificate ? `${base}-${randomSerial(2)}` : base;
});
configure("organic-product-mark", [
  text("institution", "认证机构代码", "0001", { pattern: "[0-9]{4}", maxLength: 4, inputMode: "numeric" }),
  yearField(2005, "year", "认证标志印制年份"),
], (values) => `${values.institution}${values.year.slice(-2)}${randomSerial(12)}`);

// 卫生
configure("health-organization", [
  radio("organizationKind", "组织机构代码来源", "legal", [["legal", "法人或其他组织机构代码"], ["internal", "卫生行政部门内部代码（PDY）"]]),
  customRandom("organizationBody", "组织机构代码本体", "12345678", { pattern: "[0-9A-Za-z]{8}", maxLength: 8, rangeHint: "输入范围：8 位数字或大写英文字母", when: { field: "organizationKind", values: ["legal"] } }),
  customRandom("internalSequence", "卫生机构登记顺序号", "00001", { pattern: "(?:0000[1-9]|000[1-9][0-9]|00[1-9][0-9]{2}|0[1-9][0-9]{3}|[1-9][0-9]{4})", maxLength: 5, inputMode: "numeric", rangeHint: "输入范围：00001–99999", when: { field: "organizationKind", values: ["internal"] } }),
  areaField("areaCode", "机构所在行政区划"),
  select("economicType", "机构登记注册类型", "11", [["11", "11 · 国有全资"], ["12", "12 · 集体全资"], ["13", "13 · 股份合作"], ["14", "14 · 联营"], ["17", "17 · 私有"], ["19", "19 · 其他内资"], ["20", "20 · 港澳台投资"], ["21", "21 · 内地和港澳台合资"], ["22", "22 · 内地和港澳台合作"], ["30", "30 · 国外投资"], ["31", "31 · 中外合资"], ["32", "32 · 中外合作"], ["90", "90 · 其他"]]),
  select("institutionCategoryLarge", "卫生机构（组织）大类", "A", HEALTH_ORGANIZATION_LARGE_OPTIONS),
  {
    id: "institutionCategoryMiddle", label: "卫生机构（组织）中类", defaultValue: "A1", type: "select",
    options: HEALTH_ORGANIZATION_MIDDLE_OPTIONS_BY_LARGE.A,
    optionsFrom: "institutionCategoryLarge", optionsBy: HEALTH_ORGANIZATION_MIDDLE_OPTIONS_BY_LARGE,
  },
  {
    id: "institutionCategory", label: "卫生机构（组织）小类", defaultValue: "A100", type: "select",
    options: HEALTH_ORGANIZATION_FINAL_OPTIONS_BY_MIDDLE.A1,
    optionsFrom: "institutionCategoryMiddle", optionsBy: HEALTH_ORGANIZATION_FINAL_OPTIONS_BY_MIDDLE,
  },
  select("management", "机构分类管理", "1", [["1", "1 · 非营利性医疗机构"], ["2", "2 · 营利性医疗机构"], ["9", "9 · 其他卫生机构"]]),
], (values) => {
  const organizationBody = values.organizationBody === RANDOM_FIELD_SENTINEL
    ? randomCharacters(ORGANIZATION_CODE_CHARACTERS, 8)
    : values.organizationBody;
  const internalSequence = values.internalSequence === RANDOM_FIELD_SENTINEL ? randomSerial(5) : values.internalSequence;
  const body = values.organizationKind === "internal" ? `PDY${internalSequence}` : organizationBody;
  const organization = `${body}${calculateOrganizationCodeCheck(body)}`;
  return `${organization.slice(0, 8)}-${organization[8]} ${values.areaCode} ${values.economicType} ${values.institutionCategory} ${values.management}`;
}, (values) => values.organizationKind === "internal"
  ? values.internalSequence === RANDOM_FIELD_SENTINEL
  : values.organizationBody === RANDOM_FIELD_SENTINEL);
configure("physician-qualification", [
  yearField(1999, "year", "资格取得年份"), provinceNumericField(),
  select("level", "医师级别", "1", [["1", "执业医师"], ["2", "执业助理医师"], ["X", "乡镇执业助理医师"]]),
  select("category", "医师类别", "1", [["1", "临床"], ["2", "口腔"], ["3", "公共卫生"], ["4", "中医"]]),
  ...citizenIdentityFields({ allowLegacy: true }),
], (values) => `${values.year}${values.provinceCode}${values.level}${values.category}${embeddedCitizenIdentity(values, true)}`,
(values) => values.identityManual !== "true");
configure("physician-practice", [
  select("level", "执业级别", "1", [["1", "1 · 执业医师"], ["2", "2 · 执业助理医师"], ["5", "5 · 中医（专长）医师"]]),
  {
    id: "category", label: "执业类别", defaultValue: "10", type: "select", optionsFrom: "level",
    options: [["10", "10 · 临床"], ["20", "20 · 口腔"], ["30", "30 · 公共卫生"], ["41", "41 · 中医"], ["42", "42 · 中西医结合"], ["43", "43 · 蒙医"], ["44", "44 · 藏医"], ["45", "45 · 维医"], ["46", "46 · 傣医"], ["47", "47 · 中医（朝医）"], ["48", "48 · 中医（壮医）"], ["49", "49 · 哈萨克医"], ["40", "40 · 中医（其他少数民族医）"]]
      .map(([value, label]) => ({ value, label })),
    optionsBy: {
      "1": [["10", "10 · 临床"], ["20", "20 · 口腔"], ["30", "30 · 公共卫生"], ["41", "41 · 中医"], ["42", "42 · 中西医结合"], ["43", "43 · 蒙医"], ["44", "44 · 藏医"], ["45", "45 · 维医"], ["46", "46 · 傣医"], ["47", "47 · 中医（朝医）"], ["48", "48 · 中医（壮医）"], ["49", "49 · 哈萨克医"], ["40", "40 · 中医（其他少数民族医）"]]
        .map(([value, label]) => ({ value, label })),
      "2": [["10", "10 · 临床"], ["20", "20 · 口腔"], ["30", "30 · 公共卫生"], ["41", "41 · 中医"], ["42", "42 · 中西医结合"], ["43", "43 · 蒙医"], ["44", "44 · 藏医"], ["45", "45 · 维医"], ["46", "46 · 傣医"], ["47", "47 · 中医（朝医）"], ["48", "48 · 中医（壮医）"], ["49", "49 · 哈萨克医"], ["40", "40 · 中医（其他少数民族医）"]]
        .map(([value, label]) => ({ value, label })),
      "5": [["41", "41 · 中医"], ["43", "43 · 蒙医"], ["44", "44 · 藏医"], ["45", "45 · 维医"], ["46", "46 · 傣医"], ["47", "47 · 中医（朝医）"], ["48", "48 · 中医（壮医）"], ["49", "49 · 哈萨克医"], ["40", "40 · 中医（其他少数民族医）"]]
        .map(([value, label]) => ({ value, label })),
    },
  },
  areaField("authority", "执业注册机关所在地"),
], (values) => `${values.level}${values.category}${values.authority}${randomSerial(6)}`);
configure("nurse-practice", [
  yearField(1994, "year", "首次注册年份"),
  provinceNumericField("provinceCode", "首次注册省级行政区"),
], (values) => `${values.year}${values.provinceCode}${randomSerial(6)}`);
configure("disinfection-production-license", [provinceField("province", "发证省级行政区"), yearField(1990, "year", "发证年份")], (values) => `（${values.province}）卫消证字（${values.year}）第${randomSerial(4)}号`);
configure("drinking-water-product-approval", [
  radio("source", "产品来源", "domestic", [["domestic", "国产产品"], ["imported", "进口产品"]]),
  provinceField("province", "许可省级行政区"),
  yearField(1990, "year", "批准年份"),
], (values) => `（${values.province}）卫水${values.source === "imported" ? "进" : ""}字（${values.year}）第${randomSerial(4)}号`);
configure("drug-approval", [
  radio("source", "药品来源", "domestic", [["domestic", "境内生产"], ["hkmt", "香港特别行政区、澳门特别行政区或台湾地区生产"], ["overseas", "境外生产"]]),
  select("category", "药品类别", "H", [["H", "H · 化学药"], ["Z", "Z · 中药"], ["S", "S · 生物制品"]]),
  yearField(1985, "year", "批准年份"),
], (values) => `国药准字${values.category}${values.source === "hkmt" ? "C" : values.source === "overseas" ? "J" : ""}${values.year}${randomSerial(4)}`);
configure("medical-device-registration", [
  radio("source", "产品来源", "domestic", [["domestic", "境内医疗器械"], ["imported", "进口医疗器械"], ["hkmt", "香港、澳门、台湾地区医疗器械"]]),
  select("classCode", "管理类别", "2", [["2", "第二类"], ["3", "第三类"]]),
  provinceField("province", "注册审批省级行政区", { whenAll: [{ field: "source", values: ["domestic"] }, { field: "classCode", values: ["2"] }] }),
  yearField(2014, "year", "首次注册年份"),
  text("productCategory", "产品分类编码", "01", { pattern: "[0-9]{2}", maxLength: 2, inputMode: "numeric", hint: "按医疗器械分类目录选择" }),
], (values) => {
  const prefix = values.source === "imported" ? "国械注进" : values.source === "hkmt" ? "国械注许" : values.classCode === "3" ? "国械注准" : `${values.province}械注准`;
  return `${prefix}${values.year}${values.classCode}${values.productCategory}${randomSerial(4)}`;
});
configure("class-one-medical-device-filing", [
  radio("source", "产品来源", "domestic", [["domestic", "境内产品"], ["imported", "进口及港澳台产品"]]),
  areaField("region", "备案部门所在地", { regionFormat: "shortName", when: { field: "source", values: ["domestic"] } }),
  yearField(2014, "year", "备案年份"),
], (values) => `${values.source === "imported" ? "国" : values.region}械备${values.year}${randomSerial(4)}号`);
configure("medical-device-production-license", [
  provinceField("region", "发证省级行政区"),
  yearField(2014, "year", "发证年份"),
], (values) => `${values.region}药监械生产许${values.year}${randomSerial(4)}号`);
configure("class-one-medical-device-production-filing", [
  areaField("region", "备案部门所在地", { regionFormat: "shortName" }),
  yearField(2014, "year", "备案年份"),
], (values) => `${values.region}药监械生产备${values.year}${randomSerial(4)}号`);
configure("cosmetics-production-license", [provinceField(), yearField(2016, "year", "发证年份")], (values) => `${values.province}妆${values.year}${randomSerial(4)}`);

// 应急管理
configure("safety-production-license", [
  select("industry", "许可业务类别", "FM", [["MK", "煤矿"], ["FM", "非煤矿山"], ["WH", "危险化学品"], ["SY", "石油天然气"], ["YH", "烟花爆竹生产"]]),
  {
    id: "authority", label: "发证机关", defaultValue: "京", type: "select", optionsFrom: "industry",
    options: [["国", "应急管理部"], ...PROVINCE_OPTIONS].map(([value, label]) => ({ value, label })),
    optionsBy: Object.fromEntries(["MK", "FM", "WH", "SY"].map((industry) => [industry, [["国", "应急管理部"], ...PROVINCE_OPTIONS].map(([value, label]) => ({ value, label }))]).concat([
      ["YH", PROVINCE_OPTIONS.map(([value, label]) => ({ value, label }))],
    ])),
  },
  select("productType", "许可产品类型代码", "31", Array.from({ length: 31 }, (_, index) => {
    const code = String(31 - index).padStart(2, "0");
    return [code, `${code} · 烟花爆竹许可产品组合代码`];
  }), { when: { field: "industry", values: ["YH"] }, hint: "代码 01～31 对应礼花弹、黑火药、引火线、爆竹和烟花的许可组合" }),
  yearField(2002, "year", "发证年份"),
], (values) => values.industry === "YH"
  ? `（${values.authority}）YH安许证字〔${values.year}〕${values.productType}${randomSerial(4)}号`
  : `（${values.authority}）${values.industry}安许证〔${values.year}〕${String(randomIndex(9999) + 1)}号`);
configure("registered-safety-engineer", [
  select("institution", "注册机构", "11", [
    ["10", "10 · 中央企业总公司（总厂、集团公司）"], ...MAINLAND_ID_PREFIX_OPTIONS,
    ["66", "66 · 新疆生产建设兵团"], ["19", "19 · 应急管理部"],
    ["18", "18 · 香港、澳门"], ["17", "17 · 境外"],
  ]),
  yearField(2003, "year", "注册年份"),
], (values) => `${values.institution}${values.year.slice(-2)}${randomSerial(7)}`);
configure("special-operation-archive", [
  text("authority", "签发机关单位编码", "A110000", { pattern: "[A-Za-z][0-9A-Za-z]{6}", maxLength: 7, hint: "由全国安全培训考试信息管理平台或全国煤矿安全培训考试信息管理平台分配" }),
  select("table", "分表编码", "11", [...MAINLAND_ID_PREFIX_OPTIONS, ["99", "99 - 无居民身份证"]]),
  yearField(2000, "year", "核发年份"),
], (values) => `${values.authority}${values.table}3${values.year.slice(-2)}${randomSerial(6)}`);
configure("safety-knowledge-archive", [text("authority", "签发机关单位编码", "A110000", { pattern: "[A-Za-z][0-9A-Za-z]{6}", maxLength: 7, hint: "单位编码由全国安全培训考试信息管理平台分配并持续更新" }), select("table", "分表编码", "11", [...MAINLAND_ID_PREFIX_OPTIONS, ["99", "99 - 无居民身份证"]]), select("personType", "人员类型", "1", [["1", "1 · 主要负责人"], ["2", "2 · 安全生产管理人员"]]), yearField(2000, "year", "颁证年份")], (values) => `${values.authority}${values.table}${values.personType}${values.year.slice(-2)}${randomSerial(6)}`);
configure("hazardous-chemicals-operation-license", [areaField("authority", "发证机关所在地"), yearField(2021, "year", "发证年份")], (values) => `${values.authority}13${values.year}${randomSerial(5)}`);
configure("hazardous-chemicals-use-license", [provinceField(), text("authorityShortName", "发证机关地区简称", "西", { pattern: "[\u3400-\u9FFF]{1,4}", maxLength: 4, hint: "填写省级简称之后的市、县级发证机关规范简称" }), yearField(2022, "year", "发证年份")], (values) => `${values.province}${values.authorityShortName}危化使字[${values.year}]${randomSerial(6)}`);
configure("hazardous-chemicals-registration", [areaField("holderRegion", "持证主体所在地"), yearField(2022, "year", "发证年份")], (values) => `${values.holderRegion.slice(0, 4)}${values.year.slice(-2)}${randomSerial(5)}`);
configure("fireworks-wholesale-license", [provinceField(), yearField(2022, "year", "颁证年份")], (values) => `（${values.province}）PF[${values.year}]${randomSerial(5)}`);
configure("fireworks-retail-license", [provinceField(), yearField(2022, "year", "颁证年份")], (values) => `（${values.province}）LS[${values.year}]${randomSerial(5)}`);
configure("precursor-production-license", [areaField("authority", "发证机关所在地"), yearField(2021, "year", "颁证年份"), monthField("month", "颁证月份")], (values) => `（${provinceAbbreviationForArea(values.authority)}）1S${values.authority}${values.year.slice(-2)}${values.month}${randomSerial(5)}`);
configure("precursor-operation-license", [areaField("authority", "发证机关所在地"), yearField(2021, "year", "颁证年份"), monthField("month", "颁证月份")], (values) => `（${provinceAbbreviationForArea(values.authority)}）1J${values.authority}${values.year.slice(-2)}${values.month}${randomSerial(5)}`);
configure("precursor-production-filing", [
  select("category", "备案类别", "2S", [["2S", "第二类非药品类易制毒化学品生产"], ["3S", "第三类非药品类易制毒化学品生产"]]),
  areaField("authority", "备案机关所在地"), yearField(2021, "year", "备案年份"), monthField("month", "备案月份"),
], (values) => `（${provinceAbbreviationForArea(values.authority)}）${values.category}${values.authority}${values.year.slice(-2)}${values.month}${randomSerial(5)}`);
configure("precursor-operation-filing", [
  select("category", "备案类别", "2J", [["2J", "第二类非药品类易制毒化学品经营"], ["3J", "第三类非药品类易制毒化学品经营"]]),
  areaField("authority", "备案机关所在地"), yearField(2021, "year", "备案年份"), monthField("month", "备案月份"),
], (values) => `（${provinceAbbreviationForArea(values.authority)}）${values.category}${values.authority}${values.year.slice(-2)}${values.month}${randomSerial(5)}`);
configure("safety-assessment-qualification", [provinceField(), radio("authorityType", "发证机关类别", "emergency", [["emergency", "省级应急管理厅（局）"], ["coal", "省级煤矿安全生产监督管理部门"]])], (values) => `APJ-（${values.province}${values.authorityType === "coal" ? "·煤" : ""}）-${randomSerial(3)}`);
configure("safety-testing-qualification", [provinceField(), select("authority", "发证机关", "应急", [["应急", "省级应急管理厅（局）"], ["煤监", "省级煤矿安全生产监督管理部门"]]), yearField(2019, "year", "发证年份")], (values) => `${values.province}${values.authority}${values.year.slice(-2)}${randomSerial(2)}`);
configure("fire-engineer-registration", [select("level", "注册级别", "1", [["1", "一级注册消防工程师"], ["2", "二级注册消防工程师"]]), provinceNumericField("province", "注册省级行政区"), yearField(2021, "year", "注册年份")], (values) => `${values.level}${values.province}${values.year.slice(-2)}${randomSerial(6)}`);

export const GENERATOR_FORM_CONFIGS = CONFIGS;
export const REGISTERED_GENERATOR_FORM_IDS = new Set(CONFIGS.keys());

/** @param {GeneratorField} field @param {Record<string, string>} values */
export function generatorFieldIsVisible(field, values) {
  const included = !field.when || field.when.values.includes(values[field.when.field]);
  const allIncluded = field.whenAll?.every((condition) => condition.values.includes(values[condition.field])) ?? true;
  const excluded = field.unless?.values.includes(values[field.unless.field]) ?? false;
  return included && allIncluded && !excluded;
}
