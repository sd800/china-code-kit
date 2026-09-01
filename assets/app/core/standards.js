const USCC_CHARACTERS = "0123456789ABCDEFGHJKLMNPQRTUWXY";
const USCC_WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];
const ORGANIZATION_CODE_WEIGHTS = [3, 7, 9, 10, 5, 8, 4, 2];
const USCC_ORGANIZATION_TYPE_CODES = new Set([
  "11", "12", "13", "19", "21", "29", "31", "32", "33", "34", "35", "39", "41", "49",
  "51", "52", "53", "59", "61", "62", "69", "71", "72", "79", "81", "89", "91", "92", "93",
  "A1", "A9", "N1", "N2", "N3", "N9", "Y1",
]);

/**
 * GB 11714 组织机构代码校验码：本体代码中的字母按 A=10…Z=35 取值。
 * @param {string} body
 */
export function calculateOrganizationCodeCheck(body) {
  if (!/^[0-9A-Z]{8}$/.test(body)) return "";
  const total = [...body].reduce((sum, character, index) => {
    const value = /\d/.test(character) ? Number(character) : character.charCodeAt(0) - 55;
    return sum + value * ORGANIZATION_CODE_WEIGHTS[index];
  }, 0);
  const check = 11 - (total % 11);
  if (check === 10) return "X";
  if (check === 11) return "0";
  return String(check);
}

/** @param {string} value */
export function checkOrganizationCode(value) {
  return /^[0-9A-Z]{8}[0-9X]$/.test(value)
    && calculateOrganizationCodeCheck(value.slice(0, 8)) === value.at(-1);
}

/** @param {string} value */
export function checkUnifiedSocialCredit(value) {
  if (!/^[1-9ANY][1-59][0-9ABCDEFGHJKLMNPQRTUWXY]{16}$/.test(value)
    || !USCC_ORGANIZATION_TYPE_CODES.has(value.slice(0, 2))) return false;
  const sum = [...value.slice(0, 17)].reduce((total, character, index) => {
    return total + USCC_CHARACTERS.indexOf(character) * USCC_WEIGHTS[index];
  }, 0);
  return checkOrganizationCode(value.slice(8, 17))
    && USCC_CHARACTERS[(31 - (sum % 31)) % 31] === value.at(-1);
}

/** @param {string} value */
export function checkIsbn10(value) {
  if (!/^\d{9}[\dX]$/.test(value)) return false;
  const total = [...value].reduce((sum, character, index) => {
    const digit = character === "X" ? 10 : Number(character);
    return sum + digit * (10 - index);
  }, 0);
  return total % 11 === 0;
}

/** @param {string} value */
export function checkMod10(value) {
  if (!/^\d+$/.test(value) || value.length < 2) return false;
  const total = [...value].reduce((sum, character, index) => {
    return sum + Number(character) * (index % 2 === value.length % 2 ? 3 : 1);
  }, 0);
  return total % 10 === 0;
}

/**
 * 金融机构编码中的字母先按 A=10…Z=35 展开，再按 Luhn Mod-10 计算末位数字。
 * @param {string} body
 */
export function calculateFinancialInstitutionCheck(body) {
  if (!/^[0-9A-Z]+$/.test(body)) return "";
  const digits = [...body].flatMap((character) => {
    const value = /\d/.test(character) ? character : String(character.charCodeAt(0) - 55);
    return [...value].map(Number);
  });
  const total = digits.reduce((sum, digit, index) => {
    const doubled = (digits.length - index) % 2 === 1;
    const value = doubled ? digit * 2 : digit;
    return sum + (value > 9 ? value - 9 : value);
  }, 0);
  return String((10 - (total % 10)) % 10);
}

/** @param {string} value */
export function checkFinancialInstitutionCode(value) {
  return /^[0-9A-Z]{14}$/.test(value)
    && calculateFinancialInstitutionCheck(value.slice(0, -1)) === value.at(-1);
}

/**
 * GB/T 17710 中的纯数字 MOD 11,10 校验字符。
 * @param {string} body
 */
export function calculateMod1110(body) {
  if (!/^\d+$/.test(body)) return "";
  let interim = 10;
  for (const character of body) {
    let sum = (Number(character) + interim) % 10;
    if (sum === 0) sum = 10;
    interim = (sum * 2) % 11;
  }
  return String((11 - interim) % 10);
}

