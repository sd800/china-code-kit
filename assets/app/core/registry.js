import { BUSINESS_CATEGORIES, NUMBER_TYPE_NAMES } from "./catalog.js";
import { CN_CLASSES, CN_REGIONS, LEGACY_BOOK_CLASSES, cnPublicationMedium } from "./publication-codes.js";
import { lookupProvinceAlpha, lookupProvinceChineseName, lookupProvinceNumeric, PROVINCE_CODES } from "./provinces.js";
import { checkMod112, parseFullDate, sexFromSequence } from "./shared.js";
import { checkFinancialInstitutionCode, checkIsbn10, checkIssn, checkMod10, checkMod1110, checkOrganizationCode, checkPatentApplication, checkSpecialEquipmentCode, checkUnifiedSocialCredit, checkVin, formatIsbn, yearLooksValid } from "./standards.js";
import { inspectPermanentResident2023 } from "./permanent-resident.js";
import { interpretCitizen15, interpretCitizen18 } from "./citizen.js";
import {
  isVehiclePlate2002Authority,
  isVehiclePlateConsulateProvince,
  vehiclePlateAuthorityLabel,
  vehiclePlateNewEnergyType,
} from "./vehicle-plates.js";
import { RADIOACTIVE_DOMESTIC_PRODUCERS, RADIOACTIVE_NUCLIDES, RADIOACTIVE_SOURCE_CATEGORIES } from "./radioactive-source.js";
import { COURT_CASE_TYPE_NAMES } from "./court-case-types.js";
import {
  SCHOOL_IDENTIFIER_CATEGORIES,
  SCHOOL_IDENTIFIER_CATEGORY_PATTERN,
} from "./education-codes.js";
import { HEALTH_ORGANIZATION_FINAL_MAP } from "./health-organization-categories.js";

/** @typedef {import("./types.js").Interpretation} Interpretation */
/** @typedef {import("./types.js").InterpreterContext} InterpreterContext */

const PROVINCE_PATTERN = "京津冀晋蒙辽吉黑沪苏浙皖闽赣鲁豫鄂湘粤桂琼渝川贵云藏陕甘青宁新台港澳";
const PROVINCE_CODE_PATTERN = "(?:11|12|13|14|15|21|22|23|31|32|33|34|35|36|37|41|42|43|44|45|46|50|51|52|53|54|61|62|63|64|65|71|81|82)";
const MAINLAND_PROVINCE_PREFIXES = new Set(PROVINCE_CODES
  .filter((province) => Number(province.numeric.slice(0, 2)) <= 65)
  .map((province) => province.numeric.slice(0, 2)));
const COURT_PREFIX_TO_OFFICIAL = new Map(PROVINCE_CODES
  .filter((province) => Number(province.numeric.slice(0, 2)) <= 65)
  .flatMap((province) => {
    const official = province.numeric.startsWith("15") ? "内" : province.numeric.startsWith("52") ? "黔" : province.abbreviation;
    return [official, province.abbreviation, province.alpha, ...province.aliases]
      .map((alias) => /** @type {[string, string]} */ ([alias, official]));
  }));
const COURT_PREFIX_PATTERN = [...COURT_PREFIX_TO_OFFICIAL.keys()].sort((left, right) => right.length - left.length).join("|");
const USCC_BODY = "[0-9ABCDEFGHJKLMNPQRTUWXY]";
const CHECKSUM_TYPE_IDS = new Set([
  "china-standard-book-number", "isbn", "issn", "student-registration-number", "school-personnel-base-identifier", "unified-social-credit-identifier", "organization-identifier", "food-production-license", "food-operation-license", "foreigner-social-security", "patent-document", "vin", "pollutant-unit", "stationary-source", "production-facility", "pollution-treatment-facility", "discharge-outlet", "pollutant-discharge-license",
  "financial-institution-identifier",
]);

const DEGREE_LEVELS = new Map([["2", "博士"], ["3", "硕士"], ["4", "学士"]]);
const PROFESSIONAL_DEGREE_TYPES = new Map([
  ["F", "法律硕士"], ["Y", "教育硕士"], ["C", "工程硕士"], ["J", "建筑学硕士或学士"],
  ["A", "农业推广硕士"], ["B", "兽医博士或硕士"], ["L", "临床医学博士或硕士"],
  ["D", "口腔医学博士或硕士"], ["G", "公共卫生硕士"], ["E", "公共管理硕士"],
  ["S", "工商管理硕士（MBA）"], ["I", "高级管理人员工商管理硕士（EMBA）"], ["K", "会计硕士"],
]);
const PROFESSIONAL_DEGREE_LEVELS = new Map([
  ["J", new Set(["3", "4"])], ["B", new Set(["2", "3"])], ["L", new Set(["2", "3"])], ["D", new Set(["2", "3"])],
]);
const HIGHER_EDUCATION_TYPES = new Map([["1", "普通高等教育"], ["5", "成人高等教育"], ["6", "高等教育自学考试和高等教育学历文凭考试"], ["7", "网络教育"], ["8", "开放教育"], ["9", "外国留学生"]]);
const EDUCATION_LEVELS = new Map([["01", "博士研究生"], ["02", "硕士研究生"], ["04", "第二学士学位"], ["05", "本科"], ["06", "专科（含高职）"]]);
const USCC_DEPARTMENTS = new Map([
  ["1", "机构编制"], ["2", "外交"], ["3", "司法行政"], ["4", "文化"], ["5", "民政"], ["6", "旅游"],
  ["7", "宗教"], ["8", "工会"], ["9", "市场监督管理"], ["A", "中央军委改革和编制办公室"], ["N", "农业"], ["Y", "其他"],
]);
const USCC_ORGANIZATION_TYPES = new Map([
  ["11", "机关"], ["12", "事业单位"], ["13", "编办直接管理机构编制的群众团体"], ["19", "其他"],
  ["21", "外国常驻新闻机构"], ["29", "其他"],
  ["31", "律师执业机构"], ["32", "公证处"], ["33", "基层法律服务所"], ["34", "司法鉴定机构"], ["35", "仲裁委员会"], ["39", "其他"],
  ["41", "外国在华文化中心"], ["49", "其他"], ["51", "社会团体"], ["52", "民办非企业单位"], ["53", "基金会"], ["59", "其他"],
  ["61", "外国旅游部门常驻代表机构"], ["62", "港澳台地区旅游部门常驻内地（大陆）代表机构"], ["69", "其他"],
  ["71", "宗教活动场所"], ["72", "宗教院校"], ["79", "其他"], ["81", "基层工会"], ["89", "其他"],
  ["91", "企业"], ["92", "个体工商户"], ["93", "农民专业合作社"], ["A1", "军队事业单位"], ["A9", "其他"],
  ["N1", "组级集体经济组织"], ["N2", "村级集体经济组织"], ["N3", "乡镇级集体经济组织"], ["N9", "其他"], ["Y1", "其他"],
]);
const PROJECT_TYPES = new Map([["01", "基本建设项目"], ["02", "技术改造项目"], ["03", "单纯购置项目"], ["04", "信息化项目"], ["05", "其他项目"], ["11", "涉密基本建设项目"], ["12", "涉密技术改造项目"], ["13", "涉密单纯购置项目"], ["14", "涉密信息化项目"], ["15", "涉密其他项目"]]);
const FIXED_ASSET_DEPARTMENTS = new Map([
  ["02", "外交部"], ["04", "国家发展改革委"], ["05", "教育部"], ["06", "科技部"],
  ["07", "工业和信息化部"], ["08", "国家民委"], ["09", "公安部"], ["10", "国家安全部"],
  ["11", "民政部"], ["12", "司法部"], ["13", "财政部"], ["14", "人力资源社会保障部"],
  ["15", "自然资源部"], ["16", "生态环境部"], ["17", "住房城乡建设部"], ["18", "交通运输部"],
  ["19", "水利部"], ["20", "农业农村部"], ["21", "商务部"], ["22", "文化和旅游部"],
  ["23", "国家卫生健康委"], ["24", "退役军人事务部"], ["25", "应急管理部"], ["26", "中国人民银行"],
  ["27", "审计署"], ["28", "国务院国资委"], ["29", "海关总署"], ["30", "税务总局"],
  ["31", "市场监管总局"], ["32", "广电总局"], ["33", "体育总局"], ["34", "国家统计局"],
  ["35", "国家国际发展合作署"], ["36", "国家医保局"], ["38", "国管局"], ["39", "国家新闻出版署"],
  ["40", "国家版权局"], ["41", "国家宗教事务局"], ["42", "国务院港澳办"], ["44", "国务院侨办"],
  ["45", "国务院台办"], ["46", "国家网信办"], ["47", "国务院新闻办"], ["54", "中国气象局"],
  ["55", "金融监管部门（原银保监会代码）"], ["56", "中国证监会"], ["59", "国家粮食和储备局"],
  ["60", "国家能源局"], ["61", "国家国防科工局"], ["62", "国家烟草专卖局"],
  ["63", "国家移民管理局"], ["64", "国家林草局"], ["65", "国家铁路局"], ["66", "中国民航局"],
  ["67", "国家邮政局"], ["68", "国家文物局"], ["69", "国家中医药管理局"],
  ["70", "煤矿安全监管部门（原煤矿安监局代码）"], ["71", "国家外汇管理局"],
  ["72", "国家药监局"], ["73", "国家知识产权局"], ["75", "国家档案局"],
  ["76", "国家保密局"], ["77", "国家密码管理局"], ["79", "中央编办"],
  ["89", "审批局、政务服务管理局或大数据局"], ["99", "其他未列入编码表的业务部门"],
]);
const TRAVEL_REGION_NAMES = new Map([
  ["BJ", "北京市"], ["TJ", "天津市"], ["HE", "河北省"], ["SX", "山西省"], ["NM", "内蒙古自治区"],
  ["LN", "辽宁省"], ["JL", "吉林省"], ["HLJ", "黑龙江省"], ["SH", "上海市"], ["JS", "江苏省"],
  ["ZJ", "浙江省"], ["AH", "安徽省"], ["FJ", "福建省"], ["JX", "江西省"], ["SD", "山东省"],
  ["HEN", "河南省"], ["HUB", "湖北省"], ["HUN", "湖南省"], ["GD", "广东省"], ["GX", "广西壮族自治区"],
  ["HAN", "海南省"], ["CQ", "重庆市"], ["SC", "四川省"], ["GZ", "贵州省"], ["YN", "云南省"],
  ["XZ", "西藏自治区"], ["SN", "陕西省"], ["GS", "甘肃省"], ["QH", "青海省"], ["NX", "宁夏回族自治区"],
  ["XJ", "新疆维吾尔自治区"],
]);

/** @param {string} code */
function travelRegionName(code) {
  const name = TRAVEL_REGION_NAMES.get(code);
  return name ?? "未收录于全国许可地区代码表";
}


const FOOD_CATEGORIES = new Map([
  ["101", "粮食加工品"], ["102", "食用油、油脂及其制品"], ["103", "调味品"], ["104", "肉制品"], ["105", "乳制品"], ["106", "饮料"], ["107", "方便食品"], ["108", "饼干"], ["109", "罐头"], ["110", "冷冻饮品"], ["111", "速冻食品"], ["112", "薯类和膨化食品"], ["113", "糖果制品"], ["114", "茶叶及相关制品"], ["115", "酒类"], ["116", "蔬菜制品"], ["117", "水果制品"], ["118", "炒货食品及坚果制品"], ["119", "蛋制品"], ["120", "可可及焙烤咖啡产品"], ["121", "食糖"], ["122", "水产制品"], ["123", "淀粉及淀粉制品"], ["124", "糕点"], ["125", "豆制品"], ["126", "蜂产品"], ["127", "保健食品"], ["128", "特殊医学用途配方食品"], ["129", "婴幼儿配方食品"], ["130", "特殊膳食食品"], ["131", "其他食品"], ["201", "食品添加剂"], ["202", "食品用香精"], ["203", "复配食品添加剂"],
]);
const FOOD_BUSINESS_TYPES = new Map([["1", "食品销售经营者"], ["2", "餐饮服务经营者"], ["3", "集中用餐单位食堂"]]);
const PREPACKAGED_BUSINESS_TYPES = new Map([["1", "批发"], ["2", "零售"]]);
const SKILL_EVALUATOR_TYPES = new Map([["Y", "用人单位"], ["S", "社会培训评价组织"]]);
const SKILL_LEVELS = new Map([["1", "一级 / 高级技师"], ["2", "二级 / 技师"], ["3", "三级 / 高级工"], ["4", "四级 / 中级工"], ["5", "五级 / 初级工"]]);
const SKILL_EVALUATION_PROVINCES = new Map([
  ...PROVINCE_CODES
    .filter((province) => Number(province.numeric.slice(0, 2)) <= 65)
    .map((province) => /** @type {[string, string]} */ ([province.numeric.slice(0, 2), province.name])),
  ["66", "新疆生产建设兵团"],
  ...PROVINCE_CODES
    .filter((province) => [71, 81, 82].includes(Number(province.numeric.slice(0, 2))))
    .map((province) => /** @type {[string, string]} */ ([province.numeric.slice(0, 2), province.name])),
]);
const SKILL_EVALUATION_PROVINCE_PATTERN = `(?:${[...SKILL_EVALUATION_PROVINCES.keys()].join("|")})`;
const PATENT_TYPES = new Map([["1", "发明专利"], ["2", "实用新型"], ["3", "外观设计"], ["8", "进入中国国家阶段的发明"], ["9", "进入中国国家阶段的实用新型"]]);
const VIN_REGIONS = new Map([["1", "美国"], ["2", "加拿大"], ["3", "墨西哥"], ["4", "美国"], ["5", "美国"], ["J", "日本"], ["K", "韩国"], ["L", "中国"], ["M", "印度"], ["S", "英国"], ["V", "法国或西班牙"], ["W", "德国"], ["X", "欧洲其他地区"], ["Y", "瑞典或芬兰"], ["Z", "意大利"]]);
const VIN_YEAR_SEQUENCE = "ABCDEFGHJKLMNPRSTVWXY123456789";
const SPECIAL_EQUIPMENT_TYPES = new Map([["1", "锅炉"], ["2", "压力容器"], ["3", "压力管道元件"], ["4", "电梯"], ["5", "起重机械"], ["6", "客运索道"], ["7", "大型游乐设施"], ["8", "场（厂）内专用机动车辆"]]);
const PATENT_DOCUMENT_TYPES = new Map([["A", "发明专利申请公布"], ["B", "发明专利授权"], ["C", "发明专利授权（历史代码）"], ["U", "实用新型专利授权"], ["Y", "实用新型专利授权（历史代码）"], ["S", "外观设计专利授权"]]);
const LEGAL_QUALIFICATION_TYPES = new Map([["A", "达到全国统一合格分数线"], ["B", "放宽学历条件地区达到全国统一合格分数线（历史或过渡类别）"], ["C", "达到放宽地区合格分数线"]]);
const LAND_PARCEL_TYPES = new Map([["GA", "国家土地所有权宗地"], ["JA", "集体土地所有权宗地"], ["ZB", "建设用地使用权宗地（地表）"], ["ZS", "建设用地使用权宗地（地上）"], ["ZX", "建设用地使用权宗地（地下）"], ["ZC", "宅基地使用权宗地"], ["ZD", "土地承包经营权宗地（耕地）"], ["ZE", "土地承包经营权宗地（林地）"], ["ZF", "土地承包经营权宗地（草地）"], ["ZL", "林地使用权宗地"], ["ZN", "农用地使用权宗地（非林地）"], ["ZH", "海域使用权宗海"], ["ZG", "无居民海岛使用权海岛"], ["ZW", "使用权未确定或有争议的宗地"], ["ZY", "其他使用权宗地"]]);
const ATTACHMENT_TYPES = new Map([["F", "房屋等建筑物、构筑物"], ["L", "森林或林木"], ["Q", "其他类型定着物"], ["W", "无定着物"]]);
const NATURAL_RESOURCE_TYPES = new Map([
  ["00", "海域"], ["10", "无居民海岛"], ["11", "领海基点所在海岛"], ["12", "其他海岛"],
  ["20", "自然保护地"], ["21", "国家公园"], ["22", "自然保护区"], ["23", "自然公园"], ["24", "其他自然保护地"],
  ["30", "水流"], ["31", "河流"], ["32", "湖泊"], ["33", "水库水面"], ["34", "冰川及永久积雪"],
  ["40", "国务院确定的重点国有林区"], ["50", "湿地"], ["60", "森林"], ["70", "草原"], ["80", "荒地"], ["90", "探明储量的矿产资源"],
]);
const MINERAL_CATEGORIES = new Map([
  ["1", "能源矿产（含油气矿产）"], ["2", "黑色金属矿产"], ["3", "有色金属矿产"],
  ["4", "贵金属、铂族金属矿产"], ["5", "稀有稀土及分散元素矿产"],
  ["6", "非金属矿产"], ["7", "建材矿产"], ["8", "水气矿产"],
]);
const MINING_ASSOCIATION_TYPES = new Map([
  ["1", "非油气矿产单一矿种"], ["2", "非油气矿产有伴生矿种"], ["3", "油气矿产"],
]);
const EXPLORATION_TRANSFER_METHODS = new Map([
  ["1", "申请在先（仅适用于 2020 年 5 月 1 日前批准设立的探矿权）"],
  ["2", "招标"], ["3", "拍卖"], ["4", "挂牌"], ["5", "协议出让"],
  ["6", "政府出资（仅适用于 2020 年 5 月 1 日前批准设立的探矿权）"],
]);
const MINING_TRANSFER_METHODS = new Map([
  ["1", "探矿权转采矿权"], ["2", "协议出让"],
  ["3", "招标拍卖挂牌（仅适用于 2020 年 5 月 1 日前批准设立的采矿权）"],
  ["4", "招标"], ["5", "拍卖"], ["6", "挂牌"],
]);
const SURVEY_DESIGN_PROFESSIONS = new Map([
  ["S", "一级注册结构工程师"], ["S2", "二级注册结构工程师"], ["AY", "注册土木工程师（岩土）"],
  ["F", "注册化工工程师"], ["CN", "注册公用设备工程师（暖通空调）"],
  ["CS", "注册公用设备工程师（给水排水）"], ["CD", "注册公用设备工程师（动力）"],
  ["DF", "注册电气工程师（发输变电）"], ["DG", "注册电气工程师（供配电）"],
  ["B", "注册环保工程师"], ["AS", "注册土木工程师（水利水电工程）"], ["AG", "注册土木工程师（港口与航道工程）"],
  ["AD", "注册土木工程师（道路工程）"], ["K", "注册冶金工程师"], ["L", "注册采矿／矿物工程师"],
  ["N", "注册石油天然气工程师"], ["E", "注册机械工程师"],
]);
const CONSTRUCTION_SPECIAL_OPERATIONS = new Map([
  ["01", "建筑电工"], ["02", "建筑架子工（普通脚手架）"], ["03", "建筑架子工（附着升降脚手架）"],
  ["04", "建筑起重司索信号工"], ["05", "建筑起重机械司机（塔式起重机）"], ["06", "建筑起重机械司机（施工升降机）"],
  ["07", "建筑起重机械司机（物料提升机）"], ["08", "建筑起重机械安装拆卸工（塔式起重机）"],
  ["09", "建筑起重机械安装拆卸工（施工升降机）"], ["10", "建筑起重机械安装拆卸工（物料提升机）"],
  ["11", "高处作业吊篮安装拆卸工"], ["99", "省级以上住房城乡建设主管部门认定的其他工种"],
]);
const CONSTRUCTION_SAFETY_PEOPLE = new Map([["A", "企业主要负责人"], ["B", "项目负责人"], ["C1", "专职安全生产管理人员（机械）"], ["C2", "专职安全生产管理人员（土建）"], ["C3", "专职安全生产管理人员（综合）"]]);
const SEED_BUSINESS_TYPES = new Map([["A", "实行选育生产经营相结合"], ["B", "主要农作物杂交种子及其亲本种子"], ["C", "其他主要农作物种子"], ["D", "非主要农作物种子"], ["E", "种子进出口"], ["F", "外商投资企业"], ["G", "转基因农作物种子"]]);
const VETERINARY_APPROVAL_TYPES = new Map([["兽药字", "兽药产品"], ["兽药添字", "兽药添加剂产品"], ["兽药生字", "兽用生物制品"], ["兽药原字", "兽药原料药"], ["兽药临字", "临床试验用兽药"]]);
const VETERINARY_PROVINCES = new Map([
  ["01", "北京市"], ["02", "天津市"], ["03", "河北省"], ["04", "山西省"], ["05", "内蒙古自治区"],
  ["06", "辽宁省"], ["07", "吉林省"], ["08", "黑龙江省"], ["09", "上海市"], ["10", "江苏省"],
  ["11", "浙江省"], ["12", "安徽省"], ["13", "福建省"], ["14", "江西省"], ["15", "山东省"],
  ["16", "河南省"], ["17", "湖北省"], ["18", "湖南省"], ["19", "广东省"], ["20", "广西壮族自治区"],
  ["21", "海南省"], ["22", "四川省"], ["23", "重庆市"], ["24", "贵州省"], ["25", "云南省"],
  ["26", "西藏自治区"], ["27", "陕西省"], ["28", "甘肃省"], ["29", "青海省"], ["30", "宁夏回族自治区"], ["31", "新疆维吾尔自治区"],
]);
const PHYSICIAN_LEVELS = new Map([["1", "执业医师"], ["2", "执业助理医师"], ["X", "乡镇执业助理医师"]]);
const PHYSICIAN_CATEGORIES = new Map([["1", "临床"], ["2", "口腔"], ["3", "公共卫生"], ["4", "中医（含中西医结合和民族医）"]]);
const DRUG_TYPES = new Map([["H", "化学药品"], ["Z", "中药"], ["S", "生物制品"], ["B", "保健药品（历史类别）"], ["F", "药用辅料"], ["J", "进口分包装药品"]]);
const MEDICAL_DEVICE_FORMS = new Map([["准", "境内医疗器械"], ["进", "进口医疗器械"], ["许", "港澳台医疗器械"]]);
const FINANCIAL_PRIMARY_TYPES = new Map([
  ["A", "货币当局"], ["B", "监管当局"], ["C", "银行业存款类金融机构"], ["D", "银行业非存款类金融机构"],
  ["E", "证券业金融机构"], ["F", "保险业金融机构"], ["G", "交易及结算类金融机构"], ["H", "金融控股公司"], ["Z", "其他金融机构"],
]);
const FINANCIAL_SECONDARY_TYPES = new Map([
  ["A1", "中国人民银行"], ["A2", "国家外汇管理局"],
  ["B1", "中国银行业监督管理委员会"], ["B2", "中国证券监督管理委员会"], ["B3", "中国保险监督管理委员会"],
  ["C1", "银行"], ["C2", "城市信用合作社（含联社）"], ["C3", "农村信用合作社（含联社）"], ["C4", "农村资金互助社"], ["C5", "财务公司"],
  ["D1", "信托公司"], ["D2", "金融资产管理公司"], ["D3", "金融租赁公司"], ["D4", "汽车金融公司"], ["D5", "贷款公司"], ["D6", "货币经纪公司"],
  ["E1", "证券公司"], ["E2", "证券投资基金管理公司"], ["E3", "期货公司"], ["E4", "投资咨询公司"],
  ["F1", "财产保险公司"], ["F2", "人身保险公司"], ["F3", "再保险公司"], ["F4", "保险资产管理公司"], ["F5", "保险经纪公司"], ["F6", "保险代理公司"], ["F7", "保险公估公司"], ["F8", "企业年金"],
  ["G1", "交易所"], ["G2", "登记结算类机构"], ["H1", "中央金融控股公司"], ["H2", "其他金融控股公司"], ["Z1", "小额贷款公司"],
]);
const SAFETY_INDUSTRY_TYPES = new Map([["MK", "煤矿"], ["FM", "非煤矿山"], ["WH", "危险化学品"], ["SY", "石油天然气"]]);
const PHYSICIAN_PRACTICE_LEVELS = new Map([["1", "执业医师"], ["2", "执业助理医师"], ["5", "中医（专长）医师"]]);
const PHYSICIAN_PRACTICE_CATEGORIES = new Map([
  ["10", "临床"], ["20", "口腔"], ["30", "公共卫生"], ["41", "中医"], ["42", "中西医结合"],
  ["43", "蒙医"], ["44", "藏医"], ["45", "维医"], ["46", "傣医"], ["47", "中医（朝医）"],
  ["48", "中医（壮医）"], ["49", "哈萨克医"], ["40", "中医（其他少数民族医）"],
]);
const REGISTERED_SAFETY_INSTITUTIONS = new Map([
  ["10", "中央企业总公司（总厂、集团公司）"], ["19", "应急管理部"], ["18", "香港、澳门"],
  ["17", "境外"], ["66", "新疆生产建设兵团"],
  ...PROVINCE_CODES.filter((province) => Number(province.numeric.slice(0, 2)) <= 65)
    .map((province) => /** @type {[string, string]} */ ([province.numeric.slice(0, 2), province.name])),
]);
const PRECURSOR_CATEGORIES = new Map([
  ["1S", "第一类非药品类易制毒化学品生产许可"], ["2S", "第二类非药品类易制毒化学品生产备案"],
  ["3S", "第三类非药品类易制毒化学品生产备案"], ["1J", "第一类非药品类易制毒化学品经营许可"],
  ["2J", "第二类非药品类易制毒化学品经营备案"], ["3J", "第三类非药品类易制毒化学品经营备案"],
]);
const FILM_FILING_TYPES = new Map([["剧", "故事影片"], ["动", "动画影片"], ["纪", "纪录影片"], ["科", "科教影片"], ["特", "特种影片"], ["虚", "虚拟现实影片"]]);
const FILM_EXHIBITION_TYPES = new Map([["故", "故事片"], ["动", "动画片"], ["纪", "纪录片"], ["科", "科教片"], ["特", "特种电影"], ["合", "中外合作摄制电影片"], ["进", "进口电影片"], ["虚", "虚拟现实电影"]]);

