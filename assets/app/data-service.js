import { retryModuleImport } from "./module-retry.js";
import { createRegionIndex } from "./core/regions.js";
import { PROVINCE_CODES } from "./core/provinces.js";
import { isOrdinaryMobileHlr, isSpecialMobileNetwork } from "./core/telephone-services.js";
/** @typedef {import("./core/types.js").CountryResult} CountryResult */
/** @typedef {import("./core/types.js").CountryAlpha2Result} CountryAlpha2Result */
/** @typedef {import("./core/types.js").EducationInstitutionResult} EducationInstitutionResult */
/** @typedef {import("./core/types.js").EducationSpecialtyResult} EducationSpecialtyResult */
/** @typedef {import("./core/types.js").CourtResult} CourtResult */
/** @typedef {import("./core/types.js").TelephoneAreaResult} TelephoneAreaResult */
/** @typedef {import("./core/types.js").MobileNetworkResult} MobileNetworkResult */
/** @typedef {import("./core/types.js").MobileHlrResult} MobileHlrResult */
/** @typedef {import("./core/types.js").VehiclePlateProfile} VehiclePlateProfile */
/** @typedef {import("./core/regions.js").createRegionIndex} CreateRegionIndex */

const REGION_BUCKET_LOADERS = new Map([
  ["1", () => retryModuleImport("data/regions/regions-1.js", () => import("../data/regions/regions-1.js"))],
  ["2", () => retryModuleImport("data/regions/regions-2.js", () => import("../data/regions/regions-2.js"))],
  ["3", () => retryModuleImport("data/regions/regions-3.js", () => import("../data/regions/regions-3.js"))],
  ["4", () => retryModuleImport("data/regions/regions-4.js", () => import("../data/regions/regions-4.js"))],
  ["5", () => retryModuleImport("data/regions/regions-5.js", () => import("../data/regions/regions-5.js"))],
  ["6", () => retryModuleImport("data/regions/regions-6.js", () => import("../data/regions/regions-6.js"))],
]);

const REGION_PROVINCE_PREFIXES = new Set(
  PROVINCE_CODES
    .map((province) => province.numeric.slice(0, 2))
    .filter((prefix) => Number(prefix) <= 65),
);

/** @type {Parameters<typeof createRegionIndex>[0]} */
const REGION_BASE_ROWS = PROVINCE_CODES.map((province) => [
  province.numeric,
  province.name,
  "province",
  province.name,
  "",
  "active",
  "",
  "",
  "",
]);

/** @type {Promise<ReturnType<CreateRegionIndex>> | null} */
let regionPromise = null;
/** @type {ReturnType<CreateRegionIndex> | null} */
let regionIndex = null;
/** @type {((index: ReturnType<CreateRegionIndex>) => void) | null} */
let resolveRegionInitialization = null;
/** @type {Map<string, Promise<void>>} */
const regionBucketPromises = new Map();
/** @type {Map<string, Parameters<typeof createRegionIndex>[0]>} */
const regionBucketRows = new Map();
let regionRowsRevision = 0;
let regionIndexRevision = 0;

const VEHICLE_PLATE_SCOPE_EXCLUDED = new Set(["京", "津", "沪"]);
const VEHICLE_PLATE_PEER_EXCLUDED = new Set(["京", "津", "沪", "渝"]);

/**
 * 特殊号牌机关不能只按地级行政区名称反查；代码数组保持 GB/T 2260 数值升序。
 * @type {Map<string, { codes: string[], note?: string }>}
 */
const VEHICLE_PLATE_SCOPE_OVERRIDES = new Map([
  ["渝A", { codes: ["500103", "500104", "500106", "500107", "500108", "500109", "500113", "500157"] }],
  ["渝B", { codes: ["500103", "500104", "500106", "500107", "500108", "500109", "500113", "500157"] }],
  ["渝D", { codes: ["500103", "500104", "500106", "500107", "500108", "500109", "500113", "500157"] }],
  ["渝C", { codes: ["500111", "500115", "500116", "500117", "500118", "500120", "500151", "500152", "500153"] }],
  ["渝F", { codes: ["500101", "500154", "500155", "500229", "500233", "500235", "500236", "500237", "500238"] }],
  ["渝G", { codes: ["500102", "500119", "500156", "500230", "500231", "500240"] }],
  ["渝H", { codes: ["500114", "500241", "500242", "500243"] }],
  ["冀X", { codes: ["130629", "130632", "130638"] }],
  ["吉K", { codes: ["220621", "220623", "222426"], note: "长白山保护开发区跨行政区管理" }],
  ["皖Q", { codes: ["340124", "340181", "340281", "340522", "340523"], note: "历史使用范围" }],
  ["闽K", { codes: ["350128"], note: "另含省直机关号段" }],
  ["粤X", { codes: ["440606"], note: "历史号段" }],
  ["粤Y", { codes: ["440605"], note: "历史号段" }],
  ["粤Z", { codes: [], note: "港澳入出境车辆号段，不对应单一县级行政区划" }],
  ["桂C", { codes: ["450302", "450303", "450304", "450305", "450311", "450312"] }],
  ["桂H", { codes: ["450321", "450323", "450324", "450325", "450326", "450327", "450328", "450329", "450330", "450332", "450381"] }],
  ["琼C", { codes: ["460302", "460303", "469002", "469005", "469006", "469021", "469022", "469023", "469024"] }],
  ["琼D", { codes: ["469001", "469007", "469025", "469026", "469027", "469028", "469029", "469030"] }],
  ["琼E", { codes: [], note: "洋浦经济开发区现属儋州市，不对应县级行政区划" }],
  ["琼F", { codes: [], note: "儋州市不设县级行政区" }],
  ["藏H", { codes: [] }],
  ["藏J", { codes: [] }],
  ["陕V", { codes: ["610403"] }],
]);

const VEHICLE_PLATE_AUTHORITY_KEY_OVERRIDES = new Map([
  ["桂C", "桂林市"],
  ["桂H", "桂林市"],
]);

/** @type {Promise<{ alpha: Map<string, CountryResult>, numeric: Map<string, CountryResult> }> | null} */
let countryPromise = null;

/** @type {Promise<Array<{ value: string, label: string }>> | null} */
let countryOptionPromise = null;

/** @type {Promise<Map<string, CountryAlpha2Result>> | null} */
let countryAlpha2Promise = null;

/** @type {Promise<Array<{ value: string, label: string }>> | null} */
let countryAlpha2OptionPromise = null;

/** @type {Promise<Array<{ value: string, label: string }>> | null} */
let countryAlpha3OptionPromise = null;

/** @type {Promise<{ provinces: Map<string, string>, plateKinds: Map<string, string>, plateAuthorities: Map<string, string>, teacherTypes: Map<string, string>, industryDivisions: Map<string, string> }> | null} */
let codebookPromise = null;

/** @type {Promise<Map<string, string>> | null} */
let educationInstitutionRoutePromise = null;