/** @param {string} value */
export function checkMod1110(value) {
  return /^\d{2,}$/.test(value) && calculateMod1110(value.slice(0, -1)) === value.at(-1);
}

/** @type {Map<string, number>} */
const SPECIAL_EQUIPMENT_VALUES = new Map();
for (let value = 0; value <= 9; value += 1) SPECIAL_EQUIPMENT_VALUES.set(String(value), value);
for (const [index, character] of [..."ABCDEFGHJKLMNPRSTUVWXYZ"].entries()) SPECIAL_EQUIPMENT_VALUES.set(character, index + 10);
SPECIAL_EQUIPMENT_VALUES.set("I", 33);
SPECIAL_EQUIPMENT_VALUES.set("O", 34);
SPECIAL_EQUIPMENT_VALUES.set("Q", 35);

/**
 * TSG 08—2026 特种设备代码校验位。前 19 位依次乘以 1—19，
 * 总和除以 103 后取余数的个位数字。
 * @param {string} body
 */
export function calculateSpecialEquipmentCheck(body) {
  if (!/^[0-9A-Z]{19}$/.test(body)) return "";
  const total = [...body].reduce((sum, character, index) => {
    const value = SPECIAL_EQUIPMENT_VALUES.get(character);
    return value === undefined ? Number.NaN : sum + value * (index + 1);
  }, 0);
  return Number.isFinite(total) ? String((total % 103) % 10) : "";
}

/** @param {string} value */
export function checkSpecialEquipmentCode(value) {
  return /^[0-9A-Z]{20}$/.test(value)
    && calculateSpecialEquipmentCheck(value.slice(0, -1)) === value.at(-1);
}

/** @param {string} value */
export function checkIssn(value) {
  if (!/^\d{7}[\dX]$/.test(value)) return false;
  const total = [...value].reduce((sum, character, index) => {
    const digit = character === "X" ? 10 : Number(character);
    return sum + digit * (8 - index);
  }, 0);
  return total % 11 === 0;
}

const VIN_VALUES = new Map(Object.entries({
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
}));
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

/** @param {string} value */
export function checkVin(value) {
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(value)) return false;
  const total = [...value].reduce((sum, character, index) => {
    const digit = /\d/.test(character) ? Number(character) : VIN_VALUES.get(character) ?? -100;
    return sum + digit * VIN_WEIGHTS[index];
  }, 0);
  const remainder = total % 11;
  return value[8] === (remainder === 10 ? "X" : String(remainder));
}

/** @param {string} value */
export function checkPatentApplication(value) {
  if (!/^\d{12}[\dX]$/.test(value)) return false;
  const weights = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5];
  const total = [...value.slice(0, 12)].reduce((sum, character, index) => sum + Number(character) * weights[index], 0);
  const remainder = total % 11;
  return value.at(-1) === (remainder === 10 ? "X" : String(remainder));
}

/** @param {string} registrantAndPublication */
function chineseIsbnRegistrantLength(registrantAndPublication) {
  const marker = Number(registrantAndPublication.slice(0, 6));
  if (marker < 100_000) return 2;
  if (marker < 500_000) return 3;
  if (marker < 800_000) return 4;
  if (marker < 900_000) return 5;
  return 6;
}

/** @param {string} value */
export function formatIsbn(value) {
  const digits = value.replace(/^ISBN/, "");
  if (digits.length === 10) {
    const group = digits[0];
    const payload = digits.slice(1, 9);
    const registrantLength = group === "7" ? chineseIsbnRegistrantLength(payload) : 3;
    return `ISBN ${group}-${payload.slice(0, registrantLength)}-${payload.slice(registrantLength)}-${digits[9]}`;
  }
  if (digits.length !== 13) return `ISBN ${digits}`;
  const prefix = digits.slice(0, 3);
  const group = digits[3];
  const registrantAndTitle = digits.slice(4, 12);
  const registrantLength = group === "7" ? chineseIsbnRegistrantLength(registrantAndTitle) : 4;
  return `ISBN ${prefix}-${group}-${registrantAndTitle.slice(0, registrantLength)}-${registrantAndTitle.slice(registrantLength)}-${digits[12]}`;
}

/** @param {string} value */
export function yearLooksValid(value, minimum = 1900) {
  if (!/^\d{4}$/.test(value)) return false;
  const year = Number(value);
  return year >= minimum;
}