/** @param {string} code @param {Map<string, string>} meanings @param {string} [fallback] */
function describeCode(code, meanings, fallback = "未收录于本地代码表") {
  return `${code} - ${meanings.get(code) ?? fallback}`;
}

/** @param {string} code */
function describeVinYear(code) {
  const index = VIN_YEAR_SEQUENCE.indexOf(code);
  if (index < 0) return `${code} - 未收录于车型年份代码表`;
  const years = [1980 + index, 2010 + index, 2040 + index].filter((year) => year <= new Date().getFullYear() + 1);
  return `${code} - ${years.join(" 或 ")} 年款`;
}

/**
 * 最高人民法院的法院代字规则要求中院、基层法院分别使用 2 位和 4 位数字代码。
 * 未命中随站名录时这里只判断代码是否仍落在规则可表达的范围，不推测具体法院名称。
 * @param {string} numericCode
 */
function courtNumericCodeFitsRules(numericCode) {
  if (numericCode === "") return true;
  if (!/^\d{2}(?:\d{2})?$/.test(numericCode)) return false;
  const firstPair = Number(numericCode.slice(0, 2));
  if (firstPair < 1 || firstPair > 99) return false;
  if (numericCode.length === 2) return firstPair !== 86;
  const lastPair = Number(numericCode.slice(2));
  if (lastPair < 1 || lastPair > 99) return false;
  return firstPair !== 86 || lastPair <= 20;
}

/**
 * @typedef RuleDetails
 * @property {string} standard
 * @property {string} [standardLabel]
 * @property {boolean} [omitStandardField]
 * @property {Array<{ label: string, value: string, tone?: "valid" | "invalid" | "warning", wide?: boolean }>} [alternateStandards]
 * @property {string} [title]
 * @property {Array<{ label: string, value: string, tone?: "valid" | "invalid" | "warning", wide?: boolean }>} [fields]
 * @property {boolean} [valid]
 * @property {"valid" | "invalid" | "warning"} [tone]
 * @property {boolean} [omitValidationField]
 * @property {string} [validLabel]
 * @property {string} [invalidLabel]
 * @property {string} [note]
 *
 * @typedef Rule
 * @property {RegExp} pattern
 * @property {(match: RegExpExecArray, value: string, context: InterpreterContext) => RuleDetails | null | Promise<RuleDetails | null>} build
 */

/** @type {Map<string, Rule[]>} */
const RULES = new Map();

/** @param {string} id @param {RegExp} pattern @param {Rule["build"]} build */
function register(id, pattern, build) {
  const rules = RULES.get(id) ?? [];
  rules.push({ pattern, build });
  RULES.set(id, rules);
}

/** @param {string} standard @param {string} structure @returns {RuleDetails} */
function structured(standard, structure) {
  return { standard, fields: [{ label: "编码结构", value: structure }] };
}

/** @param {string} code @param {InterpreterContext} context */
function provinceName(code, context) {
  const result = context.regions.lookupApplication(code);
  return result.known ? result.display.split(" / ")[0] : "未收录的省级行政区";
}

/** @param {string} code @param {InterpreterContext} context */
function regionName(code, context) {
  const result = context.regions.lookupArea(code);
  return result.known ? result.display : "未收录的行政区划";
}

/**
 * 统一社会信用代码中的 100000 是国家级登记管理机关专用值，
 * 不是普通 GB/T 2260 行政区划代码，不能交给行政区划库兜底。
 * @param {string} code @param {InterpreterContext} context
 */
function usccRegistrationRegionName(code, context) {
  return code === "100000" ? "国家" : regionName(code, context);
}

/**
 * 矿业权许可证中的 100000 是自然资源部专用发证机关代码，
 * 不是普通 GB/T 2260 行政区划代码。
 * @param {string} code @param {InterpreterContext} context
 */
function mineralRightsAuthorityName(code, context) {
  return code === "100000" ? "自然资源部" : regionName(code, context);
}

/** @param {string} code @param {InterpreterContext} context */
function applicationRegionName(code, context) {
  const result = context.regions.lookupApplication(code);
  return result.known ? result.display : "未收录的行政区划";
}

/** @param {string} code @param {InterpreterContext} context */
function prefix4RegionName(code, context) {
  const provincePrefix = code.slice(0, 2);
  return applicationRegionName(
    ["11", "12", "31", "50"].includes(provincePrefix) ? provincePrefix : `${code}00`,
    context,
  );
}

/**
 * @param {string} body
 * @param {boolean} international
 * @param {InterpreterContext} context
 */
async function parseFixedTelephone(body, international, context) {
  if (!context.getTelephoneArea) return null;
  const internationalWithDomesticTrunk = international && body.startsWith("0");
  const areaLengths = international && !internationalWithDomesticTrunk ? [3, 2] : [4, 3];
  if (!international && !body.startsWith("0")) return null;
  for (const areaLength of areaLengths) {
    if (body.length < areaLength) continue;
    const subscriber = body.slice(areaLength);
    if (subscriber && !/^\d{7,8}$/.test(subscriber)) continue;
    const areaCode = international && !internationalWithDomesticTrunk ? `0${body.slice(0, areaLength)}` : body.slice(0, areaLength);
    const area = await context.getTelephoneArea(areaCode);
    if (!area.known) continue;
    const formattedSubscriber = subscriber.length === 8
      ? `${subscriber.slice(0, 4)} ${subscriber.slice(4)}`
      : subscriber.length === 7
        ? `${subscriber.slice(0, 3)} ${subscriber.slice(3)}`
        : "";
    return {
      area,
      subscriber,
      domesticStandard: `${areaCode}${subscriber ? `-${subscriber}` : ""}`,
      internationalStandard: `+86 ${areaCode.slice(1)}${formattedSubscriber ? ` ${formattedSubscriber}` : ""}`,
    };
  }
  return null;
}

/** @param {string} value */
function administrativePrefixName(value) {
  if (value === "国") return "国家级审批机关";
  const province = PROVINCE_CODES.find((item) => item.abbreviation === value || item.name === value || item.aliases.includes(value));
  if (province) return province.name;
  return value.length > 1 ? value : "未收录的省级行政区简称";
}


/** @param {string} areaCode */
function provinceAbbreviationForAreaCode(areaCode) {
  return lookupProvinceNumeric(`${areaCode.slice(0, 2)}0000`)?.abbreviation ?? "";
}
/** @param {string} value */
function alphaRegionName(value) {
  return lookupProvinceAlpha(value)?.name ?? "本地行政区划字母代码表未收录";
}

/** @param {import("./types.js").EducationInstitutionResult} institution */
function knownEducationInstitutionFields(institution) {
  const fields = [
    { label: "学校名称", value: `${institution.nationalCode} - ${institution.name}` },
    { label: "学校（机构）类别", value: institution.category },
    { label: "主管部门", value: institution.authority },
  ];
  if (institution.category === "普通高等学校") {
    fields.push(
      { label: "所在地", value: institution.region },
      {
        label: "办学层次",
        value: institution.level === "本科"
          ? "本科学校"
          : institution.level === "专科"
            ? "高职（专科）学校"
            : institution.level,
      },
    );
  }
  fields.push({ label: "办学性质", value: institution.nature });
  return fields;
}

/** @param {string} code @param {InterpreterContext} context */
async function educationInstitutionFields(code, context) {
  const institution = context.getEducationInstitution ? await context.getEducationInstitution(code) : null;
  if (institution?.known) return knownEducationInstitutionFields(institution);
  return [{
    label: "学校名称",
    value: `${code} - 未收录于本地高等学校名录（可能为历史或其他教育机构代码）`,
    tone: /** @type {const} */ ("warning"),
  }];
}

const UNDERGRADUATE_MAJOR_MARKERS = new Map([
  ["", "基本专业"],
  ["T", "T - 特设专业"],
  ["K", "K - 国家控制布点专业"],
  ["TK", "TK - 特设且国家控制布点专业"],
]);

/**
 * @param {string} value
 * @param {InterpreterContext} context
 * @param {{ g: string, j: string, gRegionLabel: string, jRegionLabel: string, note: string }} wording
 */
async function educationPersonCode(value, context, wording) {
  const prefix = value[0];
  const body = value.slice(1);
  if (prefix === "G") {
    const citizen = await interpretCitizen18(body, context);
    return {
      standard: value,
      valid: citizen.tone !== "invalid",
      tone: citizen.tone,
      validLabel: citizen.status,
      invalidLabel: citizen.status,
      omitValidationField: true,
      fields: [
        { label: "编码类型", value: wording.g },
        { label: "公民身份号码", value: body, wide: true },
        ...citizen.fields.map((field) => ({
          ...field,
          label: field.label === "行政区划" ? wording.gRegionLabel : field.label,
        })),
      ],
      note: [wording.note, ...citizen.notes].filter(Boolean).join(" "),
    };
  }

  const region = context.regions.lookupArea(body.slice(0, 6));
  const birth = parseFullDate(body.slice(6, 14));
  const sequence = body.slice(14, 17);
  const valid = region.known && birth.valid && sequence !== "000" && checkMod112(body);
  return {
    standard: value,
    valid,
    fields: [
      { label: "编码类型", value: wording.j },
      { label: wording.jRegionLabel, value: region.display },
      { label: "出生日期", value: birth.value },
      { label: "顺序码", value: sequence },
      { label: "性别", value: sexFromSequence(sequence) },
      { label: "校验码", value: body[17] },
    ],
    note: wording.note,
  };
}

/** @param {string} raw */
function removeFinalHao(raw) {
  return raw.endsWith("号") ? raw.slice(0, -1) : raw;
}

register("driver-file", new RegExp(`^(${PROVINCE_CODE_PATTERN}\\d{4})(\\d{6})$`), (match, value, context) => ({
  standard: value,
  standardLabel: "机动车驾驶证档案编号",
  fields: [
    { label: "发证机关行政区划", value: context.regions.lookupArea(match[1]).display },
    { label: "档案顺序码", value: match[2] },
  ],
}));

register("degree-certificate", /^([CZQTL]?)(\d{5})([234])(\d{4})([A-Z0-9])(\d{5})$/, async (match, value, context) => {
  const [, prefix, schoolCode, level, year, marker, serialTail] = match;
  const currentNumbering = prefix === "" && /\d/.test(marker) && Number(year) >= 2016;
  let category = "";
  let professionalType = "";
  if (currentNumbering) {
    category = "";
  } else if (prefix === "") {
    if (/\d/.test(marker)) category = `普通${DEGREE_LEVELS.get(level)}学位`;
    else if (marker === "S" && level === "4") category = "普通学士双学位";
    else if (marker === "E" && level === "4") category = "普通学士第二学位";
    else return null;
  } else if (prefix === "C") {
    if (level !== "4") return null;
    if (/\d/.test(marker)) category = "成人高等教育学士学位";
    else if (marker === "Z") category = "高等教育自学考试学士学位";
    else return null;
  } else if (prefix === "Z") {
    const name = PROFESSIONAL_DEGREE_TYPES.get(marker);
    if (!name) return null;
    const allowedLevels = PROFESSIONAL_DEGREE_LEVELS.get(marker) ?? new Set(["3"]);
    if (!allowedLevels.has(level)) return null;
    category = `专业${DEGREE_LEVELS.get(level)}学位`;
    professionalType = `${marker} - ${name}`;
  } else if (prefix === "Q") {
    if (level !== "3" || !/\d/.test(marker)) return null;
    category = "两课教师、中职教师或高校教师硕士学位";
  } else if (prefix === "T") {
    if (!/\d/.test(marker) || !["2", "3"].includes(level)) return null;
    category = `具有研究生毕业同等学力人员所获${DEGREE_LEVELS.get(level)}学位`;
  } else if (prefix === "L") {
    if (!/\d/.test(marker)) return null;
    category = `来华留学人员${DEGREE_LEVELS.get(level)}学位`;
  }
  const numberingRule = currentNumbering ? "现行规则（2016 年起）" : "历史规则（2006–2015 年）";
  const numberingYearCompatible = currentNumbering
    ? Number(year) >= 2016
    : Number(year) >= 2006 && Number(year) <= 2015;
  const fields = [
    ...(await educationInstitutionFields(schoolCode, context)),
    ...(category ? [{ label: "证书类别", value: category }] : []),
    { label: "学位级别", value: describeCode(level, DEGREE_LEVELS) },
    { label: "授予年份", value: year },
  ];
  if (professionalType) fields.push({ label: "专业学位类别", value: professionalType });
  fields.push(
    { label: "顺序号", value: `${marker}${serialTail}` },
    { label: "编号规则", value: numberingRule },
  );
  return {
    standard: match[0],
    standardLabel: "学位证书编号",
    valid: yearLooksValid(year, 2006) && numberingYearCompatible,
    invalidLabel: !numberingYearCompatible ? "编号规则与授予年份不一致" : undefined,
    fields,
  };
});