/** @type {Map<string, Promise<{ identifiers: Map<string, EducationInstitutionResult>, nationalCodes: Map<string, EducationInstitutionResult> }>>} */
const educationInstitutionBucketPromises = new Map();

const EDUCATION_INSTITUTION_LOADERS = new Map([
  ["1", () => retryModuleImport("data/education-institutions/education-institutions-1.js", () => import("../data/education-institutions/education-institutions-1.js"))],
  ["2", () => retryModuleImport("data/education-institutions/education-institutions-2.js", () => import("../data/education-institutions/education-institutions-2.js"))],
  ["3", () => retryModuleImport("data/education-institutions/education-institutions-3.js", () => import("../data/education-institutions/education-institutions-3.js"))],
  ["4", () => retryModuleImport("data/education-institutions/education-institutions-4.js", () => import("../data/education-institutions/education-institutions-4.js"))],
  ["5", () => retryModuleImport("data/education-institutions/education-institutions-5.js", () => import("../data/education-institutions/education-institutions-5.js"))],
  ["6", () => retryModuleImport("data/education-institutions/education-institutions-6.js", () => import("../data/education-institutions/education-institutions-6.js"))],
  ["32", () => retryModuleImport("data/education-institutions/education-institutions-32.js", () => import("../data/education-institutions/education-institutions-32.js"))],
  ["37", () => retryModuleImport("data/education-institutions/education-institutions-37.js", () => import("../data/education-institutions/education-institutions-37.js"))],
  ["41", () => retryModuleImport("data/education-institutions/education-institutions-41.js", () => import("../data/education-institutions/education-institutions-41.js"))],
  ["43", () => retryModuleImport("data/education-institutions/education-institutions-43.js", () => import("../data/education-institutions/education-institutions-43.js"))],
  ["44", () => retryModuleImport("data/education-institutions/education-institutions-44.js", () => import("../data/education-institutions/education-institutions-44.js"))],
  ["51", () => retryModuleImport("data/education-institutions/education-institutions-51.js", () => import("../data/education-institutions/education-institutions-51.js"))],
]);

const EDUCATION_INSTITUTION_SPECIAL_PROVINCES = new Set(["32", "37", "41", "43", "44", "51"]);

/** @type {Promise<{ countries: Map<string, string>, types: Map<string, string>, versions: Map<string, string>, legacyFormats: Map<string, string> }> | null} */
let filmCodebookPromise = null;

/** @type {Map<string, Promise<Map<string, EducationSpecialtyResult>>>} */
const undergraduateMajorPromises = new Map();

/** @type {Map<string, Promise<Map<string, EducationSpecialtyResult>>>} */
const vocationalMajorPromises = new Map();

/** @type {Promise<Map<string, EducationSpecialtyResult>> | null} */
let graduateDisciplinePromise = null;

/** @type {Map<string, Promise<Map<string, CourtResult>>>} */
const courtBucketPromises = new Map();

const COURT_LOADERS = new Map([
  ["最高法", () => retryModuleImport("data/courts/court-codes-highest.js", () => import("../data/courts/court-codes-highest.js"))],
  ["京", () => retryModuleImport("data/courts/court-codes-11.js", () => import("../data/courts/court-codes-11.js"))],
  ["津", () => retryModuleImport("data/courts/court-codes-12.js", () => import("../data/courts/court-codes-12.js"))],
  ["冀", () => retryModuleImport("data/courts/court-codes-13.js", () => import("../data/courts/court-codes-13.js"))],
  ["晋", () => retryModuleImport("data/courts/court-codes-14.js", () => import("../data/courts/court-codes-14.js"))],
  ["内", () => retryModuleImport("data/courts/court-codes-15.js", () => import("../data/courts/court-codes-15.js"))],
  ["辽", () => retryModuleImport("data/courts/court-codes-21.js", () => import("../data/courts/court-codes-21.js"))],
  ["吉", () => retryModuleImport("data/courts/court-codes-22.js", () => import("../data/courts/court-codes-22.js"))],
  ["黑", () => retryModuleImport("data/courts/court-codes-23.js", () => import("../data/courts/court-codes-23.js"))],
  ["沪", () => retryModuleImport("data/courts/court-codes-31.js", () => import("../data/courts/court-codes-31.js"))],
  ["苏", () => retryModuleImport("data/courts/court-codes-32.js", () => import("../data/courts/court-codes-32.js"))],
  ["浙", () => retryModuleImport("data/courts/court-codes-33.js", () => import("../data/courts/court-codes-33.js"))],
  ["皖", () => retryModuleImport("data/courts/court-codes-34.js", () => import("../data/courts/court-codes-34.js"))],
  ["闽", () => retryModuleImport("data/courts/court-codes-35.js", () => import("../data/courts/court-codes-35.js"))],
  ["赣", () => retryModuleImport("data/courts/court-codes-36.js", () => import("../data/courts/court-codes-36.js"))],
  ["鲁", () => retryModuleImport("data/courts/court-codes-37.js", () => import("../data/courts/court-codes-37.js"))],
  ["豫", () => retryModuleImport("data/courts/court-codes-41.js", () => import("../data/courts/court-codes-41.js"))],
  ["鄂", () => retryModuleImport("data/courts/court-codes-42.js", () => import("../data/courts/court-codes-42.js"))],
  ["湘", () => retryModuleImport("data/courts/court-codes-43.js", () => import("../data/courts/court-codes-43.js"))],
  ["粤", () => retryModuleImport("data/courts/court-codes-44.js", () => import("../data/courts/court-codes-44.js"))],
  ["桂", () => retryModuleImport("data/courts/court-codes-45.js", () => import("../data/courts/court-codes-45.js"))],
  ["琼", () => retryModuleImport("data/courts/court-codes-46.js", () => import("../data/courts/court-codes-46.js"))],
  ["渝", () => retryModuleImport("data/courts/court-codes-50.js", () => import("../data/courts/court-codes-50.js"))],
  ["川", () => retryModuleImport("data/courts/court-codes-51.js", () => import("../data/courts/court-codes-51.js"))],
  ["黔", () => retryModuleImport("data/courts/court-codes-52.js", () => import("../data/courts/court-codes-52.js"))],
  ["云", () => retryModuleImport("data/courts/court-codes-53.js", () => import("../data/courts/court-codes-53.js"))],
  ["藏", () => retryModuleImport("data/courts/court-codes-54.js", () => import("../data/courts/court-codes-54.js"))],
  ["陕", () => retryModuleImport("data/courts/court-codes-61.js", () => import("../data/courts/court-codes-61.js"))],
  ["甘", () => retryModuleImport("data/courts/court-codes-62.js", () => import("../data/courts/court-codes-62.js"))],
  ["青", () => retryModuleImport("data/courts/court-codes-63.js", () => import("../data/courts/court-codes-63.js"))],
  ["宁", () => retryModuleImport("data/courts/court-codes-64.js", () => import("../data/courts/court-codes-64.js"))],
  ["新", () => retryModuleImport("data/courts/court-codes-65.js", () => import("../data/courts/court-codes-65.js"))],
  ["兵", () => retryModuleImport("data/courts/court-codes-corps.js", () => import("../data/courts/court-codes-corps.js"))],
  ["军", () => retryModuleImport("data/courts/court-codes-military.js", () => import("../data/courts/court-codes-military.js"))],
]);

