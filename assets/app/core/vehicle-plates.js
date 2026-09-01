import { PROVINCE_CODES } from "./provinces.js";

// 机动车号牌的分类、适用地区与专用格式约束集中维护于此。
// 分类顺序与生成页一致；省级行政区顺序直接沿用 GB/T 2260 数字代码顺序。
/** @type {Array<[string, string]>} */
const CATEGORY_ROWS = [
  ["small-car", "小型汽车号牌"],
  ["large-car", "大型汽车号牌"],
  ["small-nev", "小型新能源汽车号牌"],
  ["large-nev", "大型新能源汽车号牌"],
  ["trailer", "挂车号牌"],
  ["embassy-car", "使馆汽车号牌"],
  ["consulate-car", "领馆汽车号牌"],
  ["hmt-entry", "港澳入出境车号牌"],
  ["coach-car", "教练汽车号牌"],
  ["police-car", "警用汽车号牌"],
  ["motorcycle", "摩托车号牌"],
  ["low-speed", "低速车号牌"],
  ["temporary", "临时行驶车号牌"],
  ["temporary-entry-car", "临时入境汽车号牌"],
  ["temporary-entry-motorcycle", "临时入境摩托车号牌"],
  ["tractor", "拖拉机号牌"],
  ["style-2002", "2002式机动车号牌车辆"],
];

const MAINLAND_PROVINCES = PROVINCE_CODES.filter((province) => Number(province.numeric.slice(0, 2)) <= 65);

/** @type {Array<[string, string]>} */
export const VEHICLE_PLATE_PROVINCE_OPTIONS = MAINLAND_PROVINCES.map((province) => [province.abbreviation, province.name]);

/** @type {Array<{ value: string, label: string }>} */
export const VEHICLE_PLATE_CATEGORY_OPTIONS = CATEGORY_ROWS.map(([value, label]) => ({ value, label }));

export const VEHICLE_PLATE_CATEGORY_NAMES = new Map(CATEGORY_ROWS);

// GA 36—2018 表 5、表 6 的启用顺序。字母组中的不同字母不改变能源类型，
// 只是随着号段容量依次启用，因此由生成器作为序号的一部分随机选取。
export const VEHICLE_PLATE_ENERGY_LETTERS = Object.freeze({
  pure: "DABCE",
  "non-pure": "FGHJK",
});

// GA 36-2018/XG2-2026 新增号段；生成时必须由用户单独允许后才加入候选池。
export const VEHICLE_PLATE_2026_ENERGY_LETTERS = Object.freeze({
  pure: "PQRST",
  "non-pure": "LMN",
});

/** @param {string} letter */
export function vehiclePlateNewEnergyType(letter) {
  if (`${VEHICLE_PLATE_ENERGY_LETTERS.pure}${VEHICLE_PLATE_2026_ENERGY_LETTERS.pure}`.includes(letter)) return "纯电动汽车";
  if (`${VEHICLE_PLATE_ENERGY_LETTERS["non-pure"]}${VEHICLE_PLATE_2026_ENERGY_LETTERS["non-pure"]}`.includes(letter)) return "非纯电动汽车";
  return "";
}

// 所在地按外交部“外国驻华领事机构信息”现行名录归纳；天津不设置领馆汽车号牌。
const CONSULATE_PROVINCES = new Set([
  "蒙", "辽", "黑", "沪", "闽", "鲁", "鄂", "湘", "粤", "桂", "琼", "渝", "川", "云", "藏", "陕",
]);

const EMBASSY_PROVINCES = new Set(["京", "津"]);
/** @type {Readonly<Record<string, string>>} */
const STYLE_2002_AUTHORITIES = Object.freeze({ 京: "A", 津: "A", 浙: "A", 粤: "B" });

/** @param {string} province @param {string} category */
export function vehiclePlateCategoryIsAvailable(province, category) {
  if (category === "embassy-car") return EMBASSY_PROVINCES.has(province);
  if (category === "consulate-car") return CONSULATE_PROVINCES.has(province);
  if (category === "hmt-entry") return province === "粤";
  if (category === "style-2002") return Object.hasOwn(STYLE_2002_AUTHORITIES, province);
  return VEHICLE_PLATE_CATEGORY_NAMES.has(category);
}

/** @type {Record<string, Array<{ value: string, label: string }>>} */
export const VEHICLE_PLATE_CATEGORY_OPTIONS_BY_PROVINCE = Object.fromEntries(
  MAINLAND_PROVINCES.map((province) => [
    province.abbreviation,
    VEHICLE_PLATE_CATEGORY_OPTIONS.filter((category) => vehiclePlateCategoryIsAvailable(province.abbreviation, category.value)),
  ]),
);

/** @param {string} province */
export function isVehiclePlateConsulateProvince(province) {
  return CONSULATE_PROVINCES.has(province);
}

/** @param {string} province @param {string} authority */
export function isVehiclePlate2002Authority(province, authority) {
  return STYLE_2002_AUTHORITIES[province] === authority;
}

/** @param {string} province */
export function vehiclePlate2002Authority(province) {
  return STYLE_2002_AUTHORITIES[province] ?? "";
}

/**
 * 返回需要冻结的发牌机关选项。使领馆号牌的号码结构本身不编入发牌机关代号，
 * 但保留该行以使生成表单的字段顺序稳定、语义明确。
 * @param {string} province
 * @param {string} category
 */
export function fixedVehiclePlateAuthority(province, category) {
  if (category === "hmt-entry") return { value: "Z", label: "Z - 港澳入出境车号牌" };
  if (category === "style-2002") {
    const authority = vehiclePlate2002Authority(province);
    if (authority) return { value: authority, label: `${authority} - 2002式机动车号牌试点发牌机关` };
  }
  return null;
}

/**
 * @param {string} province
 * @param {string} authority
 * @param {string} authorityName
 */
export function vehiclePlateAuthorityLabel(province, authority, authorityName) {
  const code = `${province}${authority}`;
  if (code === "京B") return `${authority} - ${authorityName}（出租车）`;
  if (code === "津E") return `${authority} - ${authorityName}（出租车）`;
  if (code === "沪C") return `${authority} - ${authorityName}（禁止驶入上海中心城区规定区域）`;
  if (code === "粤Z") return `${authority} - 港澳入出境车号牌`;
  return `${authority} - ${authorityName}`;
}