register("higher-education-certificate", new RegExp(`^6([56])(${PROVINCE_CODE_PATTERN}\\d{4})(\\d{2})([12])(\\d{5})(\\d)$`), (match, value, context) => {
  const year = `20${match[3]}`;
  const region = context.regions.lookupArea(match[2]);
  return {
    standard: match[0],
    standardLabel: "学历证书编号",
    valid: region.known && yearLooksValid(year, 2001),
    fields: [
      { label: "办学类型代码", value: "6 - 高等教育自学考试和高等教育学历文凭考试", wide: true },
      { label: "培养层次代码", value: match[1] === "5" ? "5 - 本科" : "6 - 专科（含高职）" },
      { label: "考试地区", value: region.display, wide: true },
      { label: "毕业年份", value: year },
      { label: "考试考次代码", value: match[4] === "1" ? "1 - 上半年" : "2 - 下半年" },
      { label: "准考证序号代码", value: match[5] },
      { label: "校验代码", value: match[6] },
    ],
    note: "该结构依据教育部 17 位注册号规则拆分；公开文件未公布末位校验代码算法，因此仅展示该字段，不据此计算真伪。",
  };
});

register("higher-education-certificate", /^(\d{5})([15789])(\d{4})(01|02|04|05|06)(\d{5,6})$/, async (match, value, context) => ({
  standard: match[0],
  standardLabel: "学历证书编号",
  valid: yearLooksValid(match[3], 2001)
    && (match[2] !== "9" || (match[4] !== "04" && (Number(match[3]) < 2011 || match[5].length === 6))),
  fields: [
    ...(await educationInstitutionFields(match[1], context)),
    { label: "办学类型代码", value: describeCode(match[2], HIGHER_EDUCATION_TYPES) },
    { label: "培养层次代码", value: describeCode(match[4], EDUCATION_LEVELS) },
    { label: "毕业年份", value: match[3] },
    { label: "证书顺序号", value: match[5] },
  ],
}));

register("undergraduate-major-code", /^(\d{6,7}(?:TK|T|K)?)$/, async (match, value, context) => {
  if (!context.getUndergraduateMajor) return null;
  const major = await context.getUndergraduateMajor(match[1]);
  if (!major) return null;
  return {
    standard: major.code,
    standardLabel: "本科专业代码",
    valid: true,
    validLabel: "本地目录匹配",
    fields: [
      { label: "专业名称", value: major.name },
      { label: "学科门类", value: `${major.disciplineCode} - ${major.disciplineName}` },
      { label: "专业类", value: major.classCode ? `${major.classCode} - ${major.className}` : "未单列专业类" },
      { label: "专业属性", value: UNDERGRADUATE_MAJOR_MARKERS.get(major.marker ?? "") ?? major.marker ?? "—" },
      { label: "目录版本", value: "《普通高等学校本科专业目录（2026年）》" },
    ],
    note: "已匹配教育部本科专业目录；目录匹配只说明代码与专业名称的对应关系。",
  };
});

register("vocational-education-major-code", /^(\d{6}K?)$/, async (match, value, context) => {
  if (!context.getVocationalMajor) return null;
  const major = await context.getVocationalMajor(match[1]);
  if (!major) return null;
  return {
    standard: major.code,
    standardLabel: "职业教育专业代码",
    valid: true,
    validLabel: "本地目录匹配",
    fields: [
      { label: "专业名称", value: major.name },
      { label: "教育层次", value: major.level ?? "—" },
      { label: "专业大类", value: `${major.categoryCode} - ${major.categoryName}` },
      { label: "专业类", value: `${major.classCode} - ${major.className}` },
      { label: "专业属性", value: major.marker === "K" ? "K - 国家控制专业" : "未标注国家控制" },
      { label: "目录版本", value: "《职业教育专业目录（2021年）》（2026年7月更新）" },
    ],
    note: "已匹配教育部现行职业教育专业目录；目录匹配只说明代码与专业名称的对应关系。",
  };
});

register("graduate-discipline-major-code", /^(S?\d{4}|\d{2})$/, async (match, value, context) => {
  if (!context.getGraduateDiscipline) return null;
  const discipline = await context.getGraduateDiscipline(match[1]);
  if (!discipline) return null;
  const fields = [
    { label: "学科专业名称", value: discipline.name },
    { label: "目录类别", value: discipline.kind ?? "—" },
    { label: "学科门类", value: `${discipline.disciplineCode} - ${discipline.disciplineName}` },
  ];
  if (discipline.kind === "专业学位类别") {
    fields.push({ label: "学位类型", value: "专业学位" });
    fields.push({ label: "学位层次范围", value: discipline.mastersOnly ? "仅可授硕士专业学位" : "可授硕士、博士专业学位" });
  } else if (discipline.kind === "一级学科") {
    fields.push({ label: "学位类型", value: "学术学位" });
  }
  fields.push({ label: "目录版本", value: "《研究生教育学科专业目录（2022年）》" });
  return {
    standard: discipline.code,
    standardLabel: "研究生教育学科专业代码",
    valid: true,
    validLabel: "本地目录匹配",
    fields,
    note: "已匹配研究生教育学科专业目录；试点设置代码仅在收录于本地目录时识别。",
  };
});

register("student-registration-number", /^([GJ])(\d{17}[\dX])$/, (match, value, context) => educationPersonCode(value, context, {
  g: "G - 以公民身份号码为基础并经身份信息核查的正式学籍号",
  j: "J - 无公民身份号码学生的正式学籍号",
  gRegionLabel: "公民身份号码地址",
  jRegionLabel: "学校所在行政区划",
  note: "G/J 学籍号使用 MOD 11-2 校验；校验通过不能证明学籍当前有效。",
}));

register("student-registration-number", /^L(\d{18})$/, (match, value, context) => {
  const body = match[1];
  const region = context.regions.lookupArea(body.slice(0, 6));
  const birth = parseFullDate(body.slice(6, 14));
  const random = body.slice(14);
  if (!region.known || !birth.valid || random === "0000") return null;
  return {
    standard: value,
    fields: [
      { label: "编码类型", value: "L - 临时学籍号" },
      { label: "学校所在行政区划", value: region.display },
      { label: "出生日期", value: birth.value },
      { label: "临时随机码", value: random },
    ],
    note: "临时学籍号不含公开校验位；其正式状态应以全国中小学生学籍信息管理系统为准。",
  };
});

register("teacher-qualification", new RegExp(`^((?:19|20)\\d{2})(${PROVINCE_CODE_PATTERN})(\\d{3})([1-7])([012])(\\d{6})$`), async (match, value, context) => {
  const codebooks = context.getCodebooks ? await context.getCodebooks() : null;
  const year = Number(match[1]);
  const earlyRule = year < 2008;
  const currentRule = year > 2008;
  const sexCodeIsValid = earlyRule ? ["0", "1"].includes(match[5])
    : currentRule ? ["1", "2"].includes(match[5])
      : ["0", "1", "2"].includes(match[5]);
  const sex = earlyRule ? (match[5] === "0" ? "男" : "女")
    : currentRule ? (match[5] === "1" ? "男" : "女")
      : match[5] === "0" ? "男（早期规则）" : match[5] === "2" ? "女（升级后规则）" : "男（升级后规则）或女（早期规则）";
  return {
    standard: value,
    valid: yearLooksValid(match[1], 1996) && sexCodeIsValid,
    fields: [
      { label: "认定年份", value: match[1] },
      { label: "认定省级行政区", value: provinceName(match[2], context) },
      { label: "教师资格认定机构代码", value: match[3] },
      { label: "教师资格种类", value: `${match[4]} - ${codebooks?.teacherTypes.get(match[4]) ?? "未收录于本地代码表"}` },
      { label: "性别代码规则", value: earlyRule ? "早期规则（0 为男、1 为女）" : currentRule ? "2008 年系统升级后规则（1 为男、2 为女）" : "2008 年规则切换年度" },
      { label: "持证人性别", value: `${match[5]} - ${sex}` },
      { label: "证书序号", value: match[6] },
    ],
  };
});

register("school-institution-identifier", new RegExp(`^(${SCHOOL_IDENTIFIER_CATEGORY_PATTERN})(${PROVINCE_CODE_PATTERN})(\\d{6})$`), async (match, value, context) => {
  const institution = context.getEducationInstitution ? await context.getEducationInstitution(value) : null;
  const structuralFields = [
    { label: "学校（机构）类别", value: describeCode(match[1], SCHOOL_IDENTIFIER_CATEGORIES) },
    { label: "学校（机构）所在省级行政区", value: provinceName(match[2], context) },
    { label: "学校（机构）顺序码", value: match[3] },
  ];
  if (institution?.known) {
    const directoryFields = knownEducationInstitutionFields(institution);
    return {
      standard: value,
      standardLabel: "学校（机构）标识码",
      valid: true,
      validLabel: "本地名录匹配",
      fields: [...directoryFields, ...structuralFields.slice(1)],
      note: "已匹配本地高等学校名录；学校更名、撤并或新设情况仍应以教育主管部门最新信息为准。",
    };
  }
  return {
    standard: value,
    standardLabel: "学校（机构）标识码",
    fields: structuralFields,
    note: "编码结构符合 JY/T 1001—2012；本地高等学校名录不涵盖全部学校（机构）。",
  };
});

register("school-personnel-base-identifier", /^([GJ])(\d{17}[\dX])$/, (match, value, context) => educationPersonCode(value, context, {
  g: "G - 以公民身份号码为基础生成的人员代码",
  j: "J - 无公民身份号码人员的自编码",
  gRegionLabel: "公民身份号码地址",
  jRegionLabel: "学校（机构）所在行政区划",
  note: "人员基础信息代码使用 MOD 11-2 校验；校验通过不能证明人员任职或信息当前有效。",
}));

register("putonghua-certificate", new RegExp(`^(${PROVINCE_CODE_PATTERN})((?:19|20)\\d{2})(\\d{3})(\\d{6})$`), (match, value, context) => ({
  standard: value,
  valid: yearLooksValid(match[2], 1994),
  fields: [
    { label: "测试省级地区", value: provinceName(match[1], context) },
    { label: "测试年份", value: match[2] },
    { label: "测试站代码", value: match[3] },
    { label: "年度证书流水号", value: match[4] },
  ],
}));

/** @param {string} isbn */
function isbnBreakdown(isbn) {
  const segments = formatIsbn(isbn).slice(5).split("-");
  if (isbn.length === 13) {
    return [
      { label: "ISBN 版本", value: "ISBN-13" },
      { label: "EAN·UCC 前缀", value: segments[0] },
      { label: "出版地区组号", value: segments[1] === "7" ? "7 - 中国" : segments[1] },
      { label: "出版者号", value: segments[2] },
      { label: "出版序号", value: segments[3] },
      { label: "校验码", value: segments[4] },
    ];
  }
  return [
    { label: "ISBN 版本", value: "ISBN-10" },
    { label: "出版地区组号", value: segments[0] === "7" ? "7 - 中国" : segments[0] },
    { label: "出版者号", value: segments[1] },
    { label: "出版序号", value: segments[2] },
    { label: "校验码", value: segments[3] },
  ];
}

register("china-standard-book-number", /^(?:ISBN)?(9787\d{9}|7\d{8}[\dX])([A-Z]{1,2})(\d{1,6})$/, (match) => {
  const isbn = match[1];
  const legacy = isbn.length === 10;
  return {
    standard: `${formatIsbn(isbn)} / ${match[2]}·${match[3]}`,
    valid: legacy && checkIsbn10(isbn) && LEGACY_BOOK_CLASSES.has(match[2]) && Number(match[3]) > 0,
    ...(!legacy ? { invalidLabel: "新旧书号格式混用", note: "分类种次号属于旧版中国标准书号；现行 13 位中国标准书号不附加分类种次号。" } : {}),
    fields: [
      { label: "编码版本", value: legacy ? "1986 年规则（含分类种次号）" : "13 位 ISBN 附加旧版分类种次号" },
      ...isbnBreakdown(isbn), { label: "图书分类号", value: describeCode(match[2], LEGACY_BOOK_CLASSES) }, { label: "种次号", value: match[3] },
    ],
  };
});
register("china-standard-book-number", /^(?:ISBN)?(9787\d{9}|7\d{8}[\dX])$/, (match) => ({
  standard: formatIsbn(match[1]),
  valid: match[1].length === 10 ? checkIsbn10(match[1]) : checkMod10(match[1]),
  fields: isbnBreakdown(match[1]),
}));

register("isbn", /^(?:ISBN)?(97[89]\d{10}|\d{9}[\dX])$/, (match) => {
  const isbn = match[1];
  return {
    standard: formatIsbn(isbn),
    valid: isbn.length === 10 ? checkIsbn10(isbn) : checkMod10(isbn),
    fields: isbnBreakdown(isbn),
  };
});

register("cn-serial-publication", /^(CN([GJ])?)?(\d{2})(\d{4})([A-Z]{1,2}\d{0,2})?$/, (match) => {
  const [, prefix, leadingMarker, regionCode, sequence, trailingClass] = match;
  const classCode = trailingClass || leadingMarker || "";
  // 无分类号时必须有 CN，避免把普通六位数误判为报纸刊号。
  if (!prefix && !classCode) return null;
  const serial = Number(sequence);
  const newspaper = serial > 0 && serial <= 999;
  const newspaperMarker = newspaper && /^[GJ]$/.test(classCode);
  const military = regionCode === "81" && newspaperMarker && classCode === "J";
  const region = military ? "军队系统" : CN_REGIONS.get(regionCode);
  if (!prefix && (!region || !CN_CLASSES.has(classCode))) return null;
  const issues = [];
  if (!region) issues.push("地区代码不在刊号地区代码表中");
  if (serial === 0) issues.push("地区序号不能为 0000");
  if (leadingMarker && (!newspaperMarker || (trailingClass && leadingMarker !== trailingClass))) issues.push("报纸附加标识位置或内容不符合规则");
  if (newspaper && classCode && !newspaperMarker) issues.push("印刷版报纸不采用期刊分类号");
  if (serial >= 1000 && serial <= 5999 && !classCode) issues.push("印刷版期刊应包含分类号");
  const root = classCode.match(/^[A-Z]{1,2}/)?.[0] ?? "";
  const knownClass = CN_CLASSES.get(classCode);
  if (classCode && !newspaperMarker && !CN_CLASSES.has(root)) issues.push("分类号字母部分不在期刊分类表中");
  const unlistedClass = classCode && !newspaperMarker && !knownClass && CN_CLASSES.has(root);
  return {
    standard: `CN ${regionCode}-${sequence}${classCode ? "/" + (newspaperMarker ? "(" + classCode + ")" : classCode) : ""}`,
    valid: issues.length ? false : unlistedClass ? undefined : true,
    fields: [
      { label: military ? "登记范围" : "登记地区", value: region ?? "未收录的刊号地区代码" },
      { label: "地区序号", value: sequence },
      { label: "连续出版物载体类别", value: cnPublicationMedium(sequence) },
      ...(newspaperMarker
        ? [{ label: "报纸附加标识", value: classCode === "J" ? "J - 军队报纸" : "G - 高等学校校报" }]
        : classCode ? [{ label: "期刊分类号", value: knownClass
          ? `${classCode} - ${knownClass}`
          : `${classCode} - ${CN_CLASSES.get(root) ?? "未知类别"}（细分类号未收录）`, wide: true }]
        : [{ label: "期刊分类号", value: newspaper || serial >= 6000 ? "不适用（报纸不采用期刊分类号）" : "缺少分类号" }]),
    ],
    note: issues.length ? issues.join("；") + "。" : unlistedClass
      ? "分类号字符结构符合规则，但细分类号未收录于本地期刊分类表，未作完整分类核验。"
      : "国内统一连续出版物号没有独立校验位；解读依据编码结构，不代表出版物已登记或当前有效。",
  };
});

register("issn", /^(?:ISSN)?(\d{7}[\dX])$/, (match) => ({
  standard: `ISSN ${match[1].slice(0, 4)}-${match[1].slice(4)}`,
  valid: checkIssn(match[1]),
  fields: [{ label: "校验字符", value: match[1].at(-1) ?? "—" }],
}));

register("film-script-filing", /^影([剧动纪科特虚])备字((?:19|20)\d{2})第(\d{1,6})号?$/, (match) => ({
  standard: `影${match[1]}备字〔${match[2]}〕第${match[3]}号`,
  valid: yearLooksValid(match[2], 2004) && Number(match[3]) > 0,
  fields: [
    { label: "影片类别", value: describeCode(match[1], FILM_FILING_TYPES) },
    { label: "备案年份", value: match[2] },
    { label: "年度立项序号", value: match[3] },
  ],
}));

register("co-produced-film-filing", /^影合立字((?:19|20)\d{2})第(\d{1,5})号?$/, (match) => ({
  standard: `影合立字〔${match[1]}〕第${match[2]}号`,
  valid: yearLooksValid(match[1], 2004) && Number(match[2]) > 0,
  fields: [
    { label: "备案类别", value: "中外合作摄制电影片" },
    { label: "备案年份", value: match[1] },
    { label: "年度立项序号", value: match[2] },
  ],
}));

register("film-public-screening-license", /^电审([故动纪科特合进虚])字((?:19|20)\d{2})第(\d{1,6})号?$/, (match) => ({
  standard: `电审${match[1]}字〔${match[2]}〕第${match[3]}号`,
  valid: yearLooksValid(match[2], 1949) && Number(match[3]) > 0,
  fields: [
    { label: "影片类别", value: describeCode(match[1], FILM_EXHIBITION_TYPES) },
    { label: "审查年份", value: match[2] },
    { label: "年度公映序号", value: match[3] },
  ],
}));

register("film-distribution-license", /^影证发字((?:19|20)\d{2})第(\d{1,5})号?$/, (match) => ({
  standard: `影证发字〔${match[1]}〕第${match[2]}号`,
  valid: yearLooksValid(match[1], 2004) && Number(match[2]) > 0,
  fields: [
    { label: "发证年份", value: match[1] },
    { label: "年度许可证序号", value: match[2] },
  ],
}));

register("film-sequence-identifier", /^\d{3}[0-9A-Z]\d{8}$/, async (match, value, context) => {
  if (!context.getFilmCodebooks) return null;
  const codebooks = await context.getFilmCodebooks();
  const countryCode = value.slice(0, 3);
  const formatCode = value[3];
  const sequence = value.slice(4, 8);
  const legacyYear = value.slice(8);
  const country = codebooks.countries.get(countryCode);
  if (!country || sequence === "0000") return null;

  if (/^(?:19|20)\d{2}$/.test(legacyYear)) {
    const format = codebooks.legacyFormats.get(formatCode);
    if (!format) return null;
    const valid = yearLooksValid(legacyYear, 1905);
    return {
      standard: value,
      valid,
      fields: [
        { label: "编码版本", value: "旧版结构（2024 年及以前）" },
        { label: "国家或地区代码", value: `${countryCode} - ${country}` },
        { label: "影片版本与类型代码", value: `${formatCode} - ${format}` },
        { label: "影片顺序号", value: sequence },
        { label: "影片年份", value: legacyYear },
      ],
      note: Number(legacyYear) >= 2025
        ? "该号码采用旧版结构；DY/T 10—2025 建议自 2025 年起使用新版影片排次号结构。"
        : "按 DY/T 10—2025 附录 G 的旧版影片排次号结构解读。",
    };
  }

  const version = codebooks.versions.get(formatCode);
  const filmTypeCode = value[8];
  const filmType = codebooks.types.get(filmTypeCode);
  const yearCode = value.slice(9);
  const filmYear = 2000 + Number(yearCode);
  if (!version || !filmType || filmYear < 2025) return null;
  return {
    standard: value,
    valid: true,
    fields: [
      { label: "编码版本", value: "新版结构（2025 年起使用）" },
      { label: "国家或地区代码", value: `${countryCode} - ${country}` },
      { label: "影片版本代码", value: `${formatCode} - ${version}` },
      { label: "影片顺序号", value: sequence },
      { label: "影片类型代码", value: `${filmTypeCode} - ${filmType}` },
      { label: "影片年份代码", value: `${yearCode} - ${filmYear} 年` },
    ],
    note: "按 DY/T 10—2025 附录 A 的新版影片排次号结构解读。",
  };
});