const COURT_ROUTE_OPTIONS = [
  ["最高法", "中华人民共和国最高人民法院"],
  ["京", "北京市"], ["津", "天津市"], ["冀", "河北省"], ["晋", "山西省"], ["内", "内蒙古自治区"],
  ["辽", "辽宁省"], ["吉", "吉林省"], ["黑", "黑龙江省"], ["沪", "上海市"], ["苏", "江苏省"],
  ["浙", "浙江省"], ["皖", "安徽省"], ["闽", "福建省"], ["赣", "江西省"], ["鲁", "山东省"],
  ["豫", "河南省"], ["鄂", "湖北省"], ["湘", "湖南省"], ["粤", "广东省"], ["桂", "广西壮族自治区"],
  ["琼", "海南省"], ["渝", "重庆市"], ["川", "四川省"], ["黔", "贵州省"], ["云", "云南省"],
  ["藏", "西藏自治区"], ["陕", "陕西省"], ["甘", "甘肃省"], ["青", "青海省"], ["宁", "宁夏回族自治区"],
  ["新", "新疆维吾尔自治区"], ["兵", "新疆生产建设兵团"], ["军", "军事法院"],
];

const TELEPHONE_FIXED_LOADERS = new Map([
  ["beijing", () => retryModuleImport("data/telephone/fixed-areas/beijing.js", () => import("../data/telephone/fixed-areas/beijing.js"))],
  ["shenyang", () => retryModuleImport("data/telephone/fixed-areas/shenyang.js", () => import("../data/telephone/fixed-areas/shenyang.js"))],
  ["nanjing", () => retryModuleImport("data/telephone/fixed-areas/nanjing.js", () => import("../data/telephone/fixed-areas/nanjing.js"))],
  ["6", () => retryModuleImport("data/telephone/fixed-areas/6.js", () => import("../data/telephone/fixed-areas/6.js"))],
  ["wuhan", () => retryModuleImport("data/telephone/fixed-areas/wuhan.js", () => import("../data/telephone/fixed-areas/wuhan.js"))],
  ["chengdu", () => retryModuleImport("data/telephone/fixed-areas/chengdu.js", () => import("../data/telephone/fixed-areas/chengdu.js"))],
  ["xian", () => retryModuleImport("data/telephone/fixed-areas/xian.js", () => import("../data/telephone/fixed-areas/xian.js"))],
]);

const TELEPHONE_DIRECT_AREAS = new Map([
  ["021", { known: true, code: "021", display: "上海市", retired: false }],
  ["022", { known: true, code: "022", display: "天津市", retired: false }],
  ["023", { known: true, code: "023", display: "重庆市", retired: false }],
  ["020", { known: true, code: "020", display: "广州市", retired: false }],
]);

const TELEPHONE_DIRECT_AREA_BUCKETS = new Map([
  ["shanghai", "021"], ["tianjin", "022"], ["chongqing", "023"], ["guangzhou", "020"],
]);

/** @type {Map<string, Promise<Map<string, TelephoneAreaResult>>>} */
const telephoneFixedPromises = new Map();
/** @type {Promise<Map<string, MobileNetworkResult>> | null} */
let telephoneMobileNetworkPromise = null;
/** @type {Promise<typeof import("../data/telephone/mobile-hlr/routes.js")> | null} */
let telephoneMobileHlrRoutesPromise = null;
/** @type {Map<string, Promise<Record<string, number> | null>>} */
const telephoneMobileHlrPromises = new Map();
/** @type {Map<string, Promise<Record<string, Record<string, [number, string[], string, string]>> | null>>} */
const telephoneMobileHlrIndexPromises = new Map();
/** @type {Promise<{ regions: string[], carriers: Map<number, string> }> | null} */
let telephoneMobileDictionaryPromise = null;

function loadTelephoneMobileHlrRoutes() {
  telephoneMobileHlrRoutesPromise ??= watchDataPromise(retryModuleImport("data/telephone/mobile-hlr/routes.js", () => import("../data/telephone/mobile-hlr/routes.js")), failed => { if (telephoneMobileHlrRoutesPromise === failed) telephoneMobileHlrRoutesPromise = null; });
  return telephoneMobileHlrRoutesPromise;
}

export function beginRegionInitialization() {
  if (regionPromise) return regionPromise;
  regionPromise = new Promise((resolve) => {
    resolveRegionInitialization = resolve;
    const initialize = () => {
      if (!regionIndex) regionIndex = createRegionIndex(REGION_BASE_ROWS);
      resolveRegionInitialization?.(regionIndex);
      resolveRegionInitialization = null;
    };
    const requestIdle = /** @type {typeof globalThis & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }} */ (globalThis).requestIdleCallback;
    if (requestIdle) requestIdle(initialize, { timeout: 1200 });
    else globalThis.setTimeout(initialize, 1);
  });
  return regionPromise;
}

/** @param {string} hint */
function regionBucketsForHint(hint) {
  const buckets = new Set();
  const digitRuns = hint.normalize("NFKC").match(/\d+/g) ?? [];
  for (const digits of digitRuns) {
    if ([2, 4, 6].includes(digits.length) && REGION_PROVINCE_PREFIXES.has(digits.slice(0, 2))) {
      buckets.add(digits[0]);
    }
    for (let index = 0; index <= digits.length - 6; index += 1) {
      const prefix = digits.slice(index, index + 2);
      if (REGION_PROVINCE_PREFIXES.has(prefix)) buckets.add(prefix[0]);
    }
  }
  return [...buckets];
}

/** @param {string} bucket */
function loadRegionBucket(bucket) {
  let promise = regionBucketPromises.get(bucket);
  if (promise) return promise;
  const loader = REGION_BUCKET_LOADERS.get(bucket);
  if (!loader) return Promise.resolve();
  promise = loader().then(({ REGION_ROWS }) => {
    regionBucketRows.set(bucket, /** @type {Parameters<typeof createRegionIndex>[0]} */ (REGION_ROWS));
    regionRowsRevision += 1;
  });
  regionBucketPromises.set(bucket, watchDataPromise(promise, failed => { if (regionBucketPromises.get(bucket) === failed) regionBucketPromises.delete(bucket); }));
  return promise;
}

/**
 * 根据输入或默认行政区划代码加载所需大区分片；无提示时仅返回轻量省级索引。
 * @param {string} [hint]
 */
