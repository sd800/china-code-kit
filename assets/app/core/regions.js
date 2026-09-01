/** @typedef {import("./types.js").RegionResult} RegionResult */

export const CITIZEN_PROVINCE_CODES = new Set([
  "11", "12", "13", "14", "15",
  "21", "22", "23",
  "31", "32", "33", "34", "35", "36", "37",
  "41", "42", "43", "44", "45", "46",
  "50", "51", "52", "53", "54",
  "61", "62", "63", "64", "65",
  "71",
  "81", "82", "83",
]);

export const APPLICATION_PROVINCE_CODES = new Set(
  [...CITIZEN_PROVINCE_CODES].filter((code) => !["81", "82", "83"].includes(code)),
);

const SPECIAL_AREAS = new Map([
  ["810000", "香港特别行政区"],
  ["820000", "澳门特别行政区"],
  ["830000", "台湾地区"],
]);

/**
 * [代码, 名称, 层级, 省, 市, 状态, 起始年, 终止年, 新代码]
 * @typedef {[string, string, string, string, string, string, string, string, string]} RegionRow
 */

/** @param {RegionRow[]} rows */
export function createRegionIndex(rows) {
  /** @type {Map<string, RegionRow[]>} */
  const byCode = new Map();
  for (const row of rows) {
    const records = byCode.get(row[0]) ?? [];
    records.push(row);
    byCode.set(row[0], records);
  }

  /** @param {string} code */
  function pickRecord(code) {
    const records = byCode.get(code) ?? [];
    return records.find((row) => row[5] === "active") ?? records.at(-1) ?? null;
  }

  /** @param {RegionRow} row */
  function rowToResult(row) {
    const [, name, level, province, rawCity, status, startYear, endYear, newCode] = row;
    const historical = status !== "active";
    let display = name;
    if (level === "county") {
      const city = rawCity === "直辖"
        ? (province.endsWith("市") ? "市辖区" : "省直辖县级行政区划")
        : rawCity;
      display = `${province} / ${city || "—"} / ${name}`;
    } else if (level === "prefecture") {
      display = `${province} / ${name}`;
    }
    const years = [startYear, endYear].filter(Boolean).join("–");
    const note = historical
      ? `历史区划代码${years ? `（${years}）` : ""}${newCode ? `；后续代码 ${newCode}` : ""}`
      : level === "province" ? "" : "现行区划代码（数据截至 2025 年）";
    return { known: true, code: row[0], display, historical, note };
  }

  const activeRows = /** @type {RegionRow[]} */ ([...byCode.keys()]
    .map((code) => pickRecord(code))
    .filter((row) => row?.[5] === "active")
    .sort((left, right) => left?.[0].localeCompare(right?.[0] ?? "") ?? 0));
  const provinceOptions = activeRows
    .filter((row) => row[2] === "province")
    .map((row) => ({ code: row[0], name: row[1] }));

  /** @param {string} provinceCode */
  function prefectureOptions(provinceCode) {
    const prefix = provinceCode.slice(0, 2);
    const prefectures = activeRows
      .filter((row) => row[2] === "prefecture" && row[0].startsWith(prefix))
      .map((row) => ({ code: row[0], name: row[1] }));
    const knownPrefixes = new Set(prefectures.map((item) => item.code.slice(0, 4)));
    const extraGroups = new Map();
    for (const row of activeRows) {
      if (row[2] !== "county" || !row[0].startsWith(prefix)) continue;
      const groupPrefix = row[0].slice(0, 4);
      if (knownPrefixes.has(groupPrefix) || extraGroups.has(groupPrefix)) continue;
      const label = groupPrefix === "5002"
        ? "市辖县"
        : row[4] === "直辖"
          ? (row[3].endsWith("市") ? "市辖区" : "省直辖县级行政区划")
        : row[4] || "省直辖县级行政区划";
      extraGroups.set(groupPrefix, { code: `${groupPrefix}00`, name: label });
    }
    return [...prefectures, ...extraGroups.values()]
      .sort((left, right) => left.code.localeCompare(right.code));
  }

  /** @param {string} provinceCode @param {string} prefectureCode */
  function countyOptions(provinceCode, prefectureCode) {
    const provincePrefix = provinceCode.slice(0, 2);
    const prefecturePrefix = prefectureCode.slice(0, 4);
    return activeRows
      .filter((row) => row[2] === "county" && row[0].startsWith(provincePrefix) && row[0].startsWith(prefecturePrefix))
      .map((row) => ({ code: row[0], name: row[1] }));
  }

  /** @param {string} name @param {string} provinceCode */
  function findActiveArea(name, provinceCode) {
    const provincePrefix = provinceCode.slice(0, 2);
    const row = activeRows.find((item) => item[1] === name && item[0].startsWith(provincePrefix));
    return row ? { code: row[0], name: row[1], level: row[2] } : null;
  }

  /** @param {string} areaCode */
  function countyAreas(areaCode) {
    const row = pickRecord(areaCode);
    if (!row || row[5] !== "active") return [];
    if (row[2] === "county") return [{ code: row[0], name: row[1] }];
    if (row[2] !== "prefecture") return [];
    return activeRows
      .filter((item) => item[2] === "county" && item[0].startsWith(row[0].slice(0, 4)))
      .map((item) => ({ code: item[0], name: item[1] }));
  }

  return {
    /** @param {string} code @returns {RegionResult} */
    lookupArea(code) {
      const special = SPECIAL_AREAS.get(code);
      if (special) return { known: true, code, display: special, historical: false, note: "法定固定地址码" };
      const row = pickRecord(code);
      if (row) return rowToResult(row);
      return {
        known: false,
        code,
        display: `${code}（本地区划库未收录）`,
        historical: false,
        note: "可能是新调整或未收录的行政区划代码，不能仅据此判定证件无效",
      };
    },

    /** @param {string} code @returns {RegionResult} */
    lookupApplication(code) {
      const normalized = code.length === 2 ? `${code}0000` : `${code}00`;
      const special = SPECIAL_AREAS.get(normalized);
      if (special) return { known: true, code: normalized, display: special, historical: false, note: "法定固定地址码" };
      const row = pickRecord(normalized);
      if (row) return rowToResult(row);
      return {
        known: false,
        code,
        display: `${code}（本地区划库未收录）`,
        historical: false,
        note: "首次申领地代码需人工核对",
      };
    },

    /** @returns {Array<{ code: string, name: string }>} */
    listProvinces() {
      return provinceOptions;
    },

    /** @param {string} provinceCode @returns {Array<{ code: string, name: string }>} */
    listPrefectures(provinceCode) {
      return prefectureOptions(provinceCode);
    },

    /** @param {string} provinceCode @param {string} prefectureCode @returns {Array<{ code: string, name: string }>} */
    listCounties(provinceCode, prefectureCode) {
      return countyOptions(provinceCode, prefectureCode);
    },

    /** @param {string} name @param {string} provinceCode */
    findActiveArea(name, provinceCode) {
      return findActiveArea(name, provinceCode);
    },

    /** @param {string} areaCode */
    listCountyAreas(areaCode) {
      return countyAreas(areaCode);
    },
  };
}
