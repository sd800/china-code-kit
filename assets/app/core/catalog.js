/**
 * 业务分类是号码定义、内部文档和普通识别顺序的主数据。
 * NUMBER_CATEGORIES 只提供首页展示视图；业务路由永久编号不因展示分组而变化。
 *
 * @typedef CatalogItem
 * @property {string} id
 * @property {string} name
 * @property {string} route
 * @property {boolean} [custom]
 * @property {boolean} [combinedReader]
 *
 * @typedef CatalogCategory
 * @property {string} id
 * @property {string} name
 * @property {CatalogItem[]} items
 */

/** @type {(CatalogCategory & { prefix: string })[]} */
export const BUSINESS_CATEGORIES = [
  {
    id: "identity",
    prefix: "a",
    name: "身份证件",
    items: [
      { id: "resident-id", name: "居民身份证", route: "a1", custom: true },
      { id: "hk-macau-residence", name: "港澳居民居住证", route: "a2", custom: true },
      { id: "taiwan-residence", name: "台湾居民居住证", route: "a3", custom: true },
      { id: "permanent-resident", name: "外国人永久居留身份证", route: "a5", custom: true },
      { id: "driver-file", name: "机动车驾驶证档案编号", route: "a6" },
      { id: "chinese-telegraph-code", name: "中文电码", route: "a7", custom: true, combinedReader: true },
    ],
  },
  {
    id: "education",
    prefix: "b",
    name: "教育",
    items: [
      { id: "degree-certificate", name: "学位证书编号", route: "b1" },
      { id: "higher-education-certificate", name: "高等教育学历证书编号", route: "b2" },
      { id: "undergraduate-major-code", name: "普通高等学校本科专业代码", route: "b3" },
      { id: "vocational-education-major-code", name: "职业教育专业代码", route: "b5" },
      { id: "graduate-discipline-major-code", name: "研究生教育学科专业代码", route: "b6" },
      { id: "student-registration-number", name: "中小学生学籍号", route: "b7" },
      { id: "teacher-qualification", name: "教师资格证书号码", route: "b8" },
      { id: "school-institution-identifier", name: "学校（机构）标识码", route: "b9" },
      { id: "school-personnel-base-identifier", name: "学校（机构）人员基础信息代码", route: "b10" },
      { id: "putonghua-certificate", name: "普通话水平测试等级证书编号", route: "b11" },
    ],
  },
  {
    id: "news-publishing",
    prefix: "c",
    name: "新闻出版",
    items: [
      { id: "china-standard-book-number", name: "中国标准书号", route: "c1" },
      { id: "isbn", name: "国际标准书号", route: "c2" },
      { id: "cn-serial-publication", name: "国内统一连续出版物号", route: "c3" },
      { id: "issn", name: "国际标准连续出版物号", route: "c5" },
    ],
  },
  {
    id: "broadcast-film-tv",
    prefix: "d",
    name: "广播电影电视",
    items: [
      { id: "film-script-filing", name: "电影剧本（梗概）备案立项号", route: "d1" },
      { id: "co-produced-film-filing", name: "中外合作摄制电影片备案立项号", route: "d2" },
      { id: "film-public-screening-license", name: "电影公映许可证公映号", route: "d3" },
      { id: "film-distribution-license", name: "电影发行经营许可证证号", route: "d5" },
      { id: "film-sequence-identifier", name: "影片排次号", route: "d6" },
      { id: "co-production-film-license", name: "中外合作摄制电影片许可证号", route: "d7" },
    ],
  },
  {
    id: "market",
    prefix: "e",
    name: "市场",
    items: [
      { id: "unified-social-credit-identifier", name: "统一社会信用代码", route: "e1" },
      { id: "organization-identifier", name: "组织机构代码", route: "e2" },
      { id: "fixed-asset-project", name: "固定资产投资项目代码", route: "e3" },
      { id: "food-production-license", name: "食品生产许可证编号", route: "e5" },
      { id: "food-operation-license", name: "食品经营许可证编号", route: "e6" },
      { id: "prepackaged-food-filing", name: "仅销售预包装食品备案编号", route: "e7" },
      { id: "industrial-product-license", name: "工业产品生产许可证编号", route: "e8" },
      { id: "special-equipment-identifier", name: "特种设备代码", route: "e9" },
    ],
  },
  {
    id: "commerce",
    prefix: "f",
    name: "商务",
    items: [
      { id: "patent-document", name: "专利文献号", route: "f1" },
      { id: "import-license", name: "进口许可证号", route: "f2" },
      { id: "export-license", name: "出口许可证号", route: "f3" },
      { id: "foreign-labor-license", name: "对外劳务合作经营资格证书编号", route: "f5" },
      { id: "overseas-investment-certificate", name: "企业境外投资证书编号", route: "f6" },
      { id: "overseas-institution-certificate", name: "企业境外机构证书编号", route: "f7" },
      { id: "customs-declaration", name: "进出口货物报关单海关编号", route: "f8" },
      { id: "customs-preentry", name: "进出口货物报关单预录入编号", route: "f9" },
      { id: "trademark-registration", name: "商标注册号", route: "f10" },
    ],
  },
  {
    id: "labor",
    prefix: "g",
    name: "人力资源和社会保障",
    items: [
      { id: "foreigner-social-security", name: "外国人社会保障号码", route: "g1" },
      { id: "vocational-skill-certificate", name: "职业技能等级证书编码", route: "g2" },
    ],
  },
  {
    id: "culture-tourism",
    prefix: "h",
    name: "文化和旅游",
    items: [
      { id: "travel-agency-license", name: "旅行社业务经营许可证编号", route: "h1" },
      { id: "travel-agency-branch", name: "旅行社分社备案登记证明编号", route: "h2" },
      { id: "travel-agency-outlet", name: "旅行社服务网点备案登记证明编号", route: "h3" },
    ],
  },
  {
    id: "industry-information",
    prefix: "j",
    name: "工业和信息化",
    items: [
      { id: "telephone-number", name: "电话号码", route: "j1" },
      { id: "radio-model-approval", name: "无线电发射设备型号核准代码", route: "j2" },
      { id: "network-access-mark", name: "进网许可标志数字编码", route: "j3" },
    ],
  },
  {
    id: "transport",
    prefix: "k",
    name: "交通",
    items: [
      { id: "vehicle-plate", name: "机动车号牌号码", route: "k1" },
      { id: "vin", name: "汽车识别代号（VIN）", route: "k2" },
      { id: "ship-identification", name: "船舶识别号", route: "k3" },
      { id: "road-transport-certificate", name: "道路运输证号", route: "k5" },
    ],
  },
  {
    id: "finance",
    prefix: "m",
    name: "财政与金融",
    items: [
      { id: "financial-institution-identifier", name: "金融机构编码", route: "m1" },
      { id: "bookkeeping-license", name: "代理记账许可证书编号", route: "m2" },
      { id: "fiscal-electronic-bill", name: "财政电子票据编码", route: "m3" },
      { id: "counterfeit-currency-seizure-receipt", name: "假币收缴凭证编号", route: "m5" },
      { id: "fake-rmb-confiscation-receipt", name: "假人民币没收收据编号", route: "m6" },
      { id: "currency-authentication-application", name: "货币真伪鉴定申请书编号", route: "m7" },
      { id: "currency-authentication-certificate", name: "货币真伪鉴定书编号", route: "m8" },
      { id: "digital-invoice-number", name: "数字化电子发票号码", route: "m9" },
      { id: "invoice-code", name: "发票代码", route: "m10" },
    ],
  },
  {
    id: "judicial",
    prefix: "q",
    name: "司法",
    items: [
      { id: "court-case-number", name: "人民法院案件案号", route: "q1" },
      { id: "notarial-certificate", name: "公证书编号", route: "q2" },
      { id: "legal-professional-qualification", name: "法律职业资格证书编号", route: "q3" },
    ],
  },
  {
    id: "land",
    prefix: "r",
    name: "国土",
    items: [
      { id: "administrative-division-code", name: "行政区划代码", route: "r1" },
      { id: "real-estate-unit", name: "不动产单元代码", route: "r2" },
      { id: "natural-resource-unit", name: "自然资源登记单元代码", route: "r3" },
      { id: "exploration-license", name: "勘查许可证证号", route: "r5" },
      { id: "mining-license", name: "采矿许可证证号", route: "r6" },
      { id: "pollutant-unit", name: "排污单位代码", route: "r7" },
      { id: "stationary-source", name: "固定污染源代码", route: "r8" },
      { id: "production-facility", name: "生产设施代码", route: "r9" },
      { id: "pollution-treatment-facility", name: "污染治理设施代码", route: "r10" },
      { id: "discharge-outlet", name: "排放口代码", route: "r11" },
      { id: "pollutant-discharge-license", name: "排污许可证编码", route: "r12" },
      { id: "radioactive-source", name: "放射源编码", route: "r13" },
      { id: "water-taking-license", name: "取水许可证编号", route: "r15" },
      { id: "river-sand-mining-license", name: "河道采砂许可证编号", route: "r16" },
      { id: "supervision-engineer", name: "监理工程师（水利工程）注册证书编号", route: "r17" },
    ],
  },
  {
    id: "construction",
    prefix: "s",
    name: "建设",
    items: [
      { id: "construction-permit", name: "建筑工程施工许可证编号", route: "s1" },
      { id: "class-one-constructor", name: "一级建造师注册编号", route: "s2" },
      { id: "survey-design-engineer", name: "勘察设计注册工程师注册执业证书证书编号", route: "s3" },
      { id: "construction-safety-license", name: "建筑施工企业安全生产许可证编号", route: "s5" },
      { id: "construction-special-operation", name: "建筑施工特种作业操作资格证书编号", route: "s6" },
      { id: "construction-safety-personnel", name: "建筑施工企业主要负责人、项目负责人和专职安全生产管理人员安全生产考核合格证书编号", route: "s7" },
    ],
  },
  {
    id: "agriculture",
    prefix: "t",
    name: "农业",
    items: [
      { id: "seed-license", name: "农作物种子生产经营许可证编号", route: "t1" },
      { id: "pesticide-production-license", name: "农药生产许可证编号", route: "t2" },
      { id: "pesticide-operation-license", name: "农药经营许可证编号", route: "t3" },
      { id: "veterinary-drug-approval", name: "兽药产品批准文号", route: "t5" },
      { id: "agricultural-driver-file", name: "拖拉机和联合收割机驾驶证档案编号", route: "t6" },
      { id: "organic-product-certificate", name: "有机产品认证证书编号", route: "t7" },
      { id: "organic-product-mark", name: "有机产品认证标志编码", route: "t8" },
    ],
  },
  {
    id: "health",
    prefix: "u",
    name: "卫生",
    items: [
      { id: "health-organization", name: "卫生机构（组织）代码", route: "u1" },
      { id: "physician-qualification", name: "医师资格证书编码", route: "u2" },
      { id: "physician-practice", name: "医师执业证书编码", route: "u3" },
      { id: "nurse-practice", name: "护士执业证书编号", route: "u5" },
      { id: "disinfection-production-license", name: "消毒产品生产企业卫生许可证编号", route: "u6" },
      { id: "drinking-water-product-approval", name: "涉及饮用水卫生安全产品卫生许可批件批准文号", route: "u7" },
      { id: "drug-approval", name: "药品批准文号", route: "u8" },
      { id: "medical-device-registration", name: "医疗器械注册证编号", route: "u9" },
      { id: "class-one-medical-device-filing", name: "第一类医疗器械备案编号", route: "u10" },
      { id: "medical-device-production-license", name: "医疗器械生产许可证编号", route: "u11" },
      { id: "class-one-medical-device-production-filing", name: "第一类医疗器械生产备案编号", route: "u12" },
      { id: "cosmetics-production-license", name: "化妆品生产许可证编号", route: "u13" },
    ],
  },
  {
    id: "emergency-management",
    prefix: "w",
    name: "应急管理",
    items: [
      { id: "safety-production-license", name: "安全生产许可证编号", route: "w1" },
      { id: "registered-safety-engineer", name: "中级注册安全工程师注册证书证书编号", route: "w2" },
      { id: "special-operation-archive", name: "特种作业操作证档案编码", route: "w3" },
      { id: "safety-knowledge-archive", name: "安全生产知识和管理能力考核合格证档案编码", route: "w5" },
      { id: "hazardous-chemicals-operation-license", name: "危险化学品经营许可证编号", route: "w6" },
      { id: "hazardous-chemicals-use-license", name: "危险化学品安全使用许可证证书编号", route: "w7" },
      { id: "hazardous-chemicals-registration", name: "危险化学品登记证编号", route: "w8" },
      { id: "fireworks-wholesale-license", name: "烟花爆竹经营（批发）许可证编号", route: "w9" },
      { id: "fireworks-retail-license", name: "烟花爆竹经营（零售）许可证编号", route: "w10" },
      { id: "precursor-production-license", name: "非药品类易制毒化学品生产许可证编号", route: "w11" },
      { id: "precursor-operation-license", name: "非药品类易制毒化学品经营许可证编号", route: "w12" },
      { id: "precursor-production-filing", name: "非药品类易制毒化学品生产备案证明编号", route: "w13" },
      { id: "precursor-operation-filing", name: "非药品类易制毒化学品经营备案证明编号", route: "w15" },
      { id: "safety-assessment-qualification", name: "安全评价机构资质证书证书编号", route: "w16" },
      { id: "safety-testing-qualification", name: "安全生产检测检验机构资质证书编号", route: "w17" },
      { id: "fire-engineer-registration", name: "注册消防工程师注册证书注册号", route: "w18" },
    ],
  },
];