export async function getRegions(hint = "") {
  // 空闲初始化尚未执行时，真实用户操作拥有更高优先级并立即完成轻量省级索引。
  if (!regionPromise) {
    regionIndex = createRegionIndex(REGION_BASE_ROWS);
    regionPromise = Promise.resolve(regionIndex);
  } else if (!regionIndex) {
    regionIndex = createRegionIndex(REGION_BASE_ROWS);
    resolveRegionInitialization?.(regionIndex);
    resolveRegionInitialization = null;
  }
  await (regionPromise ?? beginRegionInitialization());
  await Promise.all(regionBucketsForHint(hint).map(loadRegionBucket));
  if (regionIndexRevision !== regionRowsRevision) {
    regionIndex = createRegionIndex([
      ...REGION_BASE_ROWS,
      ...[...regionBucketRows.values()].flat(),
    ]);
    regionIndexRevision = regionRowsRevision;
  }
  return /** @type {ReturnType<CreateRegionIndex>} */ (regionIndex);
}

/** @param {string} code */
export async function getCountry(code) {
  if (!countryPromise) {
    countryPromise = watchDataPromise(retryModuleImport("data/countries.js", () => import("../data/countries.js")).then(({ COUNTRY_ROWS }) => {
      /** @type {Map<string, CountryResult>} */
      const alpha = new Map();
      /** @type {Map<string, CountryResult>} */
      const numeric = new Map();
      for (const [rawAlpha3, numericCode, name] of COUNTRY_ROWS) {
        const alpha3 = normalizeCountryAlpha3(rawAlpha3);
        const country = { known: true, alpha3, numeric: numericCode, name };
        alpha.set(alpha3, country);
        numeric.set(numericCode, country);
      }
      const stateless = { known: true, alpha3: "—", numeric: "000", name: "无国籍" };
      numeric.set("000", stateless);
      return { alpha, numeric };
    }), failed => { if (countryPromise === failed) countryPromise = null; });
  }
  const countries = await countryPromise;
  const country = /^[A-Z]{3}$/.test(code) ? countries.alpha.get(code) : countries.numeric.get(code);
  return country ?? { known: false, alpha3: /^[A-Z]/.test(code) ? code : "—", numeric: /^\d/.test(code) ? code : "—", name: "未知国家或地区代码" };
}

/** @param {string} code */
function normalizeCountryAlpha3(code) {
  const normalized = code.toUpperCase();
  return new Map([["KG2", "KGZ"], ["QAI", "QAT"], ["IRG", "IRQ"]]).get(normalized) ?? normalized;
}

export function getCountryOptions() {
  if (!countryOptionPromise) {
    countryOptionPromise = watchDataPromise(retryModuleImport("data/countries.js", () => import("../data/countries.js")).then(({ COUNTRY_ROWS }) => [
      { value: "", label: "" },
      ...COUNTRY_ROWS
        .map(([rawAlpha3, numeric, name]) => ({ alpha3: normalizeCountryAlpha3(rawAlpha3), numeric, name }))
        .filter(({ alpha3 }) => !["CHN", "HKG", "MAC", "TWN"].includes(alpha3))
        .map(({ alpha3, numeric, name }) => ({ value: `${alpha3}|${numeric}`, label: `${alpha3} - ${name}` })),
      { value: "000|000", label: "000 - 无国籍" },
    ]), failed => { if (countryOptionPromise === failed) countryOptionPromise = null; });
  }
  return countryOptionPromise;
}

/** @param {string} code */
export async function getCountryAlpha2(code) {
  if (!countryAlpha2Promise) {
    countryAlpha2Promise = watchDataPromise(retryModuleImport("data/country-alpha2.js", () => import("../data/country-alpha2.js")).then(({ COUNTRY_ALPHA2_CODES }) => {
      const overrides = new Map([
        ["CN", "中国"], ["HK", "香港特别行政区"], ["MO", "澳门特别行政区"], ["TW", "台湾地区"],
      ]);
      const displayNames = typeof Intl.DisplayNames === "function"
        ? new Intl.DisplayNames(["zh-CN"], { type: "region" })
        : null;
      return new Map(COUNTRY_ALPHA2_CODES.map((alpha2) => [
        alpha2,
        { known: true, alpha2, name: overrides.get(alpha2) ?? displayNames?.of(alpha2) ?? alpha2 },
      ]));
    }), failed => { if (countryAlpha2Promise === failed) countryAlpha2Promise = null; });
  }
  const countries = await countryAlpha2Promise;
  return countries.get(code) ?? { known: false, alpha2: code, name: "未知国家或地区代码" };
}

/**
 * 境外国家或地区两字母代码选项。金融机构编码的境外地区字段以香港为默认示例，
 * 并使用站点统一的港澳台地区名称。
 */
export function getCountryAlpha2Options() {
  if (!countryAlpha2OptionPromise) {
    countryAlpha2OptionPromise = watchDataPromise(retryModuleImport("data/country-alpha2.js", () => import("../data/country-alpha2.js")).then(async ({ COUNTRY_ALPHA2_CODES }) => {
      const options = await Promise.all(COUNTRY_ALPHA2_CODES
        .filter((code) => code !== "CN")
        .map(async (code) => {
          const country = await getCountryAlpha2(code);
          return { value: code, label: `${code} - ${country.name}` };
        }));
      return options.sort((left, right) => left.value.localeCompare(right.value));
    }), failed => { if (countryAlpha2OptionPromise === failed) countryAlpha2OptionPromise = null; });
  }
  return countryAlpha2OptionPromise;
}

/**
 * 外国人社会保障号码所需的三字母国家或地区代码选项。
 * @param {{ includeChina?: boolean, includeHmt?: boolean }} [settings]
 */
export async function getCountryAlpha3Options(settings = {}) {
  if (!countryAlpha3OptionPromise) {
    countryAlpha3OptionPromise = watchDataPromise(retryModuleImport("data/countries.js", () => import("../data/countries.js")).then(({ COUNTRY_ROWS }) => COUNTRY_ROWS
      .map(([rawAlpha3, , rawName]) => {
        const value = normalizeCountryAlpha3(rawAlpha3);
        const name = value === "HKG" ? "香港特别行政区"
          : value === "MAC" ? "澳门特别行政区"
            : value === "TWN" ? "台湾地区"
              : rawName;
        return { value, label: `${value} - ${name}` };
      })
      .sort((left, right) => left.value.localeCompare(right.value))), failed => { if (countryAlpha3OptionPromise === failed) countryAlpha3OptionPromise = null; });
  }
  const options = await countryAlpha3OptionPromise;
  return options.filter(({ value }) => {
    if (!settings.includeChina && value === "CHN") return false;
    if (!settings.includeHmt && ["HKG", "MAC", "TWN"].includes(value)) return false;
    return true;
  });
}

export function getCodebooks() {
  if (!codebookPromise) {
    codebookPromise = watchDataPromise(retryModuleImport("data/codebooks.js", () => import("../data/codebooks.js")).then(({ PROVINCE_ABBREVIATIONS, VEHICLE_PLATE_KINDS, VEHICLE_PLATE_AUTHORITIES, TEACHER_QUALIFICATION_TYPES, INDUSTRY_DIVISIONS }) => ({
      provinces: new Map(PROVINCE_ABBREVIATIONS),
      plateKinds: new Map(VEHICLE_PLATE_KINDS),
      plateAuthorities: new Map(VEHICLE_PLATE_AUTHORITIES),
      teacherTypes: new Map(TEACHER_QUALIFICATION_TYPES),
      industryDivisions: new Map(INDUSTRY_DIVISIONS),
    })), failed => { if (codebookPromise === failed) codebookPromise = null; });
  }
  return codebookPromise;
}