register("co-production-film-license", /^影合证字((?:19|20)\d{2})第(\d{1,5})号?$/, (match) => ({
  standard: `影合证字〔${match[1]}〕第${match[2]}号`,
  valid: yearLooksValid(match[1], 1979) && Number(match[2]) > 0,
  fields: [
    { label: "许可类别", value: "中外合作摄制电影片" },
    { label: "发证年份", value: match[1] },
    { label: "年度许可证序号", value: match[2] },
  ],
}));

register("unified-social-credit-identifier", /^([1-9ANY][1-59][0-9ABCDEFGHJKLMNPQRTUWXY]{16})$/, (match, value, context) => ({
  standard: match[1],
  standardLabel: "统一社会信用代码",
  valid: checkUnifiedSocialCredit(match[1]),
  fields: [
    { label: "登记管理部门", value: describeCode(match[1][0], USCC_DEPARTMENTS) },
    { label: "机构类别", value: describeCode(match[1].slice(0, 2), USCC_ORGANIZATION_TYPES) },
    { label: "登记管理机关行政区划", value: usccRegistrationRegionName(match[1].slice(2, 8), context) },
    { label: "主体标识码", value: `${match[1].slice(8, 16)}-${match[1][16]}` },
    { label: "主体标识码本体代码", value: match[1].slice(8, 16) },
    { label: "主体标识码校验码", value: match[1][16] },
    { label: "统一社会信用代码校验字符", value: match[1][17] },
  ],
}));

register("organization-identifier", /^([0-9A-Z]{8})([0-9X])$/, (match) => ({
  standard: `${match[1]}-${match[2]}`,
  standardLabel: "组织机构代码",
  valid: checkOrganizationCode(`${match[1]}${match[2]}`),
  fields: [
    { label: "本体代码", value: match[1] },
    { label: "校验码", value: match[2] },
  ],
}));

register("fixed-asset-project", /^(\d{2})(0[1-9]|1[0-2])(\d{6})(\d{2})(0[1-5]|1[1-5])(\d{5})(\d)$/, (match, value, context) => {
  const body = match.slice(1).join("").slice(0, -1);
  const fullYear = Number(match[1]) >= 90 ? `19${match[1]}` : `20${match[1]}`;
  const isCentral = match[3] === "000000";
  const region = isCentral ? "中央平台" : context.regions.lookupArea(match[3]).display;
  return {
    standard: `${match[1]}${match[2]}-${match[3]}-${match[4]}-${match[5]}-${match[6]}${match[7]}`,
    valid: yearLooksValid(fullYear, 2016) && FIXED_ASSET_DEPARTMENTS.has(match[4]) && checkMod1110(`${body}${match[7]}`),
    fields: [
      { label: "编码依据", value: "GB/T 40058—2021《全国固定资产投资项目代码编码规范》", wide: true },
      { label: "正式受理年月", value: `${fullYear}-${match[2]}` },
      { label: "赋码平台", value: isCentral ? "中央平台" : "地方平台" },
      { label: "赋码机关所属地区", value: region, wide: true },
      { label: "中央业务指导部门", value: describeCode(match[4], FIXED_ASSET_DEPARTMENTS), wide: true },
      { label: "项目类型", value: describeCode(match[5], PROJECT_TYPES) },
      { label: "随机码", value: match[6] },
      { label: "校验码", value: match[7] },
    ],
  };
});

register("fixed-asset-project", /^((?:19|20)\d{2})(\d{6})(\d{2})(\d{2})(\d{6})$/, async (match, value, context) => {
  const codebooks = context.getCodebooks ? await context.getCodebooks() : null;
  return {
    standard: `${match[1]}-${match[2]}-${match[3]}-${match[4]}-${match[5]}`,
    fields: [
      { label: "编码结构", value: "早期在线审批监管平台项目代码" },
      { label: "申报年份", value: match[1] },
      { label: "项目地区", value: context.regions.lookupArea(match[2]).display, wide: true },
      { label: "国民经济行业分类", value: `${match[3]} - ${codebooks?.industryDivisions.get(match[3]) ?? "未收录于本地行业代码表"}`, wide: true },
      { label: "项目类型", value: describeCode(match[4], PROJECT_TYPES) },
      { label: "唯一序号", value: match[5] },
    ],
    note: "该结构见于全国统一项目代码制度早期实施阶段；现行 GB/T 40058—2021 使用受理年月、中央业务指导部门、5 位随机码和校验码。",
  };
});

register("travel-agency-license", /^L([A-Z]{2,3})(CJ|WZ)?(\d{5})$/, (match) => {
  if (!TRAVEL_REGION_NAMES.has(match[1])) return null;
  return {
  standard: `L-${match[1]}${match[2] ? `-${match[2]}` : ""}${match[3]}`,
  fields: [
    { label: "许可地区", value: travelRegionName(match[1]) },
    { label: "业务类别", value: match[2] === "CJ" ? "CJ - 出境旅游业务" : match[2] === "WZ" ? "WZ - 外商投资旅行社" : "一般旅行社业务" },
    { label: "许可证序号", value: match[3] },
  ],
  };
});

const travelFilingPattern = /^L([A-Z]{2,3})(CJ|WZ)?(\d{5})([A-Z]{2,8})(\d{3})$/;
/** @param {RegExpMatchArray} match @param {"分社" | "服务网点"} kind */
function travelFilingDetails(match, kind) {
  if (!TRAVEL_REGION_NAMES.has(match[1])) return null;
  const parent = `L-${match[1]}${match[2] ? `-${match[2]}` : ""}${match[3]}`;
  return {
    standard: `${parent}-${match[4]}${match[5]}`,
    fields: [
      { label: "所属旅行社许可证编号", value: parent, wide: true },
      { label: "所属旅行社许可地区", value: travelRegionName(match[1]) },
      { label: "所属旅行社业务类别", value: match[2] === "CJ" ? "CJ - 出境旅游业务" : match[2] === "WZ" ? "WZ - 外商投资旅行社" : "一般旅行社业务" },
      { label: `${kind}设立城市代码`, value: match[4] },
      { label: `${kind}备案序号`, value: match[5] },
    ],
    note: "设立城市代码及具体编号细则由省级文化和旅游主管部门确定；本结果按国家旅游主管部门公布的可用结构解读。",
  };
}

register("travel-agency-branch", travelFilingPattern, (match) => travelFilingDetails(match, "分社"));
register("travel-agency-outlet", travelFilingPattern, (match) => travelFilingDetails(match, "服务网点"));

register("import-license", /^(\d{2})([0-9A-Z]{2})(\d{6})$/, (match) => ({
  standard: `${match[1]}-${match[2]}-${match[3]}`,
  fields: [{ label: "签发年份", value: `20${match[1]}` }, { label: "发证机构代码", value: match[2] }, { label: "系统顺序号", value: match[3] }],
  note: "发证机构代码应结合签发年度的商务部进出口许可证发证机构名录核对。",
}));

register("export-license", /^(\d{2})([0-9A-Z]{2})(\d{6})$/, (match) => ({
  standard: `${match[1]}-${match[2]}-${match[3]}`,
  fields: [{ label: "签发年份", value: `20${match[1]}` }, { label: "发证机构代码", value: match[2] }, { label: "系统顺序号", value: match[3] }],
  note: "发证机构代码应结合签发年度的商务部进出口许可证发证机构名录核对。",
}));

register("foreign-labor-license", /^L(\d{4})(\d{4})(\d{4})$/, (match, value, context) => ({
  standard: match[0], valid: yearLooksValid(match[2], 2004),
  fields: [
    { label: "证书类别标识", value: "L - 对外劳务合作经营资格证书", wide: true },
    { label: "发证地区", value: prefix4RegionName(match[1], context), wide: true },
    { label: "取得经营资格年份", value: match[2] },
    { label: "证书顺序号", value: match[3] },
  ],
  note: "证书编号按商务部《对外劳务合作经营资格证书管理办法》规定的 13 位结构解读。",
}));
/** @param {RegExpMatchArray} match @param {InterpreterContext} context */
function overseasCertificateDetails(match, context) {
  const authority = match[1] === "1000"
    ? "商务部"
    : `${provinceName(match[1].slice(0, 2), context)}省级商务主管部门`;
  return {
    standard: match[0],
    valid: yearLooksValid(match[2], 2009),
    fields: [
      { label: "颁证机关区位代码", value: `${match[1]} - ${authority}`, wide: true },
      { label: "颁证年度", value: match[2] },
      { label: "证书排列序号", value: match[3] },
    ],
  };
}

register("overseas-investment-certificate", /^(\d{4})((?:19|20)\d{2})(\d{5})$/, (match, value, context) => overseasCertificateDetails(match, context));
register("overseas-institution-certificate", /^(\d{4})((?:19|20)\d{2})(\d{5})$/, (match, value, context) => overseasCertificateDetails(match, context));

register("customs-declaration", /^(\d{4})((?:19|20)\d{2})([01])(\d{9})$/, (match) => ({
  standard: match[0],
  valid: yearLooksValid(match[2], 1990),
  fields: [{ label: "申报海关代码", value: match[1] }, { label: "申报年份", value: match[2] }, { label: "进出口标志", value: match[3] === "0" ? "0 - 出口" : "1 - 进口" }, { label: "顺序编号", value: match[4] }],
}));

register("customs-preentry", /^(\d{4})((?:19|20)\d{2})([01])(\d{9})$/, (match) => ({
  standard: match[0],
  valid: yearLooksValid(match[2], 1990),
  fields: [{ label: "预录入关区代码", value: match[1] }, { label: "预录入年份", value: match[2] }, { label: "进出口标志", value: match[3] === "0" ? "0 - 出口" : "1 - 进口" }, { label: "预录入顺序号", value: match[4] }],
  note: "海关编号与预录入编号在部分时期具有相同字符结构，需结合单据字段确认。",
}));

register("food-production-license", /^SC(\d{3})(\d{2})(\d{2})(\d{2})(\d{4})(\d)$/, (match, value, context) => ({
  standard: match[0],
  valid: FOOD_CATEGORIES.has(match[1]) && checkMod1110(match[0].slice(2)),
  fields: [{ label: "食品类别编码", value: describeCode(match[1], FOOD_CATEGORIES) }, { label: "行政区划", value: regionName(`${match[2]}${match[3]}${match[4]}`, context), wide: true }, { label: "顺序码", value: match[5] }, { label: "校验码", value: match[6] }],
}));
register("food-operation-license", /^JY(\d)(\d{2})(\d{2})(\d{2})(\d{6})(\d)$/, (match, value, context) => ({ standard: match[0], valid: FOOD_BUSINESS_TYPES.has(match[1]) && checkMod1110(match[0].slice(2)), fields: [{ label: "主体业态代码", value: describeCode(match[1], FOOD_BUSINESS_TYPES) }, { label: "行政区划", value: regionName(`${match[2]}${match[3]}${match[4]}`, context), wide: true }, { label: "顺序码", value: match[5] }, { label: "校验码", value: match[6] }] }));
register("prepackaged-food-filing", /^YB([12])(\d{2})(\d{2})(\d{2})(\d{6})(\d)$/, (match, value, context) => ({ standard: match[0], fields: [{ label: "业态类型代码", value: describeCode(match[1], PREPACKAGED_BUSINESS_TYPES) }, { label: "行政区划", value: regionName(`${match[2]}${match[3]}${match[4]}`, context), wide: true }, { label: "顺序码", value: match[5] }, { label: "校验码", value: match[6] }], note: "备案编号末位校验码的统一公开算法未随编号规则公布，应以备案机关赋值为准。" }));
register("trademark-registration", /^(?:TM|商标注册号)?(\d{7,9})号?$/, (match) => structured(match[1], "商标注册顺序号"));
register("foreigner-social-security", /^([A-Z]{3})(\d)([A-Z0-9]{1,14})$/, async (match, value, context) => {
  const country = await context.getCountry(match[1]);
  if (!country.known) return null;
  return { standard: match[0], fields: [{ label: "国家或地区代码", value: `${match[1]} - ${country.name}` }, { label: "预留位", value: match[2] === "0" ? "0 - 默认" : `${match[2]} - 特殊情况代码` }, { label: "有效证件号码", value: match[3] }], note: "有效证件号码应为护照号码，或 2004/2017 版外国人永久居留证件号码的第 4—15 位；号码不足 18 位时不补位。" };
});
register("foreigner-social-security", /^(9\d{16}[\dX])$/, async (match, value, context) => {
  const permanent = await inspectPermanentResident2023(match[1], context);
  const tone = permanent.hardFailure ? "invalid" : permanent.warning ? "warning" : "valid";
  const status = permanent.hardFailure
    ? "编码校验未通过"
    : permanent.warning
      ? "编码通过，申领地需核对"
      : "编码结构与校验通过";
  return {
    standard: match[1],
    valid: !permanent.hardFailure,
    tone,
    validLabel: status,
    invalidLabel: status,
    omitValidationField: true,
    fields: [
      { label: "编码依据", value: "2023 版外国人永久居留身份证号码", wide: true },
      ...permanent.fields,
    ],
    note: [
      "持 2023 版外国人永久居留身份证办理社会保险登记时，以该证件 18 位号码直接作为社会保障号码。",
      ...permanent.notes,
    ].filter(Boolean).join(" "),
  };
});
register("vocational-skill-certificate", new RegExp(`^([SY])(\\d{4})(${SKILL_EVALUATION_PROVINCE_PATTERN})(\\d{6})(\\d{2})([1-5])(\\d{6})$`), (match) => ({
  standard: match[0],
  valid: yearLooksValid(`20${match[5]}`, 2019) && match[7] !== "000000",
  fields: [
    { label: "评价机构类别", value: describeCode(match[1], SKILL_EVALUATOR_TYPES) },
    { label: "备案管理部门", value: match[2] === "0000" ? "省级人力资源社会保障部门" : "人力资源社会保障部", wide: true },
    { label: "评价机构代码", value: match[2] },
    { label: "评价机构（站点）所在地", value: SKILL_EVALUATION_PROVINCES.get(match[3]) ?? match[3], wide: true },
    { label: "评价机构（站点）序列码", value: match[4] },
    { label: "证书核发年份", value: `20${match[5]}` },
    { label: "职业技能等级", value: describeCode(match[6], SKILL_LEVELS) },
    { label: "证书序列码", value: match[7] },
  ],
}));

register("patent-document", /^(CN|ZL)?(\d{4})([12389])(\d{7})([\dX])$/, (match) => {
  const compact = `${match[2]}${match[3]}${match[4]}${match[5]}`;
  const prefix = match[1] ?? "";
  const formatted = `${match[2]}${match[3]}${match[4]}.${match[5]}`;
  return {
    standard: prefix === "ZL" ? `ZL${formatted}` : prefix === "CN" ? `CN ${formatted}` : formatted,
    valid: yearLooksValid(match[2], 2003) && checkPatentApplication(compact),
    fields: [
      { label: "号码类别", value: prefix === "ZL" ? "专利号（授权后）" : "专利申请号" },
      { label: "申请年份", value: match[2] },
      { label: "申请种类", value: describeCode(match[3], PATENT_TYPES) },
      { label: "申请流水号", value: match[4] },
      { label: "校验字符", value: match[5] },
    ],
  };
});

register("patent-document", /^CN(\d{7,12})([A-Z])([0-9]?)$/, (match) => ({
  standard: `CN${match[1]}${match[2]}${match[3]}`,
  fields: [{ label: "号码类别", value: "专利文献号（公布号或公告号）" }, { label: "国家代码", value: "CN - 中国" }, { label: "文献流水号", value: match[1] }, { label: "文献种类标识", value: describeCode(match[2], PATENT_DOCUMENT_TYPES) }, ...(match[3] ? [{ label: "修订标识", value: match[3] }] : [])],
}));

/** @param {string} authorityCode @param {InterpreterContext} context */
async function vehiclePlateProfileFields(authorityCode, context) {
  const profile = context.getVehiclePlateProfile
    ? await context.getVehiclePlateProfile(authorityCode)
    : null;
  if (!profile) return [];
  /** @type {Array<{ label: string, value: string, wide?: boolean }>} */
  const fields = [];
  if (profile.countyAreas.length > 0 || profile.scopeNote) {
    const countyNames = profile.countyAreas.map((item) => item.name).join("、");
    fields.push({
      label: "县级行政区使用范围",
      value: [countyNames, profile.scopeNote].filter(Boolean).join("；"),
      wide: true,
    });
  }
  if (profile.otherAuthorities.length > 0) {
    fields.push({
      label: "同一发牌机关其他号牌字头",
      value: profile.otherAuthorities.map((item) => `${item.code} - ${item.name}`).join("；"),
      wide: true,
    });
  }
  return fields;
}

register("vehicle-plate", new RegExp(`^([${PROVINCE_PATTERN}])([A-HJ-NP-Z])$`), async (match, value, context) => {
  const codebooks = context.getCodebooks ? await context.getCodebooks() : null;
  const authorityCode = `${match[1]}${match[2]}`;
  const authority = codebooks?.plateAuthorities.get(authorityCode);
  if (!authority) return null;
  return {
    standard: authorityCode,
    omitStandardField: true,
    fields: [
      { label: "号牌字头", value: authorityCode },
      { label: "签发省级地区", value: codebooks?.provinces.get(match[1]) ?? match[1] },
      { label: "发牌机关代号", value: vehiclePlateAuthorityLabel(match[1], match[2], authority) },
      ...await vehiclePlateProfileFields(authorityCode, context),
    ],
    note: "此结果解读号牌字头及通常使用范围，不包含用于识别具体车辆的号牌序号；增补、专用及历史号段以登记机关为准。",
  };
});

/** @param {string} raw */
function correctVehiclePlateSequence(raw) {
  return raw.replaceAll("I", "1").replaceAll("O", "0");
}

/** @param {string} raw */
function vehiclePlateCorrectionFields(raw) {
  const corrections = [raw.includes("I") ? "I → 1" : "", raw.includes("O") ? "O → 0" : ""].filter(Boolean);
  return corrections.length
    ? [{ label: "易混字符提示", value: `${corrections.join("；")}（仅限号牌序号）`, tone: /** @type {const} */ ("warning") }]
    : [];
}

/** @param {string} sequence @param {number[]} lengths */
function vehiclePlateSerialIsStandard(sequence, lengths) {
  if (!lengths.includes(sequence.length) || !/^[A-HJ-NP-Z0-9]+$/.test(sequence)) return false;
  return [...sequence].filter((character) => /[A-Z]/.test(character)).length <= 2;
}

/** @param {string} province @param {string} authority @param {InterpreterContext} context */
async function vehiclePlateAuthorityFields(province, authority, context) {
  const codebooks = context.getCodebooks ? await context.getCodebooks() : null;
  const authorityCode = `${province}${authority}`;
  const authorityName = codebooks?.plateAuthorities.get(authorityCode) ?? "本地号段表未收录；请核对新启用或专用号段";
  return [
    { label: "签发省级地区", value: codebooks?.provinces.get(province) ?? province },
    { label: "发牌机关代号", value: vehiclePlateAuthorityLabel(province, authority, authorityName) },
    ...await vehiclePlateProfileFields(authorityCode, context),
  ];
}