const itemsByRoute = new Map(BUSINESS_CATEGORIES.flatMap(category => category.items).map(item => [item.route, item]));

/** 首页保留用户指定的大类和条目次序；禁止用于内部业务文档分组。 */
const HOMEPAGE_LAYOUT = [
  { id: "identity", name: "身份证件", routes: ["a1","a2","a3","a5","a6","a7"] },
  { id: "education-publishing", name: "教育与出版", routes: ["b1","b2","b3","b5","b6","b7","b8","b9","b10","b11","c1","c2","c3","c5","d1","d2","d3","d5","d6","d7"] },
  { id: "business-trade", name: "工商与贸易", routes: ["e1","e2","f1","e3","h1","h2","h3","f2","f3","f5","f6","f7","f8","f9","e5","e6","e7","e8","e9","f10","g1","g2"] },
  { id: "industry-transport", name: "工业与交通", routes: ["j1","k1","k2","j2","j3","k3","k5"] },
  { id: "finance", name: "财政与金融", routes: ["m1","m2","m3","m5","m6","m7","m8","m9","m10"] },
  { id: "judicial", name: "司法", routes: ["q1","q2","q3"] },
  { id: "land-engineering", name: "国土与工程", routes: ["r1","r2","r3","r5","r6","r7","r8","r9","r10","r11","r12","r13","r15","r16","s1","s2","s3","s5","s6","s7","r17"] },
  { id: "agriculture", name: "农业", routes: ["t1","t2","t3","t5","t6","t7","t8"] },
  { id: "health", name: "卫生", routes: ["u1","u2","u3","u5","u6","u7","u8","u9","u10","u11","u12","u13"] },
  { id: "emergency-management", name: "应急管理", routes: ["w1","w2","w3","w5","w6","w7","w8","w9","w10","w11","w12","w13","w15","w16","w17","w18"] },
];