export async function getIndustryOptions() {
  const { industryDivisions } = await getCodebooks();
  return [...industryDivisions].map(([value, name]) => ({ value, label: `${value} - ${name}` }));
}

/** @param {string} provinceAbbreviation */
export async function getPlateAuthorityOptions(provinceAbbreviation) {
  const { plateAuthorities } = await getCodebooks();
  return [...plateAuthorities]
    .filter(([code]) => code.startsWith(provinceAbbreviation))
    .map(([code, name]) => ({ value: code.slice(provinceAbbreviation.length), label: `${code.slice(provinceAbbreviation.length)} - ${name}` }));
}

/** @param {string} name */
function normalizedPlateAuthorityName(name) {
  return name.replace(/（(?:增补号段|原莱芜号段)）$/u, "");
}

/** @param {string} code @param {string} name */
function plateAuthorityKey(code, name) {
  return VEHICLE_PLATE_AUTHORITY_KEY_OVERRIDES.get(code) ?? normalizedPlateAuthorityName(name);
}

/**
 * 按号牌机关加载一个行政区划大区分片，并生成县级使用范围简介。
 * @param {string} authorityCode
 * @returns {Promise<VehiclePlateProfile | null>}
 */
export async function getVehiclePlateProfile(authorityCode) {
  const province = PROVINCE_CODES.find((item) => item.abbreviation === authorityCode[0]);
  if (!province || Number(province.numeric.slice(0, 2)) > 65) return null;
  const [{ VEHICLE_PLATE_AUTHORITIES }, regions] = await Promise.all([
    retryModuleImport("data/codebooks.js", () => import("../data/codebooks.js")),
    getRegions(province.numeric),
  ]);
  const plateAuthorities = new Map(VEHICLE_PLATE_AUTHORITIES);
  const authority = plateAuthorities.get(authorityCode);
  if (!authority) return null;

  /** @type {Array<{ code: string, name: string }>} */
  let countyAreas = [];
  let scopeNote = "";
  if (!VEHICLE_PLATE_SCOPE_EXCLUDED.has(authorityCode[0])) {
    const override = VEHICLE_PLATE_SCOPE_OVERRIDES.get(authorityCode);
    if (override) {
      countyAreas = override.codes.flatMap((code) => regions.listCountyAreas(code));
      scopeNote = override.note ?? "";
    } else {
      const area = regions.findActiveArea(normalizedPlateAuthorityName(authority), province.numeric);
      if (area) {
        countyAreas = regions.listCountyAreas(area.code);
        if (countyAreas.length === 0) scopeNote = `${area.name}不设县级行政区`;
      } else {
        scopeNote = `${authority}不对应单一县级行政区划；具体使用范围以登记机关为准`;
      }
    }
  }
  countyAreas = [...new Map(countyAreas.map((item) => [item.code, item])).values()]
    .sort((left, right) => left.code.localeCompare(right.code));

  const authorityKey = plateAuthorityKey(authorityCode, authority);
  const otherAuthorities = VEHICLE_PLATE_PEER_EXCLUDED.has(authorityCode[0])
    ? []
    : VEHICLE_PLATE_AUTHORITIES
      .filter(([code, name]) => code !== authorityCode && plateAuthorityKey(code, name) === authorityKey)
      .map(([code, name]) => ({ code, name }));
  return { countyAreas, scopeNote, otherAuthorities };
}

/** @param {string} code */
export async function getEducationInstitution(code) {
  let bucket = "";
  if (code.length === 10) {
    const provinceCode = code.slice(2, 4);
    bucket = EDUCATION_INSTITUTION_SPECIAL_PROVINCES.has(provinceCode) ? provinceCode : provinceCode[0];
  } else if (code.length === 5) {
    if (!educationInstitutionRoutePromise) {
      educationInstitutionRoutePromise = watchDataPromise(retryModuleImport("data/education-institutions/index.js", () => import("../data/education-institutions/index.js"))
        .then(({ EDUCATION_INSTITUTION_ROUTE_ROWS }) => new Map(
          /** @type {[string, string][]} */ (EDUCATION_INSTITUTION_ROUTE_ROWS),
        )), failed => { if (educationInstitutionRoutePromise === failed) educationInstitutionRoutePromise = null; });
    }
    bucket = (await educationInstitutionRoutePromise).get(code) ?? "";
  }
  const institutions = await loadEducationInstitutionBucket(bucket);
  const institution = code.length === 10 ? institutions.identifiers.get(code) : institutions.nationalCodes.get(code);
  return institution ?? unknownEducationInstitution(code);
}

/** @param {string} bucket */
async function loadEducationInstitutionBucket(bucket) {
  const loader = EDUCATION_INSTITUTION_LOADERS.get(bucket);
  if (!loader) return { identifiers: new Map(), nationalCodes: new Map() };
  let bucketPromise = educationInstitutionBucketPromises.get(bucket);
  if (!bucketPromise) {
    bucketPromise = loader().then(({ EDUCATION_INSTITUTION_ROWS }) => {
      /** @type {Map<string, EducationInstitutionResult>} */
      const identifiers = new Map();
      /** @type {Map<string, EducationInstitutionResult>} */
      const nationalCodes = new Map();
      for (const [identifier, name, region, level, category, authority, nature, locationCode] of EDUCATION_INSTITUTION_ROWS) {
        const institution = {
          known: true,
          identifier,
          nationalCode: identifier.slice(-5),
          name,
          region,
          level,
          category,
          authority,
          nature,
          locationCode,
        };
        identifiers.set(identifier, institution);
        nationalCodes.set(institution.nationalCode, institution);
      }
      return { identifiers, nationalCodes };
    });
    educationInstitutionBucketPromises.set(bucket, watchDataPromise(bucketPromise, failed => { if (educationInstitutionBucketPromises.get(bucket) === failed) educationInstitutionBucketPromises.delete(bucket); }));
  }
  return bucketPromise;
}

/** @param {string} provincePrefix */
export async function getEducationInstitutionOptions(provincePrefix) {
  const bucket = EDUCATION_INSTITUTION_SPECIAL_PROVINCES.has(provincePrefix) ? provincePrefix : provincePrefix[0];
  const institutions = await loadEducationInstitutionBucket(bucket);
  return [...institutions.identifiers.values()]
    .filter((institution) => institution.identifier.slice(2, 4) === provincePrefix)
    .sort((left, right) => left.nationalCode.localeCompare(right.nationalCode));
}

/** @param {string} code @returns {EducationInstitutionResult} */
function unknownEducationInstitution(code) {
  return {
    known: false,
    identifier: code.length === 10 ? code : "—",
    nationalCode: code.length === 5 ? code : code.slice(-5),
    name: "未收录于本地高等学校名录",
    region: "—",
    level: "—",
    category: "—",
    authority: "—",
    nature: "—",
    locationCode: "999999",
  };
}