/** @param {string} sequence */
function describeNewEnergySequence(sequence) {
  const small = sequence.match(/^([A-HJ-NP-Z])(?:(\d{5})|([A-HJ-NP-Z])\d{4})$/);
  if (small) {
    const energy = vehiclePlateNewEnergyType(small[1]) || "具体能源类型需结合登记信息核对";
    return {
      category: "小型新能源汽车号牌",
      energy: `${small[1]} - ${energy}`,
      sequenceFormat: small[3] ? "能源类型字母＋扩展字母＋四位数字" : "能源类型字母＋五位数字",
    };
  }
  const large = sequence.match(/^(?:\d{5}|\d{4}([A-HJ-NP-Z]))([A-HJ-NP-Z])$/);
  if (large) {
    const energy = vehiclePlateNewEnergyType(large[2]) || "具体能源类型需结合登记信息核对";
    return {
      category: "大型新能源汽车号牌",
      energy: `${large[2]} - ${energy}`,
      sequenceFormat: large[1] ? "四位数字＋扩展字母＋能源类型字母" : "五位数字＋能源类型字母",
    };
  }
  return null;
}

register("vehicle-plate", /^(\d{3})([0-9IO]{3})使$/, (match) => {
  const sequence = correctVehiclePlateSequence(match[2]);
  return {
    standard: `${match[1]}·${sequence}使`,
    fields: [
      { label: "机动车号牌分类", value: "使馆汽车号牌" },
      { label: "签发范围", value: "北京市或天津市" },
      { label: "驻华外交机构编号", value: match[1] },
      { label: "号牌序号", value: sequence },
      ...vehiclePlateCorrectionFields(match[2]),
    ],
    note: "使馆汽车号牌不编入省级简称和发牌机关代号；三位驻华外交机构编号之后为三位数字序号及“使”字。",
  };
});

register("vehicle-plate", new RegExp(`^([${PROVINCE_PATTERN}])([0-9]{3})([0-9A-Z]{2})领$`), async (match, value, context) => {
  if (!isVehiclePlateConsulateProvince(match[1])) return null;
  const sequence = correctVehiclePlateSequence(match[3]);
  if (!/^\d[0-9A-HJ-NP-Z]$/.test(sequence)) return null;
  const codebooks = context.getCodebooks ? await context.getCodebooks() : null;
  return {
    standard: `${match[1]}${match[2]}·${sequence}领`,
    fields: [
      { label: "机动车号牌分类", value: "领馆汽车号牌" },
      { label: "签发省级地区", value: codebooks?.provinces.get(match[1]) ?? match[1] },
      { label: "驻华外交机构编号", value: match[2] },
      { label: "号牌序号", value: sequence },
      ...vehiclePlateCorrectionFields(match[3]),
    ],
    note: "领馆汽车号牌由签发省级简称、三位驻华外交机构编号、两位序号及“领”字组成，不另编发牌机关代号。",
  };
});

register("vehicle-plate", new RegExp(`^([${PROVINCE_PATTERN}])([A-HJ-NP-Z])([A-Z0-9]{6})$`), async (match, value, context) => {
  if (!isVehiclePlate2002Authority(match[1], match[2])) return null;
  const sequence = correctVehiclePlateSequence(match[3]);
  if (!/^(?:[A-HJ-NP-Z]{3}\d{3}|\d{3}[A-HJ-NP-Z]{3})$/.test(sequence)) return null;
  const separator = ["京", "津"].includes(match[1]) ? "-" : "·";
  return {
    standard: `${match[1]}${match[2]}·${sequence.slice(0, 3)}${separator}${sequence.slice(3)}`,
    fields: [
      { label: "机动车号牌分类", value: "2002式机动车号牌车辆" },
      ...await vehiclePlateAuthorityFields(match[1], match[2], context),
      { label: "号牌序号", value: `${sequence.slice(0, 3)}${separator}${sequence.slice(3)}` },
      ...vehiclePlateCorrectionFields(match[3]),
    ],
    note: "2002 式号牌仅兼容北京京 A、天津津 A、杭州浙 A、深圳粤 B 的试用格式；字符组为三个数字加三个字母或相反排列。",
  };
});

register("vehicle-plate", new RegExp(`^([${PROVINCE_PATTERN}])([A-HJ-NP-Z])([A-Z0-9]{4})警$`), async (match, value, context) => {
  const sequence = correctVehiclePlateSequence(match[3]);
  if (!vehiclePlateSerialIsStandard(sequence, [4])) return null;
  return {
    standard: `${match[1]}·${match[2]}${sequence}警`,
    standardLabel: "警用汽车号牌写法",
    alternateStandards: [{ label: "警用摩托车号牌写法", value: `${match[1]}${match[2]}·${sequence}警` }],
    fields: [
      { label: "机动车号牌分类", value: "警用汽车号牌或警用摩托车号牌" },
      ...await vehiclePlateAuthorityFields(match[1], match[2], context),
      { label: "号牌序号", value: sequence },
      { label: "专用汉字", value: "警 - 警用号牌" },
      ...vehiclePlateCorrectionFields(match[3]),
    ],
    note: "警用汽车与警用摩托车使用不同的中间点位置；若输入未带标点，仅凭字符本身不能区分车辆类别，因此同时列出两种标准写法。",
  };
});

register("vehicle-plate", new RegExp(`^([${PROVINCE_PATTERN}])([A-HJ-NP-Z])([A-Z0-9]{4,5})(学|挂|港|澳|试|超)$`), async (match, value, context) => {
  const sequence = correctVehiclePlateSequence(match[3]);
  if (!vehiclePlateSerialIsStandard(sequence, [4, 5])) return null;
  const suffix = match[4];
  if (["港", "澳"].includes(suffix) && (match[1] !== "粤" || match[2] !== "Z" || sequence.length !== 5)) return null;
  /** @type {Record<string, string>} */
  const categories = {
    学: "教练汽车号牌或教练摩托车号牌",
    挂: "挂车号牌",
    港: "香港特别行政区入出内地车辆号牌",
    澳: "澳门特别行政区入出内地车辆号牌",
    试: "临时行驶车号牌（试验车）",
    超: "临时行驶车号牌（特型车）",
  };
  return {
    standard: `${match[1]}${match[2]}·${sequence}${suffix}`,
    fields: [
      { label: "机动车号牌分类", value: categories[suffix] },
      ...await vehiclePlateAuthorityFields(match[1], match[2], context),
      { label: "号牌序号", value: sequence },
      { label: "专用汉字", value: suffix },
      ...vehiclePlateCorrectionFields(match[3]),
    ],
    note: "港、澳专用汉字仅接受粤 Z 港澳入出境车号牌；普通机动车号牌不设置号牌后缀。",
  };
});

register("vehicle-plate", new RegExp(`^([${PROVINCE_PATTERN}])([A-HJ-NP-Z])([A-Z0-9]{6})$`), async (match, value, context) => {
  const sequence = correctVehiclePlateSequence(match[3]);
  const description = describeNewEnergySequence(sequence);
  if (!description) return null;
  return {
    standard: `${match[1]}${match[2]}·${sequence}`,
    fields: [
      { label: "机动车号牌分类", value: description.category },
      ...await vehiclePlateAuthorityFields(match[1], match[2], context),
      { label: "新能源汽车能源类型", value: description.energy },
      { label: "号牌序号编排", value: description.sequenceFormat },
      { label: "号牌序号", value: sequence },
      ...vehiclePlateCorrectionFields(match[3]),
    ],
    note: "小型新能源汽车号牌的能源类型字母位于序号首位，第二位可再使用一位扩展字母；大型新能源汽车号牌的能源类型字母位于序号末位，倒数第二位可使用扩展字母。已知纯电动字母组包括 D/A/B/C/E 及 P/Q/R/S/T，非纯电动字母组包括 F/G/H/J/K 及 L/M/N；识别时不以本地已知字母组限制新能源号牌匹配。",
  };
});

register("vehicle-plate", new RegExp(`^([${PROVINCE_PATTERN}])([A-HJ-NP-Z])([A-Z0-9]{4,5})$`), async (match, value, context) => {
  const sequence = correctVehiclePlateSequence(match[3]);
  if (!vehiclePlateSerialIsStandard(sequence, [4, 5])) return null;
  return {
    standard: `${match[1]}${match[2]}·${sequence}`,
    fields: [
      { label: "机动车号牌分类", value: "普通汽车、摩托车、低速车、临时或拖拉机号牌（仅凭号码字符无法区分）" },
      ...await vehiclePlateAuthorityFields(match[1], match[2], context),
      { label: "号牌序号", value: sequence },
      ...vehiclePlateCorrectionFields(match[3]),
    ],
    note: "该号码没有专用汉字后缀；大型、小型、摩托车、低速车及部分临时号牌的类别还需结合号牌尺寸、颜色和登记资料判断。",
  };
});

register("vin", /^[A-HJ-NPR-Z0-9]{17}$/, (match, value) => ({
  standard: value,
  valid: checkVin(value),
  fields: [{ label: "世界制造厂识别代号（WMI）", value: value.slice(0, 3) }, { label: "制造地区代码", value: describeCode(value[0], VIN_REGIONS) }, { label: "车辆说明部分（VDS）", value: value.slice(3, 9) }, { label: "校验字符", value: value[8] }, { label: "车型年份代码", value: describeVinYear(value[9]) }, { label: "装配厂代码", value: `${value[10]} - 制造商自定义代码` }, { label: "生产顺序号", value: value.slice(11) }],
  note: "少数适用豁免或历史规则的车辆可能不使用第 9 位校验字符，应以车辆标牌和登记资料为准。",
}));

const RADIO_APPROVAL_DEVICE_TYPES = new Map([["C", "公众网移动通信设备"], ["F", "专用无线通信设备"], ["J", "无线接入设备"], ["G", "广播发射设备"], ["L", "雷达设备"], ["D", "导航设备"], ["W", "卫星通信设备"], ["Z", "其他设备"]]);
register("radio-model-approval", /^(?:CMIITID)?(\d{2})([CFJGLDWZ])(\d{2})([0-9A-HJ-NP-Z]{3})([0-9A-HJ-NP-Z]\d{3})(M)?$/, (match) => {
  const enterpriseValid = /\d/.test(match[4]);
  const region = match[3] === "99" ? "99 - 境外其他国家和地区" : `${match[3]} - ${lookupProvinceNumeric(`${match[3]}0000`)?.name ?? "未收录的注册地代码"}`;
  return {
    standard: `CMIIT ID: ${match[1]}${match[2]}${match[3]}${match[4]}${match[5]}${match[6] ? "（M）" : ""}`,
    valid: enterpriseValid && yearLooksValid(`20${match[1]}`, 2023) && (match[3] === "99" || Boolean(lookupProvinceNumeric(`${match[3]}0000`))),
    fields: [
      { label: "编码版本", value: "2023 年现行编码规则" },
      { label: "申请年份", value: `20${match[1]}` },
      { label: "设备类型", value: describeCode(match[2], RADIO_APPROVAL_DEVICE_TYPES), wide: true },
      { label: "申请企业注册地", value: region, wide: true },
      { label: "企业代码", value: match[4] },
      { label: "自主代码", value: match[5] },
      ...(match[6] ? [{ label: "设备附加标识", value: "M - 限制性非独立操作使用的无线电发射模块", wide: true }] : []),
    ],
  };
});
register("radio-model-approval", /^(?:CMIITID)?(\d{4})([A-Z])([A-Z])([0-9A-Z]{4,5})(M)?$/, (match) => ({ standard: `CMIIT ID: ${match[1]}${match[2]}${match[3]}${match[4]}${match[5] ? "（M）" : ""}`, valid: yearLooksValid(match[1], 1999), fields: [{ label: "编码版本", value: "2009 年版历史编码规则" }, { label: "核准年份", value: match[1] }, { label: "设备类型代码", value: match[2] }, { label: "产地标识", value: match[3] }, { label: "核准序号", value: match[4] }, ...(match[5] ? [{ label: "设备附加标识", value: "M - 限制性非独立操作使用的无线电发射模块", wide: true }] : [])] }));
register("network-access-mark", /^(?:NAL)?([0-9A-Z]{6})([0-9A-Z]{15})$/, (match) => ({
  standard: `${match[1]}${match[2]}`,
  fields: [
    { label: "型号编号", value: match[1] },
    { label: "标志唯一识别码", value: match[2] },
  ],
}));
register("telephone-number", /^(?:0086|86)?\d{2,12}$/, async (match, value, context) => {
  if (!context.getTelephoneArea || !context.getMobileNetwork || !context.getMobileHlr) return null;
  const internationalPrefix = value.startsWith("0086") ? "0086" : value.startsWith("86") ? "86" : "";
  const body = internationalPrefix ? value.slice(internationalPrefix.length) : value;
  const international = Boolean(internationalPrefix);

  if ([3, 7, 11].includes(body.length)) {
    const networkCode = body.slice(0, 3);
    const network = await context.getMobileNetwork(networkCode);
    if (network.known) {
      const hlr = body.length >= 7 ? await context.getMobileHlr(body.slice(0, 7)) : null;
      const standardBody = body.length === 3
        ? networkCode
        : body.length === 7
          ? `${networkCode} ${body.slice(3, 7)}`
          : `${networkCode} ${body.slice(3, 7)} ${body.slice(7)}`;
      return {
        title: "电话号码 – 移动电话号码",
        standard: standardBody,
        standardLabel: "电话号码（国内）",
        alternateStandards: [{ label: "电话号码（国际）", value: `+86 ${standardBody}` }],
        fields: [
          { label: "电话号码类别", value: "移动电话号码" },
          { label: "公众移动通信网网号", value: `${networkCode} - ${hlr?.known ? hlr.carrier : network.carrier}` },
          {
            label: "HLR识别号",
            value: body.length < 7
              ? "未输入（需号码前 7 位）"
              : hlr?.known
                ? `${body.slice(3, 7)} - ${hlr.region}`
                : `${body.slice(3, 7)} - 本地归属数据库未收录`,
            tone: body.length >= 7 && !hlr?.known ? "warning" : undefined,
          },
          { label: "用户号码", value: body.length === 11 ? body.slice(7) : "未输入" },
        ],
        note: "HLR 地区和运营商信息反映号码的原始规划归属；携号转网后，实际运营商可能与号码编码信息不同。",
      };
    }
  }

  const fixed = await parseFixedTelephone(body, international, context);
  if (!fixed) return null;
  return {
    title: "电话号码 – 固定电话号码",
    standard: fixed.domesticStandard,
    standardLabel: "电话号码（国内）",
    alternateStandards: [{ label: "电话号码（国际）", value: fixed.internationalStandard }],
    fields: [
      { label: "电话号码类别", value: "固定电话号码" },
      { label: "长途区号", value: `${fixed.area.code} - ${fixed.area.display}${fixed.area.retired ? "（区号撤销）" : ""}`, tone: fixed.area.retired ? "warning" : undefined },
      { label: "本地用户号码", value: fixed.subscriber || "未输入" },
    ],
    note: "长途区号按国内固定电话本地网解读；跨本地网拨号时使用国内长途冠码 0，国际格式不保留该冠码。",
  };
});
register("industrial-product-license", new RegExp(`^([${PROVINCE_PATTERN}])?XK(\\d{2})(\\d{3})(\\d{5})$`), (match) => ({ standard: `${match[1] ? `（${match[1]}）` : ""}XK${match[2]}-${match[3]}-${match[4]}`, fields: [{ label: "签发机关（市场监督管理部门）", value: match[1] ? administrativePrefixName(match[1]) : "总局" }, { label: "产品类别代码", value: `${match[2]} - 生产许可证产品目录代码（随目录版本调整）` }, { label: "产品品种代码", value: `${match[3]} - 该类别下的产品品种代码` }, { label: "企业许可顺序号", value: match[4] }] }));
register("special-equipment-identifier", /^(\d{4})(\d{2})([0-9A-Z]{3})(\d{4})(\d{6})(\d)$/, (match, value, context) => {
  const authority = match[2] === "10" ? "市场监管总局" : provinceName(match[2], context);
  return {
    standard: match[0],
    valid: yearLooksValid(match[4], 1900) && checkSpecialEquipmentCode(match[0]),
    validLabel: "编码结构与校验位通过",
    fields: [
      { label: "编码版本", value: "TSG 08—2026（20 位）" },
      { label: "设备基本代码", value: match[1] },
      { label: "设备类别", value: describeCode(match[1][0], SPECIAL_EQUIPMENT_TYPES) },
      { label: "制造许可审批机关", value: `${match[2]} - ${authority}`, wide: true },
      { label: "制造单位许可证顺序号", value: match[3] },
      { label: "制造年份", value: match[4] },
      { label: "制造顺序号", value: match[5] },
      { label: "校验位", value: match[6] },
    ],
  };
});
register("special-equipment-identifier", /^(\d{4})(\d{2})(\d{3})(\d{4})(\d{4})$/, (match, value, context) => {
  const authority = match[2] === "10" ? "市场监管总局" : provinceName(match[2], context);
  return {
    standard: match[0],
    valid: yearLooksValid(match[4], 1900),
    fields: [
      { label: "编码版本", value: "TSG 08—2017（17 位，无校验位）" },
      { label: "设备基本代码", value: match[1] },
      { label: "设备类别", value: describeCode(match[1][0], SPECIAL_EQUIPMENT_TYPES) },
      { label: "制造许可审批机关", value: `${match[2]} - ${authority}`, wide: true },
      { label: "制造单位许可证顺序号", value: match[3] },
      { label: "制造年份", value: match[4] },
      { label: "制造顺序号", value: match[5] },
    ],
  };
});
register("ship-identification", /^CN((?:18|19|20|21)\d{2})(\d{6})(\d)$/, (match) => ({
  standard: match[0],
  valid: yearLooksValid(match[1], 1800),
  fields: [
    { label: "国家代码", value: "CN - 中国" },
    { label: "安放龙骨年份", value: match[1] },
    { label: "船舶识别顺序号", value: match[2] },
    { label: "校验码", value: match[3] },
  ],
  note: "船舶识别号共 13 位；公开规则给出字段结构，校验码仍以主管机关业务系统赋值为准。",
}));
register("road-transport-certificate", new RegExp(`^(${PROVINCE_CODE_PATTERN}\\d{4})(\\d{6})$`), (match, value, context) => ({ standard: value, fields: [{ label: "发证行政区划", value: context.regions.lookupArea(match[1]).display }, { label: "道路运输证顺序号", value: match[2] }] }));