/** @type {CatalogCategory[]} */
export const NUMBER_CATEGORIES = HOMEPAGE_LAYOUT.map(({ id, name, routes }) => ({
  id, name,
  items: routes.map(route => {
    const item = itemsByRoute.get(route);
    if (!item) throw new Error(`首页类型未在业务目录注册：${route}`);
    return item;
  }),
}));

export const NUMBER_TYPE_COUNT = BUSINESS_CATEGORIES.reduce((sum, category) => sum + category.items.length, 0);

export const NUMBER_TYPE_ORDER = new Map(
  BUSINESS_CATEGORIES.flatMap((category) => category.items).map((item, index) => [item.id, index]),
);

export const NUMBER_TYPE_NAMES = new Map(
  BUSINESS_CATEGORIES.flatMap((category) => category.items).map((item) => [item.id, item.name]),
);

export const NUMBER_ROUTES = BUSINESS_CATEGORIES.flatMap((category) => category.items).map((item) => ({
  route: item.route,
  typeId: item.id,
  name: item.name,
  combinedReader: item.combinedReader === true,
}));

export const NUMBER_ROUTE_BY_TYPE = new Map(NUMBER_ROUTES.map((item) => [item.typeId, item.route]));
export const NUMBER_TYPE_BY_ROUTE = new Map(NUMBER_ROUTES.map((item) => [item.route, item.typeId]));
export const GENERATOR_ROUTES = NUMBER_ROUTES.filter((item) => !item.combinedReader);
export const GENERATOR_ROUTE_BY_TYPE = new Map(GENERATOR_ROUTES.map((item) => [item.typeId, item.route]));
export const GENERATOR_TYPE_BY_ROUTE = new Map(GENERATOR_ROUTES.map((item) => [item.route, item.typeId]));

/** @param {string} typeId */
export function numberEntryPath(typeId) {
  const route = NUMBER_ROUTE_BY_TYPE.get(typeId);
  return route ? `/${GENERATOR_ROUTE_BY_TYPE.has(typeId) ? "encode" : "read"}/${route}/` : "/";
}

if (NUMBER_ROUTE_BY_TYPE.size !== NUMBER_TYPE_COUNT || NUMBER_TYPE_BY_ROUTE.size !== NUMBER_TYPE_COUNT) {
  throw new Error("永久路由必须覆盖全部号码类型且不得重复");
}
const homepageRoutes = HOMEPAGE_LAYOUT.flatMap(category => category.routes);
if (homepageRoutes.length !== NUMBER_TYPE_COUNT || new Set(homepageRoutes).size !== NUMBER_TYPE_COUNT) {
  throw new Error("首页展示视图必须覆盖全部业务类型且不得重复");
}