export function getFilmCodebooks() {
  if (!filmCodebookPromise) {
    filmCodebookPromise = watchDataPromise(retryModuleImport("data/film-codebooks.js", () => import("../data/film-codebooks.js")).then(({ FILM_COUNTRY_ROWS, FILM_TYPE_ROWS, FILM_VERSION_ROWS, LEGACY_FILM_FORMAT_ROWS }) => ({
      countries: new Map(/** @type {[string, string][]} */ (FILM_COUNTRY_ROWS)),
      types: new Map(/** @type {[string, string][]} */ (FILM_TYPE_ROWS)),
      versions: new Map(/** @type {[string, string][]} */ (FILM_VERSION_ROWS)),
      legacyFormats: new Map(/** @type {[string, string][]} */ (LEGACY_FILM_FORMAT_ROWS)),
    })), failed => { if (filmCodebookPromise === failed) filmCodebookPromise = null; });
  }
  return filmCodebookPromise;
}

export async function getFilmCountryOptions() {
  const { countries } = await getFilmCodebooks();
  return [...countries].map(([value, rawName]) => {
    const name = value === "002" ? "香港特别行政区"
      : value === "003" ? "台湾地区"
        : value === "004" ? "澳门特别行政区"
          : rawName;
    return { value, label: `${value} - ${name}` };
  });
}

export async function getFilmVersionOptions() {
  const { versions } = await getFilmCodebooks();
  return [...versions].map(([value, name]) => ({ value, label: `${value} - ${name}` }));
}

/** @param {string} code */
export async function getUndergraduateMajor(code) {
  const bucket = code.startsWith("08") ? "engineering" : "other";
  let promise = undergraduateMajorPromises.get(bucket);
  if (!promise) {
    const rowsPromise = bucket === "engineering"
      ? retryModuleImport("data/undergraduate-majors-engineering.js", () => import("../data/undergraduate-majors-engineering.js")).then(({ UNDERGRADUATE_ENGINEERING_MAJOR_ROWS }) => UNDERGRADUATE_ENGINEERING_MAJOR_ROWS)
      : retryModuleImport("data/undergraduate-majors.js", () => import("../data/undergraduate-majors.js")).then(({ UNDERGRADUATE_MAJOR_ROWS }) => UNDERGRADUATE_MAJOR_ROWS);
    promise = rowsPromise.then((rows) => new Map(
      rows.map(([majorCode, name, disciplineName, className]) => [majorCode, {
        code: majorCode,
        name,
        disciplineCode: majorCode.slice(0, 2),
        disciplineName,
        classCode: className ? majorCode.slice(0, 4) : undefined,
        className: className || undefined,
        marker: majorCode.slice(majorCode.match(/^\d+/)?.[0].length ?? majorCode.length),
      }]),
    ));
    undergraduateMajorPromises.set(bucket, watchDataPromise(promise, failed => { if (undergraduateMajorPromises.get(bucket) === failed) undergraduateMajorPromises.delete(bucket); }));
  }
  return (await promise).get(code) ?? null;
}

/** @param {string} disciplineCode */
export async function getUndergraduateMajorOptions(disciplineCode) {
  await getUndergraduateMajor(`${disciplineCode}0000`);
  const bucket = disciplineCode === "08" ? "engineering" : "other";
  return [...(await undergraduateMajorPromises.get(bucket))?.values() ?? []]
    .filter((major) => major.disciplineCode === disciplineCode)
    .sort((left, right) => left.code.localeCompare(right.code));
}

/** @param {string} code */
export async function getVocationalMajor(code) {
  const bucket = isVocationalEngineeringCode(code) ? "engineering" : "other";
  let promise = vocationalMajorPromises.get(bucket);
  if (!promise) {
    const rowsPromise = bucket === "engineering"
      ? retryModuleImport("data/vocational-majors-engineering.js", () => import("../data/vocational-majors-engineering.js")).then(({ VOCATIONAL_ENGINEERING_MAJOR_ROWS }) => VOCATIONAL_ENGINEERING_MAJOR_ROWS)
      : retryModuleImport("data/vocational-majors.js", () => import("../data/vocational-majors.js")).then(({ VOCATIONAL_MAJOR_ROWS }) => VOCATIONAL_MAJOR_ROWS);
    promise = rowsPromise.then((rows) => new Map(
      rows.map(([majorCode, name, level, categoryName, className]) => [majorCode, {
        code: majorCode,
        name,
        level,
        categoryCode: majorCode.slice(0, 2),
        categoryName,
        classCode: majorCode.slice(0, 4),
        className,
        marker: majorCode.endsWith("K") ? "K" : "",
      }]),
    ));
    vocationalMajorPromises.set(bucket, watchDataPromise(promise, failed => { if (vocationalMajorPromises.get(bucket) === failed) vocationalMajorPromises.delete(bucket); }));
  }
  return (await promise).get(code) ?? null;
}

/** @param {string} categoryCode @param {string} level */
export async function getVocationalMajorOptions(categoryCode, level) {
  await getVocationalMajor(`${categoryCode}0000`);
  const bucket = isVocationalEngineeringCode(categoryCode) ? "engineering" : "other";
  return [...(await vocationalMajorPromises.get(bucket))?.values() ?? []]
    .filter((major) => major.categoryCode === categoryCode && major.level === level)
    .sort((left, right) => left.code.localeCompare(right.code));
}

/** @param {string} code */
function isVocationalEngineeringCode(code) {
  const category = Number(code.slice(0, 2));
  return (category >= 22 && category <= 31)
    || (category >= 42 && category <= 51)
    || (category >= 62 && category <= 71);
}

/** @param {string} code */
export async function getGraduateDiscipline(code) {
  if (!graduateDisciplinePromise) {
    graduateDisciplinePromise = watchDataPromise(retryModuleImport("data/graduate-disciplines.js", () => import("../data/graduate-disciplines.js")).then(({ GRADUATE_DISCIPLINE_ROWS }) => new Map(
      /** @type {[string, string, string, string, boolean][]} */ (GRADUATE_DISCIPLINE_ROWS)
        .map(([disciplineCode, name, disciplineName, kind, mastersOnly]) => [disciplineCode, {
        code: disciplineCode,
        name,
        disciplineCode: disciplineCode.slice(0, 2),
        disciplineName,
        kind,
        mastersOnly,
      }]),
    )), failed => { if (graduateDisciplinePromise === failed) graduateDisciplinePromise = null; });
  }
  return (await graduateDisciplinePromise).get(code) ?? null;
}

/** @param {string} disciplineCode */
export async function getGraduateDisciplineOptions(disciplineCode) {
  await getGraduateDiscipline(disciplineCode);
  return [...(await graduateDisciplinePromise)?.values() ?? []]
    .filter((discipline) => discipline.disciplineCode === disciplineCode)
    .sort((left, right) => left.code.localeCompare(right.code));
}

