const MOD_11_2_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const MOD_11_2_VALUES = ["1", "0", "X", "9", "8", "7", "6", "5", "4", "3", "2"];

/** @param {string} value */
export function normalizeNumber(value) {
  return value
    .normalize("NFKC")
    .replace(/[\s\u00a0\u1680\u180e\u2000-\u200b\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+/gu, "")
    .toUpperCase();
}

/**
 * 用于格式识别的比较值。所有 Unicode 标点均视为可选分隔符；原输入不会被改写。
 * @param {string} value
 */
export function compactNumber(value) {
  return normalizeNumber(value).replace(/[^\p{L}\p{N}]/gu, "");
}

/** @param {string} body */
export function calculateMod112(body) {
  if (!/^\d{17}$/.test(body)) return "";
  const sum = [...body].reduce((total, character, index) => {
    return total + Number(character) * MOD_11_2_WEIGHTS[index];
  }, 0);
  return MOD_11_2_VALUES[sum % 11];
}

/** @param {string} number */
export function checkMod112(number) {
  return /^\d{17}[\dX]$/.test(number) && calculateMod112(number.slice(0, 17)) === number.at(-1);
}

/** @param {string} body */
export function calculateIcao731(body) {
  if (!/^[A-Z0-9]+$/.test(body)) return "";
  const weights = [7, 3, 1];
  const total = [...body].reduce((sum, character, index) => {
    const value = /\d/.test(character) ? Number(character) : character.charCodeAt(0) - 55;
    return sum + value * weights[index % weights.length];
  }, 0);
  return String(total % 10);
}

/** @param {number} year @param {number} month @param {number} day */
function isCalendarDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** @param {Date} [date] */
function localToday(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0"))
    .join("");
}

/** @param {Date} date */
function localTomorrow(date) {
  const tomorrow = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return localToday(tomorrow);
}

/**
 * 未来日期提示统一保留一天时差宽限；无效日历日期不会被标记为“未来日期”。
 * @param {number} year
 * @param {number} month
 * @param {number} day
 * @param {Date} [today]
 */
export function calendarDateIsFuture(year, month, day, today = new Date()) {
  if (!isCalendarDate(year, month, day)) return false;
  const compact = `${String(year).padStart(4, "0")}${String(month).padStart(2, "0")}${String(day).padStart(2, "0")}`;
  return compact > localTomorrow(today);
}

/**
 * @param {string} raw
 * @param {{ minYear?: number, today?: Date }} [options]
 */
export function parseFullDate(raw, options = {}) {
  const minYear = options.minYear ?? 1800;
  const year = Number(raw.slice(0, 4));
  const month = Number(raw.slice(4, 6));
  const day = Number(raw.slice(6, 8));
  const validShape = /^\d{8}$/.test(raw);
  const valid = validShape && year >= minYear && isCalendarDate(year, month, day);
  return {
    valid,
    future: valid && calendarDateIsFuture(year, month, day, options.today),
    value: valid ? formatDate(year, month, day) : `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`,
  };
}

/**
 * 旧版永居证只编码年份后两位；如两个世纪都合理，必须保留歧义而不能擅自断定。
 * @param {string} raw
 * @param {{ today?: Date }} [options]
 */
export function parseTwoDigitDate(raw, options = {}) {
  if (!/^\d{6}$/.test(raw)) return { valid: false, ambiguous: false, value: raw };
  const shortYear = Number(raw.slice(0, 2));
  const month = Number(raw.slice(2, 4));
  const day = Number(raw.slice(4, 6));
  const calendarCandidates = [1900 + shortYear, 2000 + shortYear].filter((year) => {
    return year >= 1800 && isCalendarDate(year, month, day);
  });
  const nonFutureCandidates = calendarCandidates.filter((year) => !calendarDateIsFuture(year, month, day, options.today));
  const candidates = nonFutureCandidates.length > 0 ? nonFutureCandidates : calendarCandidates;
  return {
    valid: candidates.length > 0,
    ambiguous: candidates.length > 1,
    future: candidates.length > 0 && candidates.every((year) => calendarDateIsFuture(year, month, day, options.today)),
    value: candidates.map((year) => formatDate(year, month, day)).join(" 或 ") || raw,
  };
}

/**
 * 根据解读字段的语义和值判断是否需要追加未来日期提示。
 * @param {{ label: string, value: string }} field
 * @param {Date} [today]
 */
export function fieldHasFutureDate(field, today = new Date()) {
  if (!/(?:日期|年份|年度)/.test(field.label) || /(?:流水|序号|顺序|批次|信息)/.test(field.label)) return false;
  const separatedDate = field.value.match(/(?:^|[^\d])(\d{4})\s*(?:年|[-/.])\s*(\d{1,2})\s*(?:月|[-/.])\s*(\d{1,2})/);
  if (separatedDate) return calendarDateIsFuture(Number(separatedDate[1]), Number(separatedDate[2]), Number(separatedDate[3]), today);
  const compactDate = field.value.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactDate && field.label.includes("日期")) return calendarDateIsFuture(Number(compactDate[1]), Number(compactDate[2]), Number(compactDate[3]), today);
  const years = [...field.value.matchAll(/(?:^|[^\d])(\d{4})(?=$|[^\d])/g)].map((match) => match[1]);
  return years.some((year) => yearIsBeyondTomorrow(year, today));
}

/** @param {string} value @param {Date} today */
function yearIsBeyondTomorrow(value, today) {
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  return /^\d{4}$/.test(value) && Number(value) > tomorrow.getFullYear();
}

/** @param {number} year @param {number} month @param {number} day */
export function formatDate(year, month, day) {
  return `${year} 年 ${String(month).padStart(2, "0")} 月 ${String(day).padStart(2, "0")} 日`;
}

/** @param {string} sequence */
export function sexFromSequence(sequence) {
  const last = Number(sequence.at(-1));
  return last % 2 === 0 ? "女" : "男";
}

/** @param {string} body @param {string} actual */
export function checksumDescription(body, actual) {
  const expected = calculateMod112(body);
  return {
    valid: expected === actual,
    value: expected === actual ? `通过（校验码 ${actual}）` : `未通过（应为 ${expected || "—"}，实际为 ${actual}）`,
  };
}

/** @param {string} body @param {string} actual */
export function oldPermitChecksumDescription(body, actual) {
  const expected = calculateIcao731(body);
  return {
    valid: expected === actual,
    value: expected === actual ? `通过（七三一校验码 ${actual}）` : `未通过（应为 ${expected || "—"}，实际为 ${actual}）`,
  };
}