register("bookkeeping-license", /^DLJZ(\d{6})(\d{4})(\d{4})$/, (match, value, context) => ({
  standard: match[0], valid: yearLooksValid(match[2], 2016),
  fields: [
    { label: "发证地区", value: regionName(match[1], context), wide: true },
    { label: "发证年份", value: match[2] },
    { label: "发证顺序号", value: match[3] },
  ],
}));
register("fiscal-electronic-bill", /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{10})$/, (match, value, context) => {
  const regulator = match[1] === "00" ? "中央" : applicationRegionName(match[1], context);
  if (regulator === "未收录的行政区划" || Number(`20${match[4]}`) < 2017) return null;
  return {
    standard: `${match[1]}${match[2]}${match[3]}${match[4]} ${match[5]}`,
    fields: [
      { label: "票据监管机构所属行政区", value: regulator, wide: true },
      { label: "财政电子票据分类编码", value: match[2] },
      { label: "财政电子票据种类编码", value: match[3] },
      { label: "票据赋码年份", value: `20${match[4]}` },
      { label: "财政电子票据号码", value: match[5], wide: true },
    ],
  };
});
register("financial-institution-identifier", /^([A-HJ-NP-Z1-9])(\d)(\d{4})([A-Z0-9]{2})(\d{5})(\d)$/, async (match, value, context) => {
  const classification = `${match[1]}${match[2]}`;
  const primary = FINANCIAL_PRIMARY_TYPES.get(match[1]) ?? "预留一级分类";
  const secondary = FINANCIAL_SECONDARY_TYPES.get(classification) ?? "预留二级分类";
  const domesticRegion = /^\d{2}$/.test(match[4]);
  const overseas = !domesticRegion && context.getCountryAlpha2 ? await context.getCountryAlpha2(match[4]) : null;
  const region = domesticRegion
    ? applicationRegionName(match[4], context)
    : overseas?.known ? `${match[4]} - ${overseas.name}` : `${match[4]} - 未知国家或地区代码`;
  const validRegion = domesticRegion ? MAINLAND_PROVINCE_PREFIXES.has(match[4]) : Boolean(overseas?.known ?? true);
  const validRange = match[3] !== "0000" && match[5] !== "00000" && validRegion;
  return {
    standard: match[0],
    valid: validRange && checkFinancialInstitutionCode(match[0]),
    fields: [
      { label: "金融机构一级分类", value: `${match[1]} - ${primary}` },
      { label: "金融机构二级分类", value: `${match[2]} - ${secondary}` },
      { label: "金融机构三级分码", value: `${match[3]} - 同一二级分类下的法人或境外机构编码` },
      { label: "地区代码类型", value: domesticRegion ? "境内" : "境外（含港澳台地区）" },
      { label: "机构所在地区", value: region },
      { label: "顺序码", value: match[5] },
      { label: "校验码", value: match[6] },
    ],
    note: "按中国人民银行《金融机构编码规范》的 6 段、14 位结构和 Luhn Mod-10 校验规则解读。",
  };
});
register("counterfeit-currency-seizure-receipt", /^假币收缴凭证(?:编号)?([0-9A-Z\u3400-\u9fff]{1,48})号?$/, (match) => ({ standard: `假币收缴凭证编号 ${removeFinalHao(match[1])}`, fields: [{ label: "办理机构编定的编号", value: removeFinalHao(match[1]), wide: true }], note: "公开表式未规定 JBSJ 等全国统一英文前缀或可离线核验的统一编号算法。" }));
register("fake-rmb-confiscation-receipt", /^假人民币没收收据(?:编号)?([0-9A-Z\u3400-\u9fff]{1,48})号?$/, (match) => ({ standard: `假人民币没收收据编号 ${removeFinalHao(match[1])}`, fields: [{ label: "中国人民银行分支机构编定的编号", value: removeFinalHao(match[1]), wide: true }], note: "公开表式未规定 JBRM 等全国统一英文前缀或可离线核验的统一编号算法。" }));
register("currency-authentication-application", /^货币真伪鉴定申请书(?:编号)?([0-9A-Z\u3400-\u9fff]{1,48})号?$/, (match) => ({ standard: `货币真伪鉴定申请书编号 ${removeFinalHao(match[1])}`, fields: [{ label: "受理机构编定的编号", value: removeFinalHao(match[1]), wide: true }], note: "公开表式未规定 JDSQ 等全国统一英文前缀或可离线核验的统一编号算法。" }));
register("currency-authentication-certificate", /^货币真伪鉴定书(?:编号)?([0-9A-Z\u3400-\u9fff]{1,48})号?$/, (match) => ({ standard: `货币真伪鉴定书编号 ${removeFinalHao(match[1])}`, fields: [{ label: "鉴定机构编定的编号", value: removeFinalHao(match[1]), wide: true }], note: "公开表式未规定 JDS 等全国统一英文前缀或可离线核验的统一编号算法。" }));
register("digital-invoice-number", /^(\d{2})(\d{2})(\d)(\d{15})$/, (match, value, context) => {
  const region = applicationRegionName(match[2], context);
  if (region === "未收录的行政区划" || Number(`20${match[1]}`) < 2021) return null;
  return {
    standard: match[0],
    fields: [
      { label: "开票年份", value: `20${match[1]}` },
      { label: "省级税务局区域", value: region, wide: true },
      { label: "开具渠道代码", value: match[3] },
      { label: "顺序编码", value: match[4], wide: true },
    ],
  };
});
const invoiceIndustryNames = {
  national: new Map([["1", "工业"], ["2", "商业"], ["3", "加工修理修配业"], ["4", "收购业"], ["5", "水电业"], ["6", "其他"]]),
  local: new Map([["0", "其他"], ["1", "交通运输业"], ["2", "建筑业"], ["3", "金融保险业"], ["4", "邮电通信业"], ["5", "文化体育业"], ["6", "娱乐业"], ["7", "服务业"], ["8", "转让无形资产"], ["9", "销售不动产"]]),
};
const vatInvoiceTypes = new Map([
  ["04", "增值税普通发票（折叠票，二联）"], ["05", "增值税普通发票（折叠票，五联）"],
  ["06", "增值税普通发票（卷票，57 mm）"], ["07", "增值税普通发票（卷票，76 mm）"],
  ["13", "增值税电子专用发票"],
]);
register("invoice-code", /^([12])(\d{4})(\d{2})(\d)(\d{4})$/, (match, value, context) => ({
  standard: match[0], valid: yearLooksValid(`20${match[3]}`, 2004),
  fields: [
    { label: "发票代码结构", value: "12 位普通发票分类代码", wide: true },
    { label: "税务机关", value: match[1] === "1" ? "省级税务机关" : "原地方税务局（历史代码）", wide: true },
    { label: "税务地区", value: prefix4RegionName(match[2], context), wide: true },
    { label: "印制年份", value: `20${match[3]}` },
    { label: "行业代码", value: describeCode(match[4], match[1] === "2" ? invoiceIndustryNames.local : invoiceIndustryNames.national) },
    { label: "细化发票种类代码", value: match[5] },
  ],
}));
register("invoice-code", /^0((?!0000)\d{4})(\d{2})((?!000)\d{3})(\d{2})$/, (match, value, context) => ({
  standard: match[0], valid: yearLooksValid(`20${match[2]}`, 2017),
  fields: [
    { label: "发票代码结构", value: "12 位增值税发票代码", wide: true },
    { label: "税务地区", value: prefix4RegionName(match[1], context), wide: true },
    { label: "印制年份", value: `20${match[2]}` },
    { label: "印制批次", value: match[3] },
    { label: "票种与规格", value: describeCode(match[4], vatInvoiceTypes, "由税务机关确定的票种或规格"), wide: true },
  ],
}));
register("invoice-code", /^(\d{4})(\d{2})([1-9])([1-4])(\d)([0-4])$/, (match, value, context) => ({
  standard: match[0], valid: yearLooksValid(`19${match[2]}`, 1995) || yearLooksValid(`20${match[2]}`, 2000),
  fields: [
    { label: "发票代码结构", value: "10 位增值税发票代码（历史结构）", wide: true },
    { label: "税务地区", value: prefix4RegionName(match[1], context), wide: true },
    { label: "制版年份代码", value: match[2] },
    { label: "印制批次", value: match[3] },
    { label: "文字版本", value: describeCode(match[4], new Map([["1", "中文"], ["2", "中英文"], ["3", "藏汉文"], ["4", "维汉文"]])) },
    { label: "发票联次", value: `${match[5]} - ${match[5]} 联` },
    { label: "金额版本", value: describeCode(match[6], new Map([["0", "电脑版"], ["1", "万元版"], ["2", "十万元版"], ["3", "百万元版"], ["4", "千万元版"]])) },
  ],
}));

register("court-case-number", new RegExp(`^(\\d{4})(最高法|(?:${COURT_PREFIX_PATTERN})(?:\\d+)?|[兵军](?:\\d+)?)([\\u3400-\\u9fff]{1,5})(\\d+)号?$`), async (match, value, context) => {
  if (!context.getCourt) return null;
  const codeParts = match[2].match(/^([^\d]+)(\d*)$/u);
  const courtPrefix = codeParts?.[1] === "最高法" || codeParts?.[1] === "兵" || codeParts?.[1] === "军"
    ? codeParts[1]
    : COURT_PREFIX_TO_OFFICIAL.get(codeParts?.[1] ?? "");
  if (!courtPrefix) return null;
  const numericCode = codeParts?.[2] ?? "";
  const courtCode = `${courtPrefix}${numericCode}`;
  const court = await context.getCourt(courtCode);
  const codeFitsRules = courtNumericCodeFitsRules(numericCode);
  const yearIsValid = yearLooksValid(match[1], 1949);
  const sequenceFitsRules = !/^0+$/.test(match[4])
    && (match[3] !== "刑核" || /^[1-9]\d{7}$/.test(match[4]));
  const sequence = match[4].replace(/^0+(?=\d)/, "");
  return {
    standard: `（${match[1]}）${courtCode}${match[3]}${sequence}号`,
    valid: yearIsValid && codeFitsRules && sequenceFitsRules,
    validLabel: court ? "本地法院名录匹配" : "法院代字编码结构符合",
    invalidLabel: !codeFitsRules ? "法院代字数字代码超出规则"
      : !sequenceFitsRules ? "案件序号不符合编码规则" : undefined,
    fields: [
      { label: "收案年度", value: match[1] },
      {
        label: "案件承办法院",
        value: court?.name ?? (codeFitsRules
          ? `${courtCode}（本地法院名录未收录）`
          : `${courtCode}（数字代码不符合最高人民法院制定的法院代字编码规则）`),
        tone: codeFitsRules ? undefined : /** @type {const} */ ("invalid"),
      },
      { label: "案件类型", value: `${match[3]} - ${COURT_CASE_TYPE_NAMES.get(match[3]) ?? "本地案件类型表未收录"}` },
      { label: "案件序号", value: sequence },
    ],
  };
});
register("notarial-certificate", new RegExp(`^(\\d{4})([${PROVINCE_PATTERN}])([\\u3400-\\u9fff]{1,11})证字第?(\\d+)号?$`), (match) => ({
  standard: `（${match[1]}）${match[2]}${match[3]}证字第${match[4]}号`,
  valid: yearLooksValid(match[1], 1949) && Number(match[4]) > 0,
  fields: [
    { label: "出证年度", value: match[1] },
    { label: "公证机构所在省级行政区", value: administrativePrefixName(match[2]), wide: true },
    { label: "所在地简称与公证机构字号", value: match[3], wide: true },
    { label: "公证书顺序号", value: match[4] },
  ],
}));
register("legal-professional-qualification", /^([ABC])(\d{4})(\d{4})(\d{6})$/, (match, value, context) => ({
  standard: match[0], valid: yearLooksValid(match[2], 2002),
  fields: [
    { label: "证书类别", value: describeCode(match[1], LEGAL_QUALIFICATION_TYPES) },
    { label: "授予年份", value: match[2] },
    { label: "申请地（省、地级行政区）", value: prefix4RegionName(match[3], context), wide: true },
    { label: "证书顺序号", value: match[4] },
  ],

}));
/**
 * @param {{ numeric: string, abbreviation: string, name: string, alpha: string }} province
 * @param {string} standard
 * @param {string} note
 * @returns {RuleDetails}
 */
function provinceAdministrativeDivisionDetails(province, standard, note) {
  return {
    standard,
    omitStandardField: true,
    fields: [
      { label: "行政区划名称", value: province.name },
      { label: "行政区划层级", value: "省级" },
      { label: "数字代码", value: province.numeric },
      { label: "字母代码", value: `CN-${province.alpha}` },
      { label: "中文简称", value: province.abbreviation },
    ],
    note,
  };
}

register("administrative-division-code", /^(?:\d{2}|\d{4}|\d{6})$/, (match, value, context) => {
  const fullCode = value.length === 2 ? `${value}0000` : value.length === 4 ? `${value}00` : value;
  if (value.length === 2 || fullCode.endsWith("0000")) {
    const province = lookupProvinceNumeric(fullCode);
    return province
      ? provinceAdministrativeDivisionDetails(province, value, "已匹配省级行政区划代码表。")
      : null;
  }
  let area = context.regions.lookupArea(fullCode);
  if (!area.known && value.length === 4) {
    const provinceCode = `${value.slice(0, 2)}0000`;
    const prefecture = context.regions.listPrefectures(provinceCode).find((item) => item.code === fullCode);
    const province = lookupProvinceNumeric(provinceCode);
    if (prefecture && province) area = { known: true, code: fullCode, display: `${province.name} / ${prefecture.name}`, historical: false, note: "" };
  }
  if (!area.known) return null;
  return {
    standard: value,
    omitStandardField: true,
    fields: [
      { label: "行政区划名称", value: area.display },
      { label: "行政区划层级", value: value.length === 4 || fullCode.endsWith("00") ? "地级" : "县级" },
      { label: "数字代码", value: fullCode },
      { label: "代码状态", value: area.historical ? "历史行政区划代码" : "现行行政区划代码" },
    ],
    note: area.note || "已匹配行政区划代码表。",
  };
});

register("administrative-division-code", /^(?:CN)?[A-Z]{2,3}$/, (match, value) => {
  const province = lookupProvinceAlpha(value);
  return province
    ? provinceAdministrativeDivisionDetails(province, `CN-${province.alpha}`, "已匹配省级行政区划字母代码。")
    : null;
});

register("administrative-division-code", /^[\u3400-\u9fff]{1,10}$/, (match, value) => {
  const province = lookupProvinceChineseName(value);
  return province
    ? provinceAdministrativeDivisionDetails(province, province.numeric, "已匹配省级行政区名称或中文简称。")
    : null;
});

const realEstatePattern = new RegExp(`^(${PROVINCE_CODE_PATTERN}\\d{4})(\\d{3})(\\d{3})([A-Z0-9]{2})([A-Z0-9]{5})([A-Z0-9])([A-Z0-9]{8})$`);
register("real-estate-unit", realEstatePattern, (match, value, context) => ({
  standard: `${match[1]} ${match[2]} ${match[3]} ${match[4]}${match[5]} ${match[6]}${match[7]}`,
  fields: [{ label: "县级行政区划", value: context.regions.lookupArea(match[1]).display }, { label: "地籍区", value: match[2] }, { label: "地籍子区", value: match[3] }, { label: "宗地（宗海）特征码", value: describeCode(match[4], LAND_PARCEL_TYPES) }, { label: "宗地（宗海）顺序号", value: match[5] }, { label: "定着物特征码", value: describeCode(match[6], ATTACHMENT_TYPES) }, { label: "定着物单元号", value: match[7] }],
}));
register("natural-resource-unit", /^(\d{6})([1-4])(\d{2})(\d{6})$/, (match, value, context) => {
  const crossProvince = match[1] === "860000";
  const area = crossProvince ? null : context.regions.lookupArea(match[1]);
  if (!crossProvince && !area?.known) return null;
  return {
    standard: match[0],
    fields: [
      { label: "登记单元所在行政区划", value: crossProvince ? "跨省级行政区划（860000）" : area?.display ?? match[1], wide: true },
      { label: "首次登记机构级别", value: describeCode(match[2], new Map([["1", "国家级"], ["2", "省级"], ["3", "地级"], ["4", "县级"]])) },
      { label: "自然资源类型", value: describeCode(match[3], NATURAL_RESOURCE_TYPES), wide: true },
      { label: "登记单元顺序号", value: match[4] },
    ],
  };
});
register("exploration-license", /^T(\d{6})((?:19|20)\d{2})(0[1-9]|1[0-2])([1-8])(0)([1-6])(\d{7})$/, (match, value, context) => ({
  standard: match[0],
  valid: yearLooksValid(match[2], 1986),
  fields: [
    { label: "许可证类型", value: "勘查许可证" },
    { label: "发证机关", value: mineralRightsAuthorityName(match[1], context), wide: true },
    { label: "发证年月", value: `${match[2]} 年 ${match[3]} 月` },
    { label: "矿产分类", value: describeCode(match[4], MINERAL_CATEGORIES), wide: true },
    { label: "共伴生类型", value: "0 - 勘查许可证固定代码" },
    { label: "出让方式", value: describeCode(match[6], EXPLORATION_TRANSFER_METHODS), wide: true },
    { label: "顺序码", value: match[7] },
  ],
}));
register("mining-license", /^C(\d{6})((?:19|20)\d{2})(0[1-9]|1[0-2])([1-8])([1-3])([1-6])(\d{7})$/, (match, value, context) => ({
  standard: match[0],
  valid: yearLooksValid(match[2], 1986),
  fields: [
    { label: "许可证类型", value: "采矿许可证" },
    { label: "发证机关", value: mineralRightsAuthorityName(match[1], context), wide: true },
    { label: "发证年月", value: `${match[2]} 年 ${match[3]} 月` },
    { label: "矿产分类", value: describeCode(match[4], MINERAL_CATEGORIES), wide: true },
    { label: "共伴生类型", value: describeCode(match[5], MINING_ASSOCIATION_TYPES), wide: true },
    { label: "出让方式", value: describeCode(match[6], MINING_TRANSFER_METHODS), wide: true },
    { label: "顺序码", value: match[7] },
  ],
}));