/** @param {string} code */
export async function getCourt(code) {
  const route = code === "最高法" ? code : code[0];
  const loader = COURT_LOADERS.get(route);
  if (!loader) return null;
  let promise = courtBucketPromises.get(route);
  if (!promise) {
    promise = loader().then(({ COURT_ROWS }) => new Map(
      COURT_ROWS.map(([courtCode, name]) => [courtCode, { code: courtCode, name }]),
    ));
    courtBucketPromises.set(route, watchDataPromise(promise, failed => { if (courtBucketPromises.get(route) === failed) courtBucketPromises.delete(route); }));
  }
  return (await promise).get(code) ?? null;
}

export function getCourtRouteOptions() {
  return COURT_ROUTE_OPTIONS.map(([value, label]) => ({ value, label }));
}

/** @param {string} route */
export async function getCourtOptions(route) {
  const loader = COURT_LOADERS.get(route);
  if (!loader) return [];
  let promise = courtBucketPromises.get(route);
  if (!promise) {
    promise = loader().then(({ COURT_ROWS }) => new Map(
      COURT_ROWS.map(([courtCode, name]) => [courtCode, { code: courtCode, name }]),
    ));
    courtBucketPromises.set(route, watchDataPromise(promise, failed => { if (courtBucketPromises.get(route) === failed) courtBucketPromises.delete(route); }));
  }
  return [...(await promise).values()];
}

/** @param {string} code */
export async function getTelephoneArea(code) {
  const direct = TELEPHONE_DIRECT_AREAS.get(code);
  if (direct) return direct;
  const bucket = telephoneFixedBucket(code);
  const areas = await loadTelephoneFixedBucket(bucket);
  return areas.get(code) ?? { known: false, code, display: "未收录的国内长途区号", retired: false };
}

/** @param {string} bucket */
export async function getTelephoneAreaOptions(bucket) {
  const directCode = TELEPHONE_DIRECT_AREA_BUCKETS.get(bucket);
  if (directCode) {
    const area = TELEPHONE_DIRECT_AREAS.get(directCode);
    return area ? [{ value: area.code, label: area.code + " - " + area.display }] : [];
  }
  const areas = await loadTelephoneFixedBucket(bucket);
  return [...areas.values()].map((area) => ({
    value: area.code,
    label: `${area.code} - ${area.display}${area.retired ? "（区号撤销）" : ""}`,
  }));
}

/** 仅为生成器提供省级筛选元数据，不初始化地县级区划或其他中心局。 @param {string} bucket */
export async function getFixedTelephoneOptions(bucket) {
  const options = await getTelephoneAreaOptions(bucket);
  return options.map((option) => {
    const province = option.value === "020"
      ? PROVINCE_CODES.find((item) => item.numeric === "440000")
      : PROVINCE_CODES.find((item) => option.label.startsWith(option.value + " - " + item.name));
    if (!province) throw new Error("长途区号缺少省级归属：" + option.value);
    return { ...option, province: province.numeric.slice(0, 2), provinceName: province.name };
  });
}

/** @param {string} code */
function telephoneFixedBucket(code) {
  const centers = new Map([
    ["010", "beijing"],
    ["024", "shenyang"], ["025", "nanjing"], ["027", "wuhan"], ["028", "chengdu"],
    ["029", "xian"],
  ]);
  if (centers.has(code)) return centers.get(code) ?? "";
  return new Map([
    ["3", "beijing"], ["4", "shenyang"], ["5", "nanjing"], ["6", "6"],
    ["7", "wuhan"], ["8", "chengdu"], ["9", "xian"],
  ]).get(code[1]) ?? "";
}

/** @param {string} bucket @returns {Promise<Map<string, TelephoneAreaResult>>} */
async function loadTelephoneFixedBucket(bucket) {
  const loader = TELEPHONE_FIXED_LOADERS.get(bucket);
  if (!loader) return new Map();
  const existing = telephoneFixedPromises.get(bucket);
  if (existing) return existing;
  const created = loader().then(({ TELEPHONE_FIXED_AREA_ROWS }) => new Map(
    /** @type {Array<[string, string, boolean]>} */ (TELEPHONE_FIXED_AREA_ROWS)
      .map(([code, display, retired]) => [code, { known: true, code, display, retired: Boolean(retired) }]),
  )).catch((error) => {
    telephoneFixedPromises.delete(bucket);
    throw error;
  });
  telephoneFixedPromises.set(bucket, watchDataPromise(created, failed => { if (telephoneFixedPromises.get(bucket) === failed) telephoneFixedPromises.delete(bucket); }));
  return created;
}

/** @param {string} code */
export async function getMobileNetwork(code) {
  const networks = await loadTelephoneMobileNetworks();
  return networks.get(code) ?? { known: false, code, carrier: "未收录的公众移动通信网网号", group: "" };
}

/** @param {string} group */
export async function getMobileNetworkOptions(group) {
  const networks = await loadTelephoneMobileNetworks();
  return [...networks.values()]
    .filter((network) => network.group === group && !isSpecialMobileNetwork(network.code))
    .map((network) => ({ value: network.code, label: `${network.code} - ${network.carrier}` }));
}

/** @param {string} prefix */
export async function getMobileHlr(prefix) {
  if (!/^\d{7}$/.test(prefix)) return unknownMobileHlr(prefix, "未输入或未收录");
  const networkCode = prefix.slice(0, 3);
  const network = await getMobileNetwork(networkCode);
  if (!network.known) return unknownMobileHlr(prefix);
  const hlr = prefix.slice(3);
  const rows = await loadTelephoneMobileHlrShard(networkCode, hlr[0]);
  const packed = rows?.[hlr.slice(1)];
  if (!Number.isInteger(packed)) return unknownMobileHlr(prefix);
  const cityId = Math.floor(Number(packed) / 256);
  const carrierId = Number(packed) % 256;
  const dictionary = await loadTelephoneMobileDictionary();
  return {
    known: true,
    prefix,
    region: dictionary.regions[cityId] ?? "本地归属地字典未收录",
    carrier: describeTelephoneCarrier(carrierId, prefix, dictionary.carriers),
  };
}

/** @param {string} prefix @param {string} [region] */
function unknownMobileHlr(prefix, region = "未收录的 HLR 识别号") {
  return { known: false, prefix, region, carrier: "未收录" };
}

/** @param {string} networkCode */
export async function getMobileHlrProvinceOptions(networkCode) {
  const index = await loadTelephoneMobileHlrIndex(networkCode);
  return sortedMobileHlrProvinces(index)
    .map(([province]) => ({ value: province, label: province }));
}

/** @param {string} networkCode @param {string} province */
export async function getMobileHlrCityOptions(networkCode, province) {
  const index = await loadTelephoneMobileHlrIndex(networkCode);
  return sortedMobileHlrCities(index?.[province])
    .map(([city]) => ({ value: city, label: city }));
}

