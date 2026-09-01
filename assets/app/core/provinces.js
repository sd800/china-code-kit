/**
 * 省级行政区划代码、中文简称和字母码。
 * 字母码采用 GB/T 2260 省级代码表中的两字代码；HLJ、NMG 为输入兼容别名。
 *
 * @typedef ProvinceCode
 * @property {string} numeric
 * @property {string} abbreviation
 * @property {string} name
 * @property {string} alpha
 * @property {string[]} aliases
 */

/** @type {ProvinceCode[]} */
export const PROVINCE_CODES = [
  { numeric: "110000", abbreviation: "京", name: "北京市", alpha: "BJ", aliases: ["北京", "北京市"] },
  { numeric: "120000", abbreviation: "津", name: "天津市", alpha: "TJ", aliases: ["天津", "天津市"] },
  { numeric: "130000", abbreviation: "冀", name: "河北省", alpha: "HE", aliases: ["河北", "河北省"] },
  { numeric: "140000", abbreviation: "晋", name: "山西省", alpha: "SX", aliases: ["山西", "山西省"] },
  { numeric: "150000", abbreviation: "蒙", name: "内蒙古自治区", alpha: "NM", aliases: ["内", "内蒙古", "内蒙", "内蒙古自治区", "NMG"] },
  { numeric: "210000", abbreviation: "辽", name: "辽宁省", alpha: "LN", aliases: ["辽宁", "辽宁省"] },
  { numeric: "220000", abbreviation: "吉", name: "吉林省", alpha: "JL", aliases: ["吉林", "吉林省"] },
  { numeric: "230000", abbreviation: "黑", name: "黑龙江省", alpha: "HL", aliases: ["黑龙江", "黑龙江省", "HLJ"] },
  { numeric: "310000", abbreviation: "沪", name: "上海市", alpha: "SH", aliases: ["上海", "上海市"] },
  { numeric: "320000", abbreviation: "苏", name: "江苏省", alpha: "JS", aliases: ["江苏", "江苏省"] },
  { numeric: "330000", abbreviation: "浙", name: "浙江省", alpha: "ZJ", aliases: ["浙江", "浙江省"] },
  { numeric: "340000", abbreviation: "皖", name: "安徽省", alpha: "AH", aliases: ["安徽", "安徽省"] },
  { numeric: "350000", abbreviation: "闽", name: "福建省", alpha: "FJ", aliases: ["福建", "福建省"] },
  { numeric: "360000", abbreviation: "赣", name: "江西省", alpha: "JX", aliases: ["江西", "江西省"] },
  { numeric: "370000", abbreviation: "鲁", name: "山东省", alpha: "SD", aliases: ["山东", "山东省"] },
  { numeric: "410000", abbreviation: "豫", name: "河南省", alpha: "HA", aliases: ["河南", "河南省"] },
  { numeric: "420000", abbreviation: "鄂", name: "湖北省", alpha: "HB", aliases: ["湖北", "湖北省"] },
  { numeric: "430000", abbreviation: "湘", name: "湖南省", alpha: "HN", aliases: ["湖南", "湖南省"] },
  { numeric: "440000", abbreviation: "粤", name: "广东省", alpha: "GD", aliases: ["广东", "广东省"] },
  { numeric: "450000", abbreviation: "桂", name: "广西壮族自治区", alpha: "GX", aliases: ["广西", "广西壮族自治区"] },
  { numeric: "460000", abbreviation: "琼", name: "海南省", alpha: "HI", aliases: ["海南", "海南省"] },
  { numeric: "500000", abbreviation: "渝", name: "重庆市", alpha: "CQ", aliases: ["重庆", "重庆市"] },
  { numeric: "510000", abbreviation: "川", name: "四川省", alpha: "SC", aliases: ["四川", "四川省", "蜀"] },
  { numeric: "520000", abbreviation: "贵", name: "贵州省", alpha: "GZ", aliases: ["贵州", "贵州省", "黔"] },
  { numeric: "530000", abbreviation: "云", name: "云南省", alpha: "YN", aliases: ["云南", "云南省", "滇"] },
  { numeric: "540000", abbreviation: "藏", name: "西藏自治区", alpha: "XZ", aliases: ["西藏", "西藏自治区"] },
  { numeric: "610000", abbreviation: "陕", name: "陕西省", alpha: "SN", aliases: ["陕西", "陕西省", "秦"] },
  { numeric: "620000", abbreviation: "甘", name: "甘肃省", alpha: "GS", aliases: ["甘肃", "甘肃省", "陇"] },
  { numeric: "630000", abbreviation: "青", name: "青海省", alpha: "QH", aliases: ["青海", "青海省"] },
  { numeric: "640000", abbreviation: "宁", name: "宁夏回族自治区", alpha: "NX", aliases: ["宁夏", "宁夏回族自治区"] },
  { numeric: "650000", abbreviation: "新", name: "新疆维吾尔自治区", alpha: "XJ", aliases: ["新疆", "新疆维吾尔自治区"] },
  { numeric: "710000", abbreviation: "台", name: "台湾省", alpha: "TW", aliases: ["台湾", "台湾省"] },
  { numeric: "810000", abbreviation: "港", name: "香港特别行政区", alpha: "HK", aliases: ["香港", "香港特别行政区"] },
  { numeric: "820000", abbreviation: "澳", name: "澳门特别行政区", alpha: "MO", aliases: ["澳门", "澳门特别行政区"] },
];

const BY_ALPHA = new Map(PROVINCE_CODES.flatMap((province) => [
  /** @type {[string, ProvinceCode]} */ ([province.alpha, province]),
  ...province.aliases.filter((alias) => /^[A-Z]{3}$/.test(alias)).map((alias) => /** @type {[string, ProvinceCode]} */ ([alias, province])),
]));
const BY_NUMERIC = new Map(PROVINCE_CODES.map((province) => [province.numeric, province]));
const BY_CHINESE_NAME = new Map(PROVINCE_CODES.flatMap((province) => [
  province.abbreviation,
  province.name,
  ...province.aliases.filter((alias) => /^[\u3400-\u9fff]+$/.test(alias)),
].map((alias) => /** @type {[string, ProvinceCode]} */ ([alias, province]))));

const PREFIX_ALIASES = PROVINCE_CODES.flatMap((province) => [
  province.abbreviation,
  province.alpha,
  ...province.aliases,
].map((alias) => /** @type {[string, ProvinceCode]} */ ([alias, province])))
  .sort((left, right) => right[0].length - left[0].length);

/** @param {string} code */
export function lookupProvinceAlpha(code) {
  return BY_ALPHA.get(code.replace(/^CN/, "")) ?? null;
}

/** @param {string} code */
export function lookupProvinceNumeric(code) {
  return BY_NUMERIC.get(code) ?? null;
}

/** @param {string} name */
export function lookupProvinceChineseName(name) {
  return BY_CHINESE_NAME.get(name) ?? null;
}

/**
 * 仅生成额外识别候选，不改写输入框，也不产生纠正提示。
 * @param {string} value
 */
export function canonicalizeProvincePrefix(value) {
  for (const [alias, province] of PREFIX_ALIASES) {
    if (!value.startsWith(alias)) continue;
    return `${province.abbreviation}${value.slice(alias.length)}`;
  }
  return value;
}