register("pollutant-unit", new RegExp(`^([159Y][1239]${USCC_BODY}{16})$`), (match, value, context) => ({ standard: match[1], valid: checkUnifiedSocialCredit(match[1]), fields: [{ label: "编码类别", value: "A 类排污单位代码（采用统一社会信用代码）" }, { label: "登记管理机关行政区划码", value: usccRegistrationRegionName(match[1].slice(2, 8), context) }] }));
register("pollutant-unit", /^HB(\d{6})([1-5])000((?!00000)\d{5})([A-HJ-NP-Z])$/, (match, value, context) => ({
  standard: `hb${match[1]}${match[2]}000${match[3]}${match[4].toLowerCase()}`,
  fields: [
    { label: "编码类别", value: "B 类排污单位代码（未采用统一社会信用代码）", wide: true },
    { label: "排污单位所在地", value: regionName(match[1], context), wide: true },
    { label: "赋码机构级别", value: describeCode(match[2], new Map([["1", "国家级"], ["2", "省级"], ["3", "市级"], ["4", "区县级"], ["5", "新疆生产建设兵团"]])) },
    { label: "数字顺序码", value: match[3] },
    { label: "字母顺序码", value: match[4].toLowerCase() },
  ],
}));
const stationaryPattern = new RegExp(`^([159Y][1239]${USCC_BODY}{16})((?!000)\\d{3})([LP])$`);
register("stationary-source", stationaryPattern, (match, value, context) => ({ standard: match[0], valid: checkUnifiedSocialCredit(match[1]), fields: [{ label: "排污单位代码", value: match[1] }, { label: "登记管理机关行政区划码", value: usccRegistrationRegionName(match[1].slice(2, 8), context) }, { label: "固定场所顺序码", value: match[2] }, { label: "赋码机关特别标识", value: match[3] === "P" ? "P - 国家赋码" : "L - 省、市、区县级赋码" }] }));
register("pollutant-discharge-license", stationaryPattern, (match, value, context) => ({ standard: match[0], valid: checkUnifiedSocialCredit(match[1]), fields: [{ label: "责任单位代码", value: match[1] }, { label: "登记管理机关行政区划码", value: usccRegistrationRegionName(match[1].slice(2, 8), context) }, { label: "固定场所顺序码", value: match[2] }, { label: "赋码机关特别标识", value: match[3] === "P" ? "P - 国家赋码" : "L - 省、市、区县级赋码" }] }));
register("production-facility", new RegExp(`^([159Y][1239]${USCC_BODY}{16}(?!000)\\d{3}[LP])MF((?!0000)\\d{4})$`), (match, value, context) => ({ standard: `${match[1]}-MF-${match[2]}`, valid: checkUnifiedSocialCredit(match[1].slice(0, 18)), fields: [{ label: "固定污染源代码", value: match[1] }, { label: "登记管理机关行政区划码", value: usccRegistrationRegionName(match[1].slice(2, 8), context) }, { label: "设施标识", value: "MF - 生产设施" }, { label: "设施流水号", value: match[2] }] }));
register("pollution-treatment-facility", new RegExp(`^([159Y][1239]${USCC_BODY}{16}(?!000)\\d{3}[LP])T([AWNS])((?!000)\\d{3})$`), (match, value, context) => ({ standard: `${match[1]}-T${match[2]}-${match[3]}`, valid: checkUnifiedSocialCredit(match[1].slice(0, 18)), fields: [{ label: "固定污染源代码", value: match[1] }, { label: "登记管理机关行政区划码", value: usccRegistrationRegionName(match[1].slice(2, 8), context) }, { label: "环境要素", value: describeCode(match[2], new Map([["A", "废气"], ["W", "废水"], ["N", "噪声"], ["S", "固体废物"]])) }, { label: "治理设施流水号", value: match[3] }] }));
register("discharge-outlet", new RegExp(`^([159Y][1239]${USCC_BODY}{16}(?!000)\\d{3}[LP])D([AW])((?!000)\\d{3})$`), (match, value, context) => ({ standard: `${match[1]}-D${match[2]}-${match[3]}`, valid: checkUnifiedSocialCredit(match[1].slice(0, 18)), fields: [{ label: "固定污染源代码", value: match[1] }, { label: "登记管理机关行政区划码", value: usccRegistrationRegionName(match[1].slice(2, 8), context) }, { label: "环境要素", value: match[2] === "A" ? "A - 废气" : "W - 废水" }, { label: "排放口流水号", value: match[3] }] }));
register("radioactive-source", /^([0-9]{2}|[A-Z]{2})(\d{2}|NN)([0-9A-Z]{2})(\d{5})([1-5N])$/, async (match, value, context) => {
  const domestic = /^\d{2}$/.test(match[1]);
  const country = !domestic && match[1] !== "ZZ" && context.getCountryAlpha2 ? await context.getCountryAlpha2(match[1]) : null;
  const origin = domestic
    ? `${match[1]} - ${RADIOACTIVE_DOMESTIC_PRODUCERS.get(match[1]) ?? "主管部门分配的国内生产单位代码"}`
    : match[1] === "ZZ"
      ? "ZZ - 国外生产，国家或地区不清楚"
      : country?.known ? `${match[1]} - ${country.name}` : `${match[1]} - 国家或地区代码未收录`;
  return {
    standard: match[0],
    fields: [
      { label: domestic ? "国内生产单位" : "生产国家或地区", value: origin, wide: true },
      { label: "出厂年份", value: match[2] === "NN" ? "NN - 2005 年以前出厂且年份不清楚" : `20${match[2]}` },
      { label: "核素", value: describeCode(match[3], RADIOACTIVE_NUCLIDES, "主管部门分配的核素代码") },
      { label: "产品序列号", value: match[4] },
      { label: "出厂时放射源类别", value: describeCode(match[5], RADIOACTIVE_SOURCE_CATEGORIES) },
    ],
    note: "放射源编码按生产单位或生产国、出厂年份、核素、产品序列号和出厂时类别五段解读。",
  };
});
register("water-taking-license", new RegExp(`^([ABCD])(${PROVINCE_CODE_PATTERN}\\d{4})([SG])((?:19|20)\\d{2})(\\d{4,})$`), (match, value, context) => ({
  standard: match[0],
  valid: yearLooksValid(match[4], 1988),
  fields: [
    { label: "发证机关级别", value: describeCode(match[1], new Map([["A", "国家级（流域管理机构）"], ["B", "省级"], ["C", "市级"], ["D", "区县级"]])) },
    { label: "发证机关所在地", value: regionName(match[2], context), wide: true },
    { label: "主水源类型", value: match[3] === "S" ? "S - 地表水" : "G - 地下水" },
    { label: "首次发证年份", value: match[4] },
    { label: "发证顺序号", value: match[5] },
  ],
  note: "编号在延续换证或主体信息变更时保持不变；顺序号超过 4 位时可直接加位。",
}));
register("river-sand-mining-license", /^河道采砂许可证(?:编号)?([0-9A-Z\u3400-\u9fff]{1,48})号?$/, (match) => ({ standard: `河道采砂许可证编号 ${removeFinalHao(match[1])}`, fields: [{ label: "许可机关编定的证照编号", value: removeFinalHao(match[1]), wide: true }], note: "SL/T 816.2—2025 规范电子证照数据项；未检得可统一离线核验的全国编号算法，因而不推断内部字段。" }));
register("construction-permit", new RegExp(`^(${PROVINCE_CODE_PATTERN}\\d{4})(\\d{8})(\\d{2})(0[12])$`), (match, value, context) => {
  const issueDate = parseFullDate(match[2], { minYear: 1999 });
  return {
    standard: match[0],
    valid: issueDate.valid,
    fields: [
      { label: "发证机关所在地", value: regionName(match[1], context), wide: true },
      { label: "发证日期", value: issueDate.value, future: issueDate.future },
      { label: "同日发证序号", value: match[3] },
      { label: "工程分类", value: match[4] === "01" ? "01 - 房屋建筑工程" : "02 - 市政基础设施工程", wide: true },
    ],
    note: "工程分类代码 01、02 为国家统一基础代码；省级住房城乡建设主管部门可在统一规则下扩展。",
  };
});
register("class-one-constructor", new RegExp(`^([${PROVINCE_PATTERN}])(1)(${PROVINCE_CODE_PATTERN})((?:19|20)\\d{2})((?:19|20)\\d{2})(\\d{5})$`), (match) => {
  const province = lookupProvinceNumeric(`${match[3]}0000`);
  const provinceMatches = province?.abbreviation === match[1] || province?.aliases.includes(match[1]);
  return {
    standard: `${match[1]}${match[2]}${match[3]}${match[4]}${match[5]}-${match[6]}`,
    valid: Boolean(provinceMatches) && yearLooksValid(match[4], 2003) && yearLooksValid(match[5], 2003),
    fields: [
      { label: "初始注册省级行政区", value: province?.name ?? "未收录的省级行政区", wide: true },
      { label: "注册建造师级别", value: `${match[2]} - 一级建造师` },
      { label: "资格证书取得年份", value: match[4] },
      { label: "初始注册年份", value: match[5] },
      { label: "注册序号", value: match[6] },
    ],
  };
});
register("class-one-constructor", new RegExp(`^([${PROVINCE_PATTERN}])(1)(${PROVINCE_CODE_PATTERN})(\\d{2})(\\d{2})(\\d{5})$`), (match) => {
  const province = lookupProvinceNumeric(`${match[3]}0000`);
  const provinceMatches = province?.abbreviation === match[1] || province?.aliases.includes(match[1]);
  const qualificationYear = `20${match[4]}`;
  const registrationYear = `20${match[5]}`;
  return {
    standard: match[0],
    valid: Boolean(provinceMatches) && yearLooksValid(qualificationYear, 2003) && yearLooksValid(registrationYear, 2003),
    fields: [
      { label: "编码版本", value: "早期注册编号结构（2 位年份）" },
      { label: "初始注册省级行政区", value: province?.name ?? "未收录的省级行政区", wide: true },
      { label: "注册建造师级别", value: `${match[2]} - 一级建造师` },
      { label: "资格证书取得年份", value: qualificationYear },
      { label: "初始注册年份", value: registrationYear },
      { label: "注册序号", value: match[6] },
    ],
  };
});
register("survey-design-engineer", /^(S2|AY|CN|CS|CD|DF|DG|AS|AG|AD|S|F|B|K|L|N|E)(\d{4})(\d{2,3})(\d{5})$/, (match) => {
  const regionValid = match[3] === "440" ? match[1] === "S2" : match[3].length === 2 && MAINLAND_PROVINCE_PREFIXES.has(match[3]);
  return {
    standard: match[0],
    valid: regionValid && yearLooksValid(match[2], 1997),
    fields: [
      { label: "注册专业类别", value: describeCode(match[1], SURVEY_DESIGN_PROFESSIONS), wide: true },
      { label: "初次批准注册年份", value: match[2] },
      { label: "注册地区", value: match[3] === "440" ? "440 - 深圳市（二级注册结构工程师）" : `${match[3]} - ${lookupProvinceNumeric(`${match[3]}0000`)?.name ?? "未收录的省级行政区"}`, wide: true },
      { label: "注册顺序号", value: match[4] },
    ],
    note: ["B", "AS", "AG", "AD", "K", "L", "N", "E"].includes(match[1]) ? "该专业代码列入 C 0252—2021 编码表，但标准标注为暂不启用。" : undefined,
  };
});
register("construction-safety-license", new RegExp(`^([${PROVINCE_PATTERN}])JZ安许证字(\\d{4})(\\d{6})号?$`), (match) => ({
  standard: `（${match[1]}）JZ安许证字〔${match[2]}〕${match[3]}号`,
  valid: yearLooksValid(match[2], 2004),
  fields: [{ label: "发证省级行政区", value: administrativePrefixName(match[1]), wide: true }, { label: "发证年份", value: match[2] }, { label: "发证顺序号", value: match[3] }],
}));
register("construction-special-operation", new RegExp(`^([${PROVINCE_PATTERN}])([A-Z])(\\d{2})(\\d{4})(\\d{6})$`), (match) => {
  if (!CONSTRUCTION_SPECIAL_OPERATIONS.has(match[3])) return null;
  return {
    standard: match[0],
    valid: yearLooksValid(match[4], 2008),
    fields: [
      { label: "发证省级行政区", value: administrativePrefixName(match[1]), wide: true },
      { label: "发证城市代码", value: match[2] },
      { label: "操作类别", value: describeCode(match[3], CONSTRUCTION_SPECIAL_OPERATIONS), wide: true },
      { label: "发证年份", value: match[4] },
      { label: "证书顺序号", value: match[5] },
    ],
  };
});
register("construction-safety-personnel", new RegExp(`^([${PROVINCE_PATTERN}])建安(A|B|C[123])(\\d{4})(\\d{7})号?$`), (match) => ({
  standard: `${match[1]}建安${match[2]}（${match[3]}）${match[4]}号`,
  valid: yearLooksValid(match[3], 2004),
  fields: [{ label: "发证省级行政区", value: administrativePrefixName(match[1]), wide: true }, { label: "人员类别", value: describeCode(match[2], CONSTRUCTION_SAFETY_PEOPLE), wide: true }, { label: "发证年份", value: match[3] }, { label: "证书顺序号", value: match[4] }],
}));
register("supervision-engineer", /^(2[2-9]|[3-9]\d)(10)((?!000000)\d{6})$/, (match) => ({
  standard: match[0],
  valid: true,
  fields: [
    { label: "发证年份", value: `20${match[1]}` },
    { label: "注册机关", value: `${match[2]} - 中华人民共和国水利部` },
    { label: "证书核发顺序号", value: match[3] },
  ],
  note: "编号结构依据 C 0303—2022 附录 A.1；结构符合不代表证书真实或当前有效。",
}));

register("seed-license", /^([A-G]{1,7})([\u3400-\u9fff]{1,16})农种许字((?:19|20)\d{2})第?(\d{4})号?$/, (match) => {
  const types = [...match[1]];
  if (new Set(types).size !== types.length) return null;
  return {
    standard: `${match[1]}（${match[2]}）农种许字（${match[3]}）第${match[4]}号`,
    valid: yearLooksValid(match[3], 2016),
    fields: [
      { label: "生产经营类型", value: types.map((code) => describeCode(code, SEED_BUSINESS_TYPES)).join("；"), wide: true },
      { label: "发证机关所在地简称", value: match[2] === "农" ? "农 - 农业农村部" : match[2], wide: true },
      { label: "首次发证年份", value: match[3] },
      { label: "发证顺序号", value: match[4] },
    ],
    note: "编号结构依据现行《农作物种子生产经营许可管理办法》第十七条。",
  };
});
register("pesticide-production-license", new RegExp(`^农药生许([${PROVINCE_PATTERN}])(\\d{4})号?$`), (match) => ({
  standard: `农药生许（${match[1]}）${match[2]}号`,
  fields: [
    { label: "发证省级行政区", value: administrativePrefixName(match[1]), wide: true },
    { label: "发证顺序号", value: match[2] },
  ],
}));
register("pesticide-operation-license", new RegExp(`^农药经许([${PROVINCE_PATTERN}])(\\d{6})([12])(\\d{4})号?$`), (match, value, context) => {
  const expectedProvince = provinceAbbreviationForAreaCode(match[2]);
  if (!expectedProvince || expectedProvince !== match[1]) return null;
  return {
    standard: `农药经许（${match[1]}）${match[2]}${match[3]}${match[4]}号`,
    fields: [
      { label: "发证机关所在地", value: regionName(match[2], context), wide: true },
      { label: "经营类别", value: match[3] === "1" ? "1 - 经营所有农药" : "2 - 经营限制使用农药以外的农药", wide: true },
      { label: "发证顺序号", value: match[4] },
    ],
  };
});
register("veterinary-drug-approval", /^(兽药(?:字|添字|生字|原字|临字))(\d{2})(\d{3})(\d{4})号?$/, (match) => {
  const province = VETERINARY_PROVINCES.get(match[2]);
  return {
    standard: `${match[1]}${match[2]}${match[3]}${removeFinalHao(match[4])}`,
    valid: Boolean(province),
    fields: [
      { label: "批准文号类别", value: describeCode(match[1], VETERINARY_APPROVAL_TYPES) },
      { label: "生产企业所在省级行政区", value: `${match[2]} - ${province ?? "未收录的地区代码"}`, wide: true },
      { label: "生产企业编号", value: match[3] },
      { label: "产品品种编号", value: match[4] },
    ],
  };
});
register("veterinary-drug-approval", /^(兽药(?:字|添字|生字|原字|临字))((?:19|20)\d{2})(\d{2})(\d{3})(\d{4})号?$/, (match) => {
  const province = VETERINARY_PROVINCES.get(match[3]);
  return {
    standard: `${match[1]}（${match[2]}）${match[3]}${match[4]}${removeFinalHao(match[5])}`,
    valid: yearLooksValid(match[2], 1988) && Boolean(province),
    fields: [
      { label: "编码版本", value: "带批准年份的历史结构" },
      { label: "批准文号类别", value: describeCode(match[1], VETERINARY_APPROVAL_TYPES) },
      { label: "批准年份", value: match[2] },
      { label: "生产企业所在省级行政区", value: `${match[3]} - ${province ?? "未收录的地区代码"}`, wide: true },
      { label: "生产企业编号", value: match[4] },
      { label: "产品品种编号", value: match[5] },
    ],
  };
});
register("agricultural-driver-file", new RegExp(`^(${PROVINCE_CODE_PATTERN}\\d{4})(\\d{6})$`), (match, value, context) => ({ standard: value, fields: [{ label: "档案管理行政区划", value: context.regions.lookupArea(match[1]).display }, { label: "农业机械驾驶档案顺序号", value: match[2] }] }));
register("organic-product-certificate", /^((?:F\d{2,3}|\d{3,4}))(OP)(\d{2})(\d{5})(\d{2})?$/, (match) => {
  const year = `20${match[3]}`;
  const child = match[5] ? `-${match[5]}` : "";
  return {
    standard: `${match[1]}-${match[2]}-${match[3]}-${match[4]}${child}`,
    valid: yearLooksValid(year, 2005),
    fields: [
      { label: "认证机构类型", value: match[1].startsWith("F") ? "境外认证机构" : "境内认证机构" },
      { label: "认证机构批准号顺序码", value: match[1] },
      { label: "认证类别", value: "OP - 有机产品认证" },
      { label: "认证年份", value: year },
      { label: "认证证书顺序号", value: match[4] },
      ...(match[5] ? [{ label: "子证书顺序号", value: match[5] }] : []),
    ],
  };
});
register("organic-product-mark", /^(\d{4})(\d{2})(\d{12})$/, (match) => {
  if (Number(`20${match[2]}`) < 2005) return null;
  return {
    standard: match[0],
    fields: [
      { label: "认证机构代码", value: match[1] },
      { label: "认证标志印制年份", value: `20${match[2]}` },
      { label: "认证标志随机码", value: match[3], wide: true },
    ],
    note: "18 位编码用于有机产品认证标志追溯。",
  };
});