/** @param {Record<string, Record<string, [number, string[], string, string]>> | null | undefined} index */
function sortedMobileHlrProvinces(index) {
  return Object.entries(index ?? {}).sort((left, right) => (
    Number(Object.values(left[1])[0]?.[2] ?? "999999") - Number(Object.values(right[1])[0]?.[2] ?? "999999")
  ));
}

/** @param {Record<string, [number, string[], string, string]> | null | undefined} cities */
function sortedMobileHlrCities(cities) {
  return Object.entries(cities ?? {}).sort((left, right) => Number(left[1][3]) - Number(right[1][3]));
}

/** @param {string} networkCode @param {string} [province] @param {string} [city] */
export async function getMobileHlrOptions(networkCode, province = "", city = "") {
  const index = await loadTelephoneMobileHlrIndex(networkCode);
  if (!index) return [];
  const selectedProvince = index[province] ? province : sortedMobileHlrProvinces(index)[0]?.[0] ?? "";
  const cities = index[selectedProvince] ?? {};
  const selectedCity = cities[city] ? city : sortedMobileHlrCities(cities)[0]?.[0] ?? "";
  const details = cities[selectedCity];
  if (!details) return [];
  const [cityId, digits] = details;
  const shards = await Promise.all(digits.map((digit) => loadTelephoneMobileHlrShard(networkCode, digit)));
  const region = selectedProvince === selectedCity ? selectedProvince : `${selectedProvince} / ${selectedCity}`;
  const options = [];
  for (let position = 0; position < digits.length; position += 1) {
    const digit = digits[position];
    for (const [suffix, packed] of Object.entries(shards[position] ?? {})) {
      if (Math.floor(packed / 256) !== cityId) continue;
      const value = `${digit}${suffix}`;
      if (!isOrdinaryMobileHlr(networkCode, value)) continue;
      options.push({ value, label: `${value} - ${region}` });
    }
  }
  return options.sort((left, right) => left.value.localeCompare(right.value));
}

function loadTelephoneMobileNetworks() {
  if (!telephoneMobileNetworkPromise) {
    telephoneMobileNetworkPromise = watchDataPromise(retryModuleImport("data/telephone/mobile/networks.js", () => import("../data/telephone/mobile/networks.js"))
      .then(({ TELEPHONE_MOBILE_NETWORK_ROWS }) => new Map(
        TELEPHONE_MOBILE_NETWORK_ROWS.map(([code, carrier, group]) => [code, { known: true, code, carrier, group }]),
      )), failed => { if (telephoneMobileNetworkPromise === failed) telephoneMobileNetworkPromise = null; });
  }
  return telephoneMobileNetworkPromise;
}

/** @param {string} networkCode @param {string} digit */
async function loadTelephoneMobileHlrShard(networkCode, digit) {
  const route = `${networkCode}${digit}`;
  const { TELEPHONE_MOBILE_HLR_LOADERS } = await loadTelephoneMobileHlrRoutes();
  const loader = TELEPHONE_MOBILE_HLR_LOADERS.get(route);
  if (!loader) return null;
  const existing = telephoneMobileHlrPromises.get(route);
  if (existing) return existing;
  const created = loader().then(({ TELEPHONE_MOBILE_HLR_MAP }) => /** @type {Record<string, number>} */ (TELEPHONE_MOBILE_HLR_MAP));
  telephoneMobileHlrPromises.set(route, watchDataPromise(created, failed => { if (telephoneMobileHlrPromises.get(route) === failed) telephoneMobileHlrPromises.delete(route); }));
  return created;
}

/** @param {string} networkCode */
async function loadTelephoneMobileHlrIndex(networkCode) {
  const { TELEPHONE_MOBILE_HLR_INDEX_LOADERS } = await loadTelephoneMobileHlrRoutes();
  const loader = TELEPHONE_MOBILE_HLR_INDEX_LOADERS.get(networkCode);
  if (!loader) return null;
  const existing = telephoneMobileHlrIndexPromises.get(networkCode);
  if (existing) return existing;
  const created = loader().then(({ TELEPHONE_MOBILE_HLR_REGION_INDEX }) => (
    /** @type {Record<string, Record<string, [number, string[], string, string]>>} */ (/** @type {unknown} */ (TELEPHONE_MOBILE_HLR_REGION_INDEX))
  ));
  telephoneMobileHlrIndexPromises.set(networkCode, watchDataPromise(created, failed => { if (telephoneMobileHlrIndexPromises.get(networkCode) === failed) telephoneMobileHlrIndexPromises.delete(networkCode); }));
  return created;
}

function loadTelephoneMobileDictionary() {
  if (!telephoneMobileDictionaryPromise) {
    telephoneMobileDictionaryPromise = watchDataPromise(retryModuleImport("data/telephone/mobile/regions.js", () => import("../data/telephone/mobile/regions.js"))
      .then(({ TELEPHONE_MOBILE_REGIONS, TELEPHONE_CARRIER_NAMES }) => ({
        regions: TELEPHONE_MOBILE_REGIONS,
        carriers: new Map(/** @type {[number, string][]} */ (TELEPHONE_CARRIER_NAMES)),
      })), failed => { if (telephoneMobileDictionaryPromise === failed) telephoneMobileDictionaryPromise = null; });
  }
  return telephoneMobileDictionaryPromise;
}

/** @param {number} carrierId @param {string} prefix @param {Map<number, string>} carrierNames */
function describeTelephoneCarrier(carrierId, prefix, carrierNames) {
  const primaryNames = new Map([[1, "中国移动"], [2, "中国联通"], [3, "中国电信"], [4, "中国广电"]]);
  const resalePrefix = ["162", "165", "167", "170", "171"].includes(prefix.slice(0, 3));
  if (primaryNames.has(carrierId)) {
    const primary = primaryNames.get(carrierId) ?? "";
    return resalePrefix ? `移动通信转售（基础网络：${primary}）` : primary;
  }
  const virtualName = carrierNames.get(carrierId) ?? "虚拟运营商";
  const baseId = new Map([
    ["165", 1], ["1703", 1], ["1705", 1], ["1706", 1],
    ["167", 2], ["1704", 2], ["1707", 2], ["1708", 2], ["1709", 2],
    ["1710", 2], ["1711", 2], ["1712", 2], ["1713", 2], ["1714", 2],
    ["1715", 2], ["1716", 2], ["1717", 2], ["1718", 2], ["1719", 2],
    ["162", 3], ["1700", 3], ["1701", 3], ["1702", 3],
  ]).get(prefix.slice(0, 4)) ?? new Map([["162", 3], ["165", 1], ["167", 2]]).get(prefix.slice(0, 3));
  const base = baseId ? primaryNames.get(baseId) : "基础运营商未确定";
  return `移动通信转售（${virtualName}；基础网络：${base}）`;
}

/** 仅移除失败的初始化结果，已成功的数据与仍在加载的其他分片不受影响。
 * @template T @param {Promise<T>} promise @param {(failed: Promise<T>) => void} forget
 */
function watchDataPromise(promise, forget) {
  void promise.catch(() => forget(promise));
  return promise;
}