register("health-organization", /^([0-9A-Z]{8})([0-9X])(\d{6})(\d{2})([A-HJ-Z]\d{3})([129])$/, (match, value, context) => {
  const organizationCode = `${match[1]}${match[2]}`;
  const management = new Map([["1", "非营利性医疗机构"], ["2", "营利性医疗机构"], ["9", "其他卫生机构"]]);
  const category = HEALTH_ORGANIZATION_FINAL_MAP.get(match[5]);
  return {
    standard: `${match[1]}-${match[2]} ${match[3]} ${match[4]} ${match[5]} ${match[6]}`,
    valid: checkOrganizationCode(organizationCode) && Boolean(category),
    fields: [
      { label: "组织机构代码", value: `${match[1]}-${match[2]}`, wide: true },
      { label: "组织机构代码类型", value: match[1].startsWith("PDY") ? "卫生行政部门赋予的非独立法人机构内部代码" : "法人或其他组织机构代码", wide: true },
      { label: "机构所在行政区划", value: regionName(match[3], context), wide: true },
      { label: "机构登记注册类型代码", value: match[4] },
      { label: "卫生机构（组织）大类", value: category ? `${category.largeCode} - ${category.largeName}` : `${match[5][0]} - 未收录大类`, wide: true, tone: category ? undefined : "invalid" },
      { label: "卫生机构（组织）中类", value: category ? `${category.middleCode} - ${category.middleName}` : `${match[5].slice(0, 2)} - 未收录中类`, wide: true, tone: category ? undefined : "invalid" },
      { label: "卫生机构（组织）小类", value: category ? `${category.code} - ${category.name}` : `${match[5]} - 未收录小类`, wide: true, tone: category ? undefined : "invalid" },
      { label: "机构分类管理", value: `${match[6]} - ${management.get(match[6])}` },
      { label: "组织机构代码校验码", value: match[2] },
    ],
    note: "按 WS 218—2002 的 9+6+2+4+1 分段结构解读。",
  };
});
register("physician-qualification", /^(\d{4})(\d{2})([1-4X])([1-4])(\d{15}|\d{17}[\dX])$/, async (match, value, context) => {
  const identityNumber = match[5];
  const identity = identityNumber.length === 18
    ? await interpretCitizen18(identityNumber, context)
    : await interpretCitizen15(identityNumber, context);
  const valid = yearLooksValid(match[1], 1999) && identity.tone !== "invalid";
  return {
    standard: match[0],
    valid,
    tone: valid ? identity.tone : "invalid",
    fields: [
      { label: "资格取得年份", value: match[1] },
      { label: "省级地区代码", value: provinceName(match[2], context) },
      { label: "医师级别代码", value: describeCode(match[3], PHYSICIAN_LEVELS) },
      { label: "医师类别代码", value: describeCode(match[4], PHYSICIAN_CATEGORIES) },
      { label: "公民身份号码", value: identityNumber, wide: true },
      ...identity.fields.map((field) => ({
        ...field,
        label: field.label === "行政区划" ? "身份号码行政区划" : field.label,
      })),
    ],
    note: identity.notes.filter(Boolean).join(" "),
  };
});
register("physician-practice", new RegExp(`^([125])(10|20|30|4[0-9])(${PROVINCE_CODE_PATTERN}\\d{4})(\\d{6})$`), (match, value, context) => {
  const category = PHYSICIAN_PRACTICE_CATEGORIES.get(match[2]);
  if (!category || (match[1] === "5" && !match[2].startsWith("4"))) return null;
  return {
    standard: match[0],
    fields: [
      { label: "执业级别", value: describeCode(match[1], PHYSICIAN_PRACTICE_LEVELS) },
      { label: "执业类别", value: `${match[2]} - ${category}`, wide: true },
      { label: "执业注册机关所在地", value: regionName(match[3], context), wide: true },
      { label: "证书流水码", value: match[4] },
    ],
  };
});
register("nurse-practice", /^(\d{4})(\d{2})(\d{6})$/, (match, value, context) => ({
  standard: match[0], valid: yearLooksValid(match[1], 1994),
  fields: [
    { label: "首次注册年份", value: match[1] },
    { label: "首次注册省级行政区", value: provinceName(match[2], context), wide: true },
    { label: "执业证书顺序号", value: match[3] },
  ],
}));
register("disinfection-production-license", new RegExp(`^([${PROVINCE_PATTERN}])卫消证字(\\d{4})第?(\\d{4})号?$`), (match) => ({
  standard: `（${match[1]}）卫消证字（${match[2]}）第${match[3]}号`,
  valid: yearLooksValid(match[2], 1990),
  fields: [{ label: "发证省级行政区", value: administrativePrefixName(match[1]), wide: true }, { label: "发证年份", value: match[2] }, { label: "许可顺序号", value: match[3] }],
}));
register("drinking-water-product-approval", new RegExp(`^([${PROVINCE_PATTERN}])卫水(进)?字(\\d{4})第?(\\d{4})号?$`), (match) => ({
  standard: `（${match[1]}）卫水${match[2] ?? ""}字（${match[3]}）第${match[4]}号`,
  valid: yearLooksValid(match[3], 1990),
  fields: [{ label: "产品来源", value: match[2] ? "进口产品" : "国产产品" }, { label: "许可省级行政区", value: administrativePrefixName(match[1]), wide: true }, { label: "批准年份", value: match[3] }, { label: "批件顺序号", value: match[4] }],
}));
register("drinking-water-product-approval", /^卫水(进)?字(\d{4})第?(\d{4})号?$/, (match) => ({
  standard: `卫水${match[1] ?? ""}字（${match[2]}）第${match[3]}号`,
  valid: yearLooksValid(match[2], 1990),
  fields: [{ label: "编码版本", value: "原卫生部批准文号" }, { label: "产品来源", value: match[1] ? "进口产品" : "国产产品" }, { label: "批准年份", value: match[2] }, { label: "批件顺序号", value: match[3] }],
}));
register("drug-approval", /^国药准字([HZS])([CJ]?)(\d{4})(\d{4})$/, (match) => ({
  standard: `国药准字${match[1]}${match[2]}${match[3]}${match[4]}`,
  valid: yearLooksValid(match[3], 1985),
  fields: [
    { label: "药品来源", value: match[2] === "C" ? "香港特别行政区、澳门特别行政区或台湾地区生产" : match[2] === "J" ? "境外生产" : "境内生产", wide: true },
    { label: "药品类别", value: describeCode(match[1], new Map([["H", "化学药"], ["Z", "中药"], ["S", "生物制品"]])) },
    { label: "批准年份", value: match[3] },
    { label: "批准顺序号", value: match[4] },
  ],
}));
register("drug-approval", /^国药准字([BFJ])(\d{4})(\d{4})$/, (match) => ({ standard: `国药准字${match[1]}${match[2]}${match[3]}`, valid: yearLooksValid(match[2], 1985), fields: [{ label: "编码版本", value: "历史批准文号类别" }, { label: "药品类别代码", value: describeCode(match[1], DRUG_TYPES) }, { label: "批准年份", value: match[2] }, { label: "批准顺序号", value: match[3] }] }));
register("medical-device-registration", new RegExp(`^([国${PROVINCE_PATTERN}])械注(准|进|许)(\\d{4})([23])(\\d{2})(\\d{4})$`), (match) => {
  const domesticPrefixValid = match[2] === "准" && ((match[1] === "国" && match[4] === "3") || (match[1] !== "国" && match[4] === "2"));
  const importedPrefixValid = ["进", "许"].includes(match[2]) && match[1] === "国";
  const combinationValid = domesticPrefixValid || importedPrefixValid;
  return {
    standard: `${match[1]}械注${match[2]}${match[3]}${match[4]}${match[5]}${match[6]}`,
    valid: combinationValid && yearLooksValid(match[3], 2014),
    fields: [
      { label: "产品来源", value: describeCode(match[2], MEDICAL_DEVICE_FORMS), wide: true },
      { label: "注册审批机关", value: match[1] === "国" ? "国家药品监督管理部门" : administrativePrefixName(match[1]), wide: true },
      { label: "首次注册年份", value: match[3] },
      { label: "管理类别", value: `${match[4]} - 第 ${match[4]} 类医疗器械` },
      { label: "产品分类编码", value: `${match[5]} - 医疗器械分类目录代码` },
      { label: "注册顺序号", value: match[6] },
    ],
  };
});
register("class-one-medical-device-filing", /^([国\u3400-\u9fff]{1,6})械备(\d{4})(\d{4})号?$/, (match) => ({
  standard: `${match[1]}械备${match[2]}${match[3]}号`,
  valid: yearLooksValid(match[2], 2014),
  fields: [
    { label: "产品来源", value: match[1] === "国" ? "进口及港澳台第一类医疗器械" : "境内第一类医疗器械", wide: true },
    { label: "备案部门所在地简称", value: match[1] === "国" ? "国 - 国家药品监督管理部门" : match[1], wide: true },
    { label: "备案年份", value: match[2] },
    { label: "备案顺序号", value: match[3] },
  ],
}));
register("medical-device-production-license", new RegExp(`^([${PROVINCE_PATTERN}])药监械生产许(\\d{4})(\\d{4})号?$`), (match) => ({
  standard: `${match[1]}药监械生产许${match[2]}${match[3]}号`,
  valid: yearLooksValid(match[2], 2014),
  fields: [{ label: "发证省级行政区", value: administrativePrefixName(match[1]), wide: true }, { label: "发证年份", value: match[2] }, { label: "许可顺序号", value: match[3] }],
}));
register("class-one-medical-device-production-filing", /^([\u3400-\u9fff]{1,6})药监械生产备(\d{4})(\d{4})号?$/, (match) => ({
  standard: `${match[1]}药监械生产备${match[2]}${match[3]}号`,
  valid: yearLooksValid(match[2], 2014),
  fields: [{ label: "备案部门所在地简称", value: match[1], wide: true }, { label: "备案年份", value: match[2] }, { label: "备案顺序号", value: match[3] }],
}));
register("cosmetics-production-license", new RegExp(`^([${PROVINCE_PATTERN}])妆(\\d{4})(\\d{4})$`), (match) => ({ standard: `${match[1]}妆${match[2]}${match[3]}`, valid: yearLooksValid(match[2], 2016), fields: [{ label: "审批省级行政区", value: administrativePrefixName(match[1]) }, { label: "发证年份", value: match[2] }, { label: "许可顺序号", value: match[3] }] }));

register("safety-production-license", new RegExp(`^([国${PROVINCE_PATTERN}])(MK|FM|WH|SY)安许证(\\d{4})(\\d{1,4})号?$`), (match) => ({
  standard: `（${match[1]}）${match[2]}安许证〔${match[3]}〕${match[4]}号`,
  valid: yearLooksValid(match[3], 2002),
  fields: [
    { label: "发证机关", value: administrativePrefixName(match[1]), wide: true },
    { label: "许可业务类别", value: describeCode(match[2], SAFETY_INDUSTRY_TYPES), wide: true },
    { label: "发证年份", value: match[3] },
    { label: "许可顺序号", value: match[4] },
  ],
}));
register("safety-production-license", new RegExp(`^([${PROVINCE_PATTERN}])YH安许证字(\\d{4})(\\d{2})(\\d{4})号?$`), (match) => {
  const productCode = Number(match[3]);
  if (productCode < 1 || productCode > 31) return null;
  return {
    standard: `（${match[1]}）YH安许证字〔${match[2]}〕${match[3]}${match[4]}号`,
    valid: yearLooksValid(match[2], 2002),
    fields: [
      { label: "发证机关", value: administrativePrefixName(match[1]), wide: true },
      { label: "许可业务类别", value: "YH - 烟花爆竹生产", wide: true },
      { label: "发证年份", value: match[2] },
      { label: "许可产品类型代码", value: `${match[3]} - 烟花爆竹许可产品组合代码`, wide: true },
      { label: "许可顺序号", value: match[4] },
    ],
  };
});
register("registered-safety-engineer", /^(\d{2})(\d{2})(\d{7})$/, (match) => {
  const institution = REGISTERED_SAFETY_INSTITUTIONS.get(match[1]);
  if (!institution) return null;
  return {
    standard: match[0],
    fields: [
      { label: "注册机构", value: `${match[1]} - ${institution}`, wide: true },
      { label: "注册年份", value: `20${match[2]}` },
      { label: "注册顺序号", value: match[3] },
    ],
  };
});
register("special-operation-archive", /^([A-Z][0-9A-Z]{6})(\d{2})(3)(\d{2})(\d{6})$/, (match) => ({
  standard: match[0],
  fields: [
    { label: "签发机关单位编码", value: match[1], wide: true },
    { label: "分表编码", value: match[2] === "99" ? "99 - 无居民身份证" : `${match[2]} - 居民身份证号码前两位` },
    { label: "人员类型编码", value: "3 - 特种作业人员" },
    { label: "核发年份", value: `20${match[4]}` },
    { label: "核发顺序编码", value: match[5] },
  ],
  note: "档案编码不编入具体作业类别；作业项目以证书记载为准。",
}));
register("safety-knowledge-archive", /^([A-Z][0-9A-Z]{6})(\d{2})([12])(\d{2})(\d{6})$/, (match) => ({
  standard: match[0],
  fields: [
    { label: "签发机关单位编码", value: match[1] },
    { label: "分表编码", value: match[2] === "99" ? "99 - 无居民身份证" : match[2] },
    { label: "人员类型编码", value: match[3] === "1" ? "1 - 主要负责人" : "2 - 安全生产管理人员" },
    { label: "颁证年份编码", value: match[4] },
    { label: "颁证顺序编码", value: match[5] },
  ],
}));
register("hazardous-chemicals-operation-license", /^(\d{6})(1)(3)(\d{4})(\d{5})$/, (match, value, context) => ({
  standard: match[0], valid: yearLooksValid(match[4], 2021), fields: [
    { label: "发证机关所在地", value: regionName(match[1], context), wide: true },
    { label: "许可证类型代码", value: "1 - 危险化学品经营许可证" },
    { label: "发证单位层级代码", value: "3 - 设区的市级或县级发证机关", wide: true },
    { label: "发证年份", value: match[4] },
    { label: "发证顺序号", value: match[5] },
  ],
}));
register("hazardous-chemicals-use-license", new RegExp(`^([${PROVINCE_PATTERN}])([\\u3400-\\u9fff]{1,4})危化使字(\\d{4})(\\d{6})$`), (match) => ({
  standard: `${match[1]}${match[2]}危化使字〔${match[3]}〕${match[4]}`,
  valid: yearLooksValid(match[3], 2022),
  fields: [
    { label: "发证省级行政区", value: administrativePrefixName(match[1]), wide: true },
    { label: "发证机关地区简称", value: match[2] },
    { label: "发证年份", value: match[3] },
    { label: "发证顺序号", value: match[4] },
  ],
}));
register("hazardous-chemicals-registration", /^(\d{4})(\d{2})(\d{5})$/, (match, value, context) => {
  const region = prefix4RegionName(match[1], context);
  if (region === "未收录的行政区划") return null;
  return { standard: match[0], fields: [
    { label: "持证主体所在地", value: region, wide: true },
    { label: "发证年份", value: `20${match[2]}` },
    { label: "发证顺序号", value: match[3] },
  ] };
});
register("fireworks-wholesale-license", new RegExp(`^([${PROVINCE_PATTERN}])PF(\\d{4})(\\d{5})$`), (match) => ({
  standard: `（${match[1]}）PF〔${match[2]}〕${match[3]}`, valid: yearLooksValid(match[2], 2022), fields: [
    { label: "发证省级行政区", value: administrativePrefixName(match[1]), wide: true },
    { label: "经营类型", value: "PF - 烟花爆竹经营（批发）" },
    { label: "颁证年份", value: match[2] },
    { label: "颁证顺序号", value: match[3] },
  ],
}));
register("fireworks-retail-license", new RegExp(`^([${PROVINCE_PATTERN}])LS(\\d{4})(\\d{5})$`), (match) => ({
  standard: `（${match[1]}）LS〔${match[2]}〕${match[3]}`, valid: yearLooksValid(match[2], 2022), fields: [
    { label: "发证省级行政区", value: administrativePrefixName(match[1]), wide: true },
    { label: "经营类型", value: "LS - 烟花爆竹经营（零售）" },
    { label: "颁证年份", value: match[2] },
    { label: "颁证顺序号", value: match[3] },
  ],
}));
/** @param {RegExpExecArray} match @param {InterpreterContext} context */
function buildPrecursorDetails(match, context) {
  const province = provinceAbbreviationForAreaCode(match[3]);
  const month = Number(match[5]);
  if (!province || province !== match[1] || month < 1 || month > 12) return null;
  return {
    standard: `（${match[1]}）${match[2]}${match[3]}${match[4]}${match[5]}${match[6]}`,
    valid: yearLooksValid(`20${match[4]}`, 2021),
    fields: [
      { label: "业务类别", value: describeCode(match[2], PRECURSOR_CATEGORIES), wide: true },
      { label: "发证或备案机关所在地", value: regionName(match[3], context), wide: true },
      { label: "颁证年月", value: `20${match[4]}-${match[5]}` },
      { label: "证书顺序号", value: match[6] },
    ],
  };
}
register("precursor-production-license", new RegExp(`^([${PROVINCE_PATTERN}])(1S)(\\d{6})(\\d{2})(\\d{2})(\\d{5})$`), (match, value, context) => buildPrecursorDetails(match, context));
register("precursor-operation-license", new RegExp(`^([${PROVINCE_PATTERN}])(1J)(\\d{6})(\\d{2})(\\d{2})(\\d{5})$`), (match, value, context) => buildPrecursorDetails(match, context));
register("precursor-production-filing", new RegExp(`^([${PROVINCE_PATTERN}])([23]S)(\\d{6})(\\d{2})(\\d{2})(\\d{5})$`), (match, value, context) => buildPrecursorDetails(match, context));
register("precursor-operation-filing", new RegExp(`^([${PROVINCE_PATTERN}])([23]J)(\\d{6})(\\d{2})(\\d{2})(\\d{5})$`), (match, value, context) => buildPrecursorDetails(match, context));
register("safety-assessment-qualification", new RegExp(`^APJ([${PROVINCE_PATTERN}])(煤)?(\\d{3})$`), (match) => ({
  standard: `APJ-（${match[1]}${match[2] ? "·煤" : ""}）-${match[3]}`,
  fields: [
    { label: "发证机关所在地", value: administrativePrefixName(match[1]), wide: true },
    { label: "发证机关类别", value: match[2] ? "省级煤矿安全生产监督管理部门" : "省级应急管理厅（局）", wide: true },
    { label: "资质顺序号", value: match[3] },
  ],
}));
register("safety-testing-qualification", new RegExp(`^([${PROVINCE_PATTERN}])(应急|煤监)(\\d{2})(\\d{2})$`), (match) => ({
  standard: match[0], valid: yearLooksValid(`20${match[3]}`, 2019), fields: [
    { label: "发证机关所在地", value: administrativePrefixName(match[1]), wide: true },
    { label: "发证机关类别", value: match[2] === "应急" ? "省级应急管理厅（局）" : "省级煤矿安全生产监督管理部门", wide: true },
    { label: "发证年份", value: `20${match[3]}` },
    { label: "资质顺序号", value: match[4] },
  ],
}));
register("fire-engineer-registration", new RegExp(`^([12])(${PROVINCE_CODE_PATTERN})(\\d{2})(\\d{6})$`), (match, value, context) => ({
  standard: match[0], valid: yearLooksValid(`20${match[3]}`, 2021), fields: [
    { label: "注册级别", value: match[1] === "1" ? "1 - 一级注册消防工程师" : "2 - 二级注册消防工程师", wide: true },
    { label: "注册省级行政区", value: applicationRegionName(match[2], context), wide: true },
    { label: "注册年份", value: `20${match[3]}` },
    { label: "注册顺序号", value: match[4] },
  ],
}));

const GENERIC_TYPE_IDS = BUSINESS_CATEGORIES.flatMap((category) => category.items).filter((item) => !item.custom).map((item) => item.id);

/**
 * @param {string} value 已移除标点和空白的比较值
 * @param {InterpreterContext} context
 * @param {string} [typeId] 指定时仅运行该类型，避免触发其他类型的数据载入。
 * @returns {Promise<Interpretation[]>}
 */
export async function interpretGeneralNumbers(value, context, typeId) {
  /** @type {Interpretation[]} */
  const results = [];
  for (const id of typeId ? [typeId] : GENERIC_TYPE_IDS) {
    const rules = RULES.get(id) ?? [];
    for (const rule of rules) {
      const match = rule.pattern.exec(value);
      if (!match) continue;
      const details = await rule.build(match, value, context);
      if (!details) continue;
      const hasValidation = typeof details.valid === "boolean";
      const isChecksum = CHECKSUM_TYPE_IDS.has(id);
      const tone = details.tone ?? (hasValidation ? (details.valid ? "valid" : "invalid") : "warning");
      const status = hasValidation
        ? details.valid
          ? details.validLabel ?? (isChecksum ? "编码结构与校验通过" : "编码结构符合")
          : details.invalidLabel ?? (isChecksum ? "编码校验未通过" : "编码结构未通过")
        : "格式符合";
      const fields = /** @type {Array<{ label: string, value: string, tone?: "valid" | "invalid" | "warning", wide?: boolean }>} */ ([
        ...(details.omitStandardField ? [] : [{ label: details.standardLabel ?? "标准写法", value: details.standard }]),
        ...(details.alternateStandards ?? []),
        ...(details.fields ?? []),
      ]);
      if (hasValidation && !details.omitValidationField) {
        fields.push({ label: isChecksum ? "校验结果" : "结构检查", value: details.valid ? "通过" : "未通过", tone });
      }
      results.push({
        normalized: details.standard,
        typeId: id,
        catalogId: id,
        title: details.title ?? NUMBER_TYPE_NAMES.get(id) ?? id,
        tone,
        status,
        fields,
        notes: [
          details.note ?? (hasValidation ? "校验结论仅表示号码结构自洽，不能证明证照真实或当前有效。" : "该号码没有可离线核验的公开校验位；请通过主管机关渠道核验证照真伪与状态。"),
        ],
      });
      break;
    }
  }
  return results;
}

export const REGISTERED_GENERIC_TYPE_IDS = new Set(RULES.keys());
