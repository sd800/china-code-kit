import { NUMBER_TYPE_NAMES } from "./catalog.js";
import { GENERATOR_FORM_CONFIGS } from "./generator-forms.js";
import { calculateIcao731, calculateMod112 } from "./shared.js";
import { calculateFinancialInstitutionCheck, calculateOrganizationCodeCheck } from "./standards.js";

/**
 * 生成器与识别器分开注册：识别器负责容错读取，生成器只输出一种规范、可回读的写法。
 * 未公开强校验算法的类型仅保证当前已实现的公开字段结构；含公开校验位的类型会计算校验位。
 *
 * @typedef GeneratorDefinition
 * @property {string} id
 * @property {string} rule
 * @property {boolean | ((values: Record<string, string>) => boolean)} randomized
 * @property {Array<{ id: string, defaultValue: string }>} [fields]
 * @property {(values: Record<string, string>, index: number) => string} create
 */

const DIGITS = "0123456789";
const NON_ZERO_DIGITS = "123456789";
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const ALPHANUMERIC = `${DIGITS}${LETTERS}`;
const VIN_CHARACTERS = `${DIGITS}ABCDEFGHJKLMNPRSTUVWXYZ`;
const USCC_CHARACTERS = "0123456789ABCDEFGHJKLMNPQRTUWXY";
const USCC_WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];
const VIN_VALUES = new Map(Object.entries({
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
}));
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
const DEFINITIONS = new Map();

/** @param {number} maximum */
function randomIndex(maximum) {
  if (maximum <= 0) return 0;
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

/** @param {number} length @param {boolean} [nonZero] */
function randomDigits(length, nonZero = false) {
  const value = randomCharacters(DIGITS, length);
  if (!nonZero || !/^0+$/.test(value)) return value;
  return `${NON_ZERO_DIGITS[randomIndex(NON_ZERO_DIGITS.length)]}${value.slice(1)}`;
}

/** @param {number} length */
function randomSerial(length) {
  return randomDigits(length, true);
}

/** @param {string} id @param {string} rule @param {(index: number) => string} create @param {boolean} [randomized] */
function define(id, rule, create, randomized = true) {
  if (!NUMBER_TYPE_NAMES.has(id)) throw new Error(`生成器使用了未知号码类型：${id}`);
  if (DEFINITIONS.has(id)) throw new Error(`号码生成器重复注册：${id}`);
  DEFINITIONS.set(id, Object.freeze({ id, rule, create, randomized }));
}

/** @param {string} areaCode */
function citizenNumber(areaCode) {
  const body = `${areaCode}19900101${randomSerial(3)}`;
  return `${body}${calculateMod112(body)}`;
}

/** @param {string} prefix */
function educationPersonNumber(prefix) {
  return `${prefix}${citizenNumber("110105")}`;
}

function permanentResident2023() {
  const body = `91139819900101${randomSerial(3)}`;
  return `${body}${calculateMod112(body)}`;
}

function permanentResidentLegacy() {
  const body = `KAZ1100900101${randomSerial(1)}`;
  return `${body}${calculateIcao731(body)}`;
}

/** @param {string} body17 */
function unifiedSocialCredit(body17) {
  const total = [...body17].reduce((sum, character, index) => {
    return sum + USCC_CHARACTERS.indexOf(character) * USCC_WEIGHTS[index];
  }, 0);
  return `${body17}${USCC_CHARACTERS[(31 - (total % 31)) % 31]}`;
}

function randomUnifiedSocialCredit() {
  const organizationBody = randomCharacters(USCC_CHARACTERS, 8);
  return unifiedSocialCredit(`91110105${organizationBody}${calculateOrganizationCodeCheck(organizationBody)}`);
}

/** @param {string} body */
function isbn13(body) {
  const total = [...body].reduce((sum, character, index) => sum + Number(character) * (index % 2 ? 3 : 1), 0);
  return `${body}${(10 - (total % 10)) % 10}`;
}

/** @param {string} body */
function isbn10(body) {
  const total = [...body].reduce((sum, character, index) => sum + Number(character) * (10 - index), 0);
  const remainder = (11 - (total % 11)) % 11;
  return `${body}${remainder === 10 ? "X" : remainder}`;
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

function vin() {
  const source = `LHG${randomCharacters(VIN_CHARACTERS, 5)}0${randomCharacters(VIN_CHARACTERS, 8)}`;
  const total = [...source].reduce((sum, character, index) => {
    const value = /\d/.test(character) ? Number(character) : VIN_VALUES.get(character) ?? 0;
    return sum + value * VIN_WEIGHTS[index];
  }, 0);
  const check = total % 11;
  return `${source.slice(0, 8)}${check === 10 ? "X" : check}${source.slice(9)}`;
}

/** @param {number} [minimum] */
function currentYear(minimum = 1900) {
  return String(Math.max(minimum, Math.min(new Date().getFullYear(), 2099)));
}

function currentYear2() {
  return currentYear().slice(-2);
}

function fixedPollutantSource() {
  return `${randomUnifiedSocialCredit()}${randomSerial(3)}P`;
}

// 身份证件
define("resident-id", "18 位公民身份号码由 6 位地址码、8 位出生日期码、3 位顺序码及 1 位 MOD 11-2 校验码组成。第一代编码为地址码、出生日期码与顺序码共 15 位。", () => citizenNumber("110105"));
define("hk-macau-residence", "港澳居民居住证公民身份号码采用 18 位公民身份号码结构，地址码固定使用 810000（香港）或 820000（澳门），末位为 MOD 11-2 校验码。", (index) => citizenNumber(index % 2 === 0 ? "810000" : "820000"));
define("taiwan-residence", "台湾居民居住证公民身份号码采用 18 位公民身份号码结构，地址码固定为 830000，末位为 MOD 11-2 校验码。", () => citizenNumber("830000"));
define("permanent-resident", "2023 版证件号码为 18 位，依次包含数字 9、首次申领地省级代码、3 位国籍数字代码、出生日期、顺序码及 MOD 11-2 校验码。2004/2017 版依次包含 3 位国籍字母代码、申领地、日期、顺序码及 7-3-1 校验码。", (index) => index % 2 === 0 ? permanentResident2023() : permanentResidentLegacy());
define("driver-file", "机动车驾驶证档案编号由 6 位发证机关行政区划代码和 6 位档案顺序码组成。", () => `110105${randomSerial(6)}`);
define("chinese-telegraph-code", "采用中国内地电码表。每个已收录汉字对应四位十进制数字，没有校验位，前导零必须保留。多个汉字依次编码，标准显示以空格分组。本地电码表收录 7078 个汉字。", () => "0022 0948", false);

// 教育
define("degree-certificate", "2016 年起统一采用 16 位阿拉伯数字：5 位学位授予单位代码、1 位学位级别（学士 4、硕士 3、博士 2）、4 位授予年份和 6 位单位自编号码。生成页另保留 2006–2015 年历史编号规则，按当时规则处理普通、成人、自考、专业学位、同等学力及来华留学等分支。", () => `100012${currentYear(2016)}${randomSerial(6)}`);
define("higher-education-certificate", "学校或教育机构颁发的学历证书编号依次包含学校国标代码、办学类型、毕业年份、培养层次和证书顺序号，常见为 17/18 位。外国留学生使用办学类型码 9 和 18 位编号。自学考试及学历文凭考试采用独立 17 位结构，其末位校验代码的算法未公开，仅按考试机构赋值生成结构示例。", () => `100011${currentYear(2001)}05${randomSerial(6)}`);
define("undergraduate-major-code", "本科专业代码由学科门类、专业类和专业序号组成，必要时附 T、K 等专业属性标记。本工具的结果取自本地保存的教育部专业目录。", () => "080901", false);
define("vocational-education-major-code", "职业教育专业代码通常为 6 位，依次表示专业大类、专业类和专业。国家控制专业可附 K。本工具的结果取自本地专业目录。", () => "510201", false);
define("graduate-discipline-major-code", "研究生教育学科专业代码按学科门类与一级学科或专业学位类别编排，本工具的结果取自本地《研究生教育学科专业目录》。", () => "0812", false);
define("student-registration-number", "学籍号分为 G、J、L 三类。G 类在公民身份号码前加 G。J 类以 J 开头，后接学校所在行政区划、出生日期、顺序码和 MOD 11-2 校验码。L 类以 L 开头，后接学校所在行政区划、出生日期和 4 位临时随机码。", () => educationPersonNumber("G"));
define("teacher-qualification", "教师资格证书号码共 17 位，依次为 4 位认定年份、2 位省级行政区代码、3 位认定机构代码、1 位教师资格种类、1 位性别代码和 6 位证书序号。2008 年系统升级后，男性、女性的性别代码分别为 1、2，早期规则则分别为 0、1。", () => `${currentYear(1996)}1100131${randomSerial(6)}`);
define("school-institution-identifier", "学校（机构）标识码为 10 位，由 2 位学校（机构）类别代码、2 位省级行政区代码和 6 位学校（机构）顺序码组成。高等学校的标识码还可通过本地名录核对。", () => "4111010001", false);
define("school-personnel-base-identifier", "人员基础信息代码以 G 或 J 开头。G 类在公民身份号码前加 G。J 类在 J 后依次编入学校（机构）所在行政区划、出生日期、顺序码和 MOD 11-2 校验码。", () => educationPersonNumber("J"));
define("putonghua-certificate", "普通话水平测试等级证书编号由 2 位省级代码、4 位测试年份、3 位测试站代码和 6 位年度流水号组成。", () => `11${currentYear(1994)}001${randomSerial(6)}`);

// 新闻出版
define("china-standard-book-number", "现行中国标准书号采用 13 位 ISBN，不附加分类种次号。历史 10 位 ISBN 使用 MOD 11 校验，校验值 10 写作 X。1986 年规则另含图书分类号和种次号，工业技术类使用 TP、TN 等双字母分类。", () => `ISBN ${isbn13(`9787${randomDigits(8)}`)}`);
define("isbn", "ISBN-13 由 978/979 前缀、出版地区组号、可变长度出版者号、出版序号与 MOD 10 校验位组成。中国大陆组号 7 的出版者号按分配区段采用 2～6 位。", () => {
  const value = isbn13(`9787${randomDigits(8)}`);
  return `ISBN ${value.slice(0, 3)}-${value[3]}-${value.slice(4, 8)}-${value.slice(8, 12)}-${value[12]}`;
});
define("cn-serial-publication", "国内统一连续出版物号按 GB/T 9999.1-2018 编排，由 CN、2 位地区代码、4 位地区序号及期刊分类号组成。分类号可含 1–2 个大写字母和 0–2 个数字，如 TP、G4、R71。报纸不采用期刊分类号。序号区间区分印刷版报纸、印刷版期刊、网络及连续型电子出版物，无独立校验位。", () => `CN 11-${1000 + Number(randomDigits(4)) % 5000}/A`);
define("issn", "ISSN 由 7 位顺序数字和 1 位 MOD 11 校验字符组成，校验值 10 写作 X。", () => {
  const value = issn(randomSerial(7));
  return `ISSN ${value.slice(0, 4)}-${value.slice(4)}`;
});

// 广播电影电视
define("film-script-filing", "备案立项号按影片类别代字、备案年份和年度立项序号编排。", () => `影剧备字〔${currentYear(2004)}〕第${randomSerial(5)}号`);
define("co-produced-film-filing", "中外合作摄制电影片备案立项号由“影合立字”、备案年份及年度立项序号组成。", () => `影合立字〔${currentYear(2004)}〕第${randomSerial(4)}号`);
define("film-public-screening-license", "电影公映许可证公映号由“电审”、影片类别代字、审查年份和年度公映序号组成。", () => `电审故字〔${currentYear()}〕第${randomSerial(5)}号`);
define("film-distribution-license", "电影发行经营许可证证号由“影证发字”、发证年份和年度许可证序号组成。", () => `影证发字〔${currentYear(2004)}〕第${randomSerial(4)}号`);
define("film-sequence-identifier", "新版影片排次号为 12 位：3 位国家或地区代码、影片版本代码、4 位影片顺序号、影片类型代码和 3 位年份代码。", () => `0011${randomSerial(4)}0${currentYear(2025).slice(-3)}`);
define("co-production-film-license", "中外合作摄制电影片许可证号由“影合证字”、发证年份和年度许可证序号组成。", () => `影合证字〔${currentYear()}〕第${randomSerial(4)}号`);

// 市场
define("unified-social-credit-identifier", "统一社会信用代码为 18 位：登记管理部门、与该部门对应的机构类别、6 位登记管理机关行政区划码、按 GB 11714 编制的 9 位主体标识码，以及 1 位 MOD 31 校验字符。国家级登记管理机关使用 100000。登记类型适配 GB 32100—2015 第 1 号修改单。", () => randomUnifiedSocialCredit());
define("organization-identifier", "组织机构代码按 GB 11714 编制，共 9 位：前 8 位为由数字或大写英文字母组成的本体代码，第 9 位为按加权 MOD 11 计算的校验码。规范写法在校验码前使用连字符。", () => {
  const body = randomCharacters("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ", 8);
  return `${body}-${calculateOrganizationCodeCheck(body)}`;
});
define("fixed-asset-project", "按 GB/T 40058—2021，项目代码由 4 位受理年月、6 位赋码机关所属地区、2 位中央业务指导部门、2 位项目类型、5 位随机码和 1 位 ISO 7064 MOD 11,10 校验码组成，各段用短横线连接。", () => `${currentYear(2016).slice(-2)}01-110105-04-01-${randomSerial(6)}`);
define("food-production-license", "食品生产许可证编号以 SC 开头，后接食品类别、六位地区代码、4 位顺序码和 1 位 MOD 11,10 校验码。", () => `SC101110105${randomSerial(4)}${randomDigits(1)}`);
define("food-operation-license", "食品经营许可证编号以 JY 开头，后接主体业态、六位地区代码、6 位顺序码和 1 位 MOD 11,10 校验码。", () => `JY1110105${randomSerial(6)}${randomDigits(1)}`);
define("prepackaged-food-filing", "仅销售预包装食品备案编号以 YB 开头，后接批发或零售业态、六位地区代码、6 位顺序码和 1 位由备案机关赋值的校验码。", () => `YB1110105${randomSerial(6)}${randomDigits(1)}`);
define("industrial-product-license", "工业产品生产许可证编号由可选签发机关省级简称、XK、2 位产品类别、3 位产品品种和 5 位企业许可顺序号组成。总局签发时不加省级前缀。", () => `（京）XK01-001-${randomSerial(5)}`);
define("special-equipment-identifier", "现行 TSG 08—2026 特种设备代码共 20 位：4 位设备基本代码、5 位制造单位代码、4 位制造年份、6 位制造顺序号和 1 位校验位。过渡期同时兼容 TSG 08—2017 的 17 位无校验位结构。", () => "31101098020260000012");

// 商务
define("patent-document", "专利申请号由申请年份、申请种类、流水号和校验字符组成。授权后在申请号前加 ZL 构成专利号。专利文献号则由 CN、文献流水号及 A/B/U/S 等文献种类代码组成。", () => {
  const value = patentApplication(`${currentYear(2003)}1${randomSerial(7)}`);
  return `ZL${value.slice(0, 12)}.${value[12]}`;
});
define("import-license", "进口许可证号由签发年份后两位、2 位发证机构代码和 6 位系统顺序号组成，规范写法为 XX-XX-XXXXXX。", () => `${currentYear().slice(-2)}-AA-${randomSerial(6)}`);
define("export-license", "出口许可证号由签发年份后两位、2 位发证机构代码和 6 位系统顺序号组成，规范写法为 XX-XX-XXXXXX。", () => `${currentYear().slice(-2)}-AA-${randomSerial(6)}`);
define("foreign-labor-license", "证书编号共 13 位：字母 L、4 位发证地区代码、4 位取得经营资格年份和 4 位证书顺序号。", () => `L1101${currentYear()}${randomSerial(4)}`);
define("overseas-investment-certificate", "证书编号共 13 位，由 4 位颁证机关区位代码、4 位颁证年度和 5 位排列序号组成。商务部使用区位代码 1000。", () => `1100${currentYear(2009)}${randomSerial(5)}`);
define("overseas-institution-certificate", "证书编号共 13 位，由 4 位颁证机关区位代码、4 位颁证年度和 5 位排列序号组成。商务部使用区位代码 1000。", () => `1100${currentYear(2009)}${randomSerial(5)}`);
define("customs-declaration", "报关单海关编号由 4 位申报海关代码、4 位年份、1 位进出口标志和 9 位顺序编号组成。", () => `0100${currentYear()}1${randomSerial(9)}`);
define("customs-preentry", "报关单预录入编号由 4 位预录入关区代码、4 位年份、1 位进出口标志和 9 位顺序号组成。", () => `0101${currentYear()}0${randomSerial(9)}`);
define("trademark-registration", "商标注册号采用 7—9 位注册顺序数字，数字本身作为注册顺序标识。", () => randomSerial(8));

// 人力资源和社会保障
define("foreigner-social-security", "使用护照或 2004/2017 版永居证件时，外国人社会保障号码由 3 位国家或地区代码、1 位预留位和最多 14 位有效证件号码组成。使用 2023 版外国人永久居留身份证时，直接采用该证件的 18 位号码。", () => "DEU0G0123456", false);
define("vocational-skill-certificate", "职业技能等级证书编码由 1 位评价机构类别、4 位评价机构代码、2 位评价机构（站点）所在地省级代码、6 位评价机构（站点）序列码、2 位证书核发年份、1 位职业技能等级和 6 位证书序列码组成。评价机构代码 0000 表示省级人力资源社会保障部门备案，0001–9999 表示人力资源社会保障部备案。", () => `S000011000001${currentYear2()}3${randomSerial(6)}`);

// 文化和旅游
define("travel-agency-license", "许可证编号由 L、许可地区拼音字母代码、可选的 CJ（出境旅游）或 WZ（外商投资）标识和 5 位序号组成。一般旅行社示例为 L-BJ00001。", () => `L-BJ${randomSerial(5)}`);
define("travel-agency-branch", "备案证明编号可在所属旅行社许可证编号后附加设立城市名称拼音字母代码和 3 位序号。城市代码与具体编号细则由省级主管部门确定。", () => `L-BJ${randomSerial(5)}-BJ${randomSerial(3)}`);
define("travel-agency-outlet", "备案证明编号可在所属旅行社许可证编号后附加设立城市名称拼音字母代码和 3 位序号。城市代码与具体编号细则由省级主管部门确定。", () => `L-BJ${randomSerial(5)}-BJ${randomSerial(3)}`);

// 工业和信息化
define("telephone-number", "固定电话号码由国内长途冠码、长途区号和本地用户号码组成，本地用户号码位数由所选区号确定。已撤销区号按已核实的历史位数生成，历史位数未核实时仅生成区号。移动电话号码由 3 位公众移动通信网网号、4 位 HLR 识别号和 4 位用户号码组成。国际格式使用中国国家代码 +86，并去掉固定电话国内长途冠码 0。", () => `138 0013 ${randomSerial(4)}`);
define("radio-model-approval", "2023 年 12 月起，型号核准代码为 12 位，由 2 位申请年份代码、1 位设备代码、2 位申请企业注册地代码、3 位企业代码和 4 位自主代码组成。限制性非独立操作使用的模块另加（M）。旧版有效代码继续兼容识别。", () => `CMIIT ID: ${currentYear(2023).slice(-2)}C11AA1A001`, false);
define("network-access-mark", "新型进网许可标志数字编码为 21 位数字字母组合：前 6 位是随进网许可取得的型号编号，后 15 位由工业和信息化部电信设备认证中心统一生成并下发。", () => randomCharacters(ALPHANUMERIC, 21));

// 交通
define("vehicle-plate", "非军用机动车号牌按 GA 36—2018 及第 2 号修改单分类编排。新能源汽车使用 6 位序号，原纯电动字母组为 D/A/B/C/E，非纯电动字母组为 F/G/H/J/K。第 2 号修改单新增纯电动字母组 P/Q/R/S/T 和非纯电动字母组 L/M/N。警用汽车写作“京·A1234警”，警用摩托车写作“京A·1234警”。普通号牌不设置后缀。", () => `京A·${randomCharacters(ALPHANUMERIC, 5)}`);
define("vin", "VIN 为 17 位，包含 WMI、车辆描述、校验位和车辆指示信息。编码不使用字母 I、O、Q，第 9 位校验位按加权 MOD 11 计算。", () => vin());
define("ship-identification", "中国船舶识别号由固定前缀 CN、4 位安放龙骨年份、6 位船舶识别顺序号和 1 位校验码组成。校验码由主管机关按业务系统规则赋值。", () => `CN${currentYear(2011)}${randomSerial(6)}0`);
define("road-transport-certificate", "道路运输证号由 6 位发证行政区划代码和 6 位证件顺序号组成。", () => `110105${randomSerial(6)}`);

// 财政与金融
define("financial-institution-identifier", "金融机构编码为 14 位，由一级分类、二级分类、4 位三级分码、2 位地区代码、5 位顺序码和 1 位 Luhn Mod-10 校验码组成。", () => {
  const body = `C1000111${randomSerial(5)}`;
  return `${body}${calculateFinancialInstitutionCheck(body)}`;
});
define("bookkeeping-license", "代理记账许可证书编号共 18 位：固定代码 DLJZ、6 位发证机关行政区划代码、4 位发证年份和 4 位发证顺序号。", () => `DLJZ110105${currentYear(2016)}${randomSerial(4)}`);
define("fiscal-electronic-bill", "财政电子票据编码由 8 位票据代码和 10 位票据号码组成，其中票据代码依次包含监管机构行政区、票据分类、票据种类和赋码年份。", () => `000101${String(currentYear()).slice(-2)}${randomSerial(10)}`);
define("counterfeit-currency-seizure-receipt", "人民银行公开表式设置“假币收缴凭证编号”字段，但未规定 JBSJ 等全国统一英文前缀或可离线计算的统一编号结构。本页仅规范化显示办理机构实际编定的编号。", () => "假币收缴凭证编号 000001", false);
define("fake-rmb-confiscation-receipt", "人民银行公开表式设置“假人民币没收收据编号”字段，但未规定 JBRM 等全国统一英文前缀或可离线计算的统一编号结构。本页仅规范化显示签发机构实际编定的编号。", () => "假人民币没收收据编号 000001", false);
define("currency-authentication-application", "人民银行公开表式设置“货币真伪鉴定申请书编号”字段，但未规定 JDSQ 等全国统一英文前缀或可离线计算的统一编号结构。本页仅规范化显示受理机构实际编定的编号。", () => "货币真伪鉴定申请书编号 000001", false);
define("currency-authentication-certificate", "人民银行公开表式设置“货币真伪鉴定书编号”字段，但未规定 JDS 等全国统一英文前缀或可离线计算的统一编号结构。本页仅规范化显示鉴定机构实际编定的编号。", () => "货币真伪鉴定书编号 000001", false);
define("digital-invoice-number", "数字化电子发票号码共 20 位：2 位公历年份后两位、2 位开票方所在省级税务局区域代码、1 位开具渠道等信息和 15 位顺序编码。", () => `${currentYear(2021).slice(-2)}111${randomSerial(15)}`);
define("invoice-code", "发票代码分为 12 位普通发票分类代码、12 位增值税发票代码和 10 位增值税发票历史代码。不同结构分别编入税务地区、年份、行业或票种、印制批次、文字版本、联次及金额版本等字段。", () => `11100${currentYear(2004).slice(-2)}10001`);

// 司法
define("court-case-number", "人民法院案件案号由收案年度、案件承办法院代字、案件类型代字和案件顺序号组成。案件类型按最高人民法院公开规则分组选择，并兼容民事、行政、执行和刑事自诉案件的“诉前调”类型。规范写法使用圆括号并以“号”结尾。", () => `（${currentYear()}）京0105民初${randomSerial(5)}号`);
define("notarial-certificate", "公证书编号依次由完整出证年度、省级行政区简称、所在地简称、公证机构字号、“证字第”、不补前导零的顺序号和“号”组成。直辖市不另加所在地简称。", () => `（${currentYear()}）京长安证字第${randomSerial(5)}号`);
define("legal-professional-qualification", "法律职业资格证书编号由 A、B 或 C 类别字母及 14 位数字组成，其中数字部分依次表示 4 位授予年份、4 位申请地代码和 6 位证书顺序号。", () => `A${currentYear(2002)}1101${randomSerial(6)}`);

// 国土
define("administrative-division-code", "行政区划数字代码按 6 位省、地、县层级编排。省级字母代码采用 CN-BJ 形式。生成页可选择数字代码层级或省级字母代码。识别时还接受省级行政区名称、全名和中文简称。", () => "110000", false);
define("real-estate-unit", "不动产单元代码由 6 位行政区划、地籍区、地籍子区、宗地特征码、宗地顺序号、定着物特征码和定着物单元号组成。", () => `110105001001GB${randomSerial(5)}F${randomSerial(8)}`);
define("natural-resource-unit", "自然资源登记单元代码共 15 位：6 位登记单元所在行政区划、1 位首次登记机构级别、2 位自然资源类型和 6 位顺序号。跨省级行政区划的登记单元使用 860000。", () => `110105431${randomSerial(6)}`);
define("exploration-license", "勘查许可证证号共 23 位，以 T 开头，后接 6 位发证机关行政区划码、6 位发证年月、1 位矿产分类、固定共伴生标识 0、1 位出让方式和 7 位顺序码。自然资源部使用 100000。", () => `T110000${currentYear()}01605${randomSerial(7)}`);
define("mining-license", "采矿许可证证号共 23 位，以 C 开头，后接 6 位发证机关行政区划码、6 位发证年月、1 位矿产分类、1 位共伴生标识、1 位出让方式和 7 位顺序码。自然资源部使用 100000。", () => `C110000${currentYear()}01612${randomSerial(7)}`);
define("pollutant-unit", "A 类排污单位代码直接采用有效的 18 位统一社会信用代码，并使用 MOD 31 校验字符。", () => randomUnifiedSocialCredit());
define("stationary-source", "固定污染源代码由 18 位排污单位代码、3 位固定场所顺序码和 1 位赋码机关特别标识组成。特别标识在国家赋码时使用 P，在省、市、区县级赋码时使用 L。", () => fixedPollutantSource());
define("production-facility", "生产设施代码由固定污染源代码、MF 设施标识和 4 位设施流水号组成。", () => `${fixedPollutantSource()}-MF-${randomSerial(4)}`);
define("pollution-treatment-facility", "污染治理设施代码由固定污染源代码、T、环境要素代码和 3 位治理设施流水号组成。", () => `${fixedPollutantSource()}-TA-${randomSerial(3)}`);
define("discharge-outlet", "排放口代码由固定污染源代码、D、废气或废水要素代码和 3 位排放口流水号组成。", () => `${fixedPollutantSource()}-DA-${randomSerial(3)}`);
define("pollutant-discharge-license", "排污许可证编号由 18 位责任单位代码、3 位固定场所顺序码和 1 位赋码机关特别标识组成。特别标识在国家赋码时使用 P，在地方赋码时使用 L。", () => fixedPollutantSource());
define("radioactive-source", "编码共 12 位，依次表示国内生产单位或生产国家、出厂年份、核素代码、5 位产品序列号和出厂时放射源类别。", () => `04${String(currentYear()).slice(-2)}CS${randomSerial(5)}3`);
define("water-taking-license", "取水许可证编号由 1 位发证机关级别代码、6 位发证机关所在地行政区划代码、1 位主水源类型代码、4 位首次发证年份和至少 4 位顺序号组成。", () => `D110105S${currentYear(1988)}${randomSerial(4)}`);
define("river-sand-mining-license", "SL/T 816.2—2025 规范河道采砂许可证电子证照数据项。目前未检得可统一离线计算的全国编号算法，本页不虚构 HDC 前缀，仅规范化显示许可机关实际编定的证照编号。", () => "河道采砂许可证编号 000001", false);
define("supervision-engineer", "监理工程师（水利工程）注册证书编号共 10 位：前 2 位为发证年份后两位，第 3—4 位为水利部注册固定代码 10，第 5—10 位为 000001—999999 的证书核发顺序号。", () => `${currentYear(2022).slice(-2)}10${randomSerial(6)}`);

// 建设
define("construction-permit", "建筑工程施工许可证编号共 18 位：6 位发证机关所在地行政区划代码、8 位发证日期、2 位同日发证序号和 2 位工程分类代码。", () => `110105${currentYear(1999)}0101${randomSerial(2)}01`);
define("class-one-constructor", "一级建造师现行注册编号由初始注册省级简称、级别代码 1、2 位初始注册省份代码、4 位资格证书取得年份、4 位初始注册年份、连接号和 5 位注册序号组成。", () => `京111${currentYear(2003)}${currentYear(2003)}-${randomSerial(5)}`);
define("survey-design-engineer", "勘察设计注册工程师注册执业证书编号依次由专业代码、4 位初次批准注册年份、2 位注册地区代码和 5 位顺序号组成。二级注册结构工程师在深圳注册时地区代码可使用 440。", () => `AY${currentYear(1997)}11${randomSerial(5)}`);
define("construction-safety-license", "建筑施工企业安全生产许可证编号由发证省级简称、JZ 安许证字、4 位发证年份和 6 位顺序号组成。", () => `（京）JZ安许证字〔${currentYear(2004)}〕${randomSerial(6)}号`);
define("construction-special-operation", "建筑施工特种作业操作资格证书编号依次由省级行政区简称、1 位发证城市代码、2 位操作类别代码、4 位发证年份和 6 位顺序号组成。", () => `京A01${currentYear(2008)}${randomSerial(6)}`);
define("construction-safety-personnel", "建筑施工企业主要负责人、项目负责人和专职安全生产管理人员安全生产考核合格证书编号由省级简称、建安、A/B/C1/C2/C3 人员类别、4 位发证年份和 7 位顺序号组成。", () => `京建安A（${currentYear(2004)}）${randomSerial(7)}号`);

// 农业
define("seed-license", "农作物种子生产经营许可证编号依次由 A—G 生产经营类型、发证机关所在地简称（省地县）、“农种许字”、首次发证年份和 4 位顺序号组成。农业农村部签发时所在地简称使用“农”。", () => `D（京）农种许字（${currentYear(2016)}）第${randomSerial(4)}号`);
define("pesticide-production-license", "农药生产许可证编号由“农药生许”、省级行政区简称和 4 位发证顺序号组成。", () => `农药生许（京）${randomSerial(4)}号`);
define("pesticide-operation-license", "农药经营许可证编号由“农药经许”、省级行政区简称、6 位发证机关行政区划代码、1 位经营类别代码和 4 位发证顺序号组成。", () => `农药经许（京）1101052${randomSerial(4)}号`);
define("veterinary-drug-approval", "现行兽药产品批准文号由批准文号类别、2 位生产企业所在省级行政区编号、3 位生产企业编号和 4 位产品品种编号组成。本工具同时兼容带 4 位批准年份的历史结构。", () => `兽药字01001${randomSerial(4)}`);
define("agricultural-driver-file", "拖拉机和联合收割机驾驶证档案编号由 6 位档案管理行政区划和 6 位档案顺序号组成。", () => `110105${randomSerial(6)}`);
define("organic-product-certificate", "有机产品认证证书编号依次包含认证机构批准号顺序码、OP 标识、认证年份后两位和 5 位证书顺序号。子证书编号可在末尾增加子证书顺序号。", () => `001-OP-${currentYear(2005).slice(-2)}-${randomSerial(5)}`);
define("organic-product-mark", "有机产品认证标志编码共 18 位，由 4 位认证机构代码、2 位印制年份和 12 位认证标志随机码组成。", () => `0001${currentYear(2005).slice(-2)}${randomSerial(12)}`);

// 卫生
define("health-organization", "WS 218—2002 规定卫生机构（组织）代码共 22 位：9 位组织机构代码、6 位行政区划代码、2 位机构登记注册类型代码、4 位卫生机构（组织）小类代码和 1 位机构分类管理代码。小类代码按 16 个大类、中类和可实际赋码的小类分层选择；PDY 仅用于卫生行政部门赋予非独立法人机构的内部组织机构代码。", () => "12345678-8 110105 11 A100 1", false);
define("physician-qualification", "医师资格证书编码由 4 位资格年份、2 位省级代码、医师级别、医师类别和公民身份号码部分组成。", () => `${currentYear(1999)}1111${citizenNumber("110105")}`);
define("physician-practice", "医师执业证书编码共 15 位：1 位执业级别代码、2 位执业类别代码、6 位执业注册机关行政区划代码和 6 位注册流水码。", () => `110110105${randomSerial(6)}`);
define("nurse-practice", "护士执业证书编号共 12 位，由 4 位首次注册年份、2 位首次注册省级行政区代码和 6 位证书顺序号组成。", () => `${currentYear(1994)}11${randomSerial(6)}`);
define("disinfection-production-license", "消毒产品生产企业卫生许可证编号由发证省级行政区简称、卫消证字、4 位发证年份和 4 位许可顺序号组成。", () => `（京）卫消证字（${currentYear()}）第${randomSerial(4)}号`);
define("drinking-water-product-approval", "省级涉水产品卫生许可批件批准文号由许可省级行政区简称、卫水字、4 位批准年份和 4 位顺序号组成。进口产品将“卫水字”改为“卫水进字”。", () => `（京）卫水字（${currentYear()}）第${randomSerial(4)}号`);
define("drug-approval", "现行药品批准文号由“国药准字”、H/Z/S 药品类别、可选来源代码、4 位批准年份和 4 位顺序号组成。港澳台地区生产的药品使用来源代码 C，其他境外地区生产的药品使用 J。", () => `国药准字H${currentYear(1985)}${randomSerial(4)}`);
define("medical-device-registration", "医疗器械注册证编号依次表示审批机关、注册形式、4 位首次注册年份、管理类别、2 位产品分类编码和 4 位注册顺序号。境内第二类由省级部门审批，境内第三类及进口、港澳台产品由国家药品监督管理部门审批。", () => `京械注准${currentYear(2014)}201${randomSerial(4)}`);
define("class-one-medical-device-filing", "第一类医疗器械备案编号由备案部门所在地简称、械备、4 位备案年份和 4 位备案顺序号组成。进口及港澳台产品的备案编号以“国械备”开头。", () => `京朝械备${currentYear(2014)}${randomSerial(4)}号`);
define("medical-device-production-license", "医疗器械生产许可证编号由发证省级行政区简称、药监械生产许、4 位发证年份和 4 位许可顺序号组成。", () => `京药监械生产许${currentYear(2014)}${randomSerial(4)}号`);
define("class-one-medical-device-production-filing", "第一类医疗器械生产备案编号由备案部门所在地简称、药监械生产备、4 位备案年份和 4 位备案顺序号组成。", () => `京朝药监械生产备${currentYear(2014)}${randomSerial(4)}号`);
define("cosmetics-production-license", "化妆品生产许可证编号由审批省级行政区简称、“妆”、4 位发证年份和 4 位许可顺序号组成。", () => `京妆${currentYear(2016)}${randomSerial(4)}`);

// 应急管理
define("safety-production-license", "煤矿、非煤矿山、危险化学品和石油天然气安全生产许可证编号由国或省级简称、业务代码、安许证、4 位年份及 1～4 位序列号组成。烟花爆竹生产许可证编号另用 YH 安许证字、2 位许可产品类型代码和 4 位序列号。", () => `（京）FM安许证〔${currentYear(2002)}〕1号`);
define("registered-safety-engineer", "中级注册安全工程师注册编号由 2 位注册机构代码、2 位年份代码和 7 位注册顺序号组成。", () => `11${currentYear2()}${randomSerial(7)}`);
define("special-operation-archive", "特种作业操作证档案编码共 18 位，由 7 位签发机关单位编码、2 位分表编码、固定人员类型代码 3、2 位核发年份和 6 位证书顺序码组成。档案编码本身不表示作业类别。", () => `A110000113${currentYear2()}${randomSerial(6)}`);
define("safety-knowledge-archive", "安全生产知识和管理能力考核合格证档案编码为 18 位：7 位签发机关单位编码、2 位分表编码、1 位人员类型、2 位颁证年份和 6 位颁证顺序编码。分表编码取公民身份号码前两位，无居民身份证者使用 99。", () => `A110000111${currentYear2()}${randomSerial(6)}`);
define("hazardous-chemicals-operation-license", "危险化学品经营许可证编号共 17 位：6 位发证机关行政区划、固定许可证类型 1、固定单位类别 3、4 位年份和 5 位顺序号。", () => `11010513${currentYear(2021)}${randomSerial(5)}`);
define("hazardous-chemicals-use-license", "危险化学品安全使用许可证编号由省级与市县级地区简称、危化使字、4 位发证年份和 6 位顺序号组成。", () => `京西危化使字[${currentYear(2022)}]${randomSerial(6)}`);
define("hazardous-chemicals-registration", "危险化学品登记证编号共 11 位：所在地行政区划代码前 4 位、发证年份后 2 位和 5 位流水号。", () => `1101${currentYear2()}${randomSerial(5)}`);
define("fireworks-wholesale-license", "烟花爆竹经营（批发）许可证编号由省级行政区简称、固定代码 PF、4 位颁证年份和 5 位顺序号组成。", () => `（京）PF[${currentYear(2022)}]${randomSerial(5)}`);
define("fireworks-retail-license", "烟花爆竹经营（零售）许可证编号由省级行政区简称、固定代码 LS、4 位颁证年份和 5 位顺序号组成。", () => `（京）LS[${currentYear(2022)}]${randomSerial(5)}`);
define("precursor-production-license", "非药品类易制毒化学品生产许可证编号由省级简称、固定代码 1S、6 位发证机关行政区划、2 位年份、2 位月份和 5 位顺序号组成。", () => `（京）1S110105${currentYear2()}01${randomSerial(5)}`);
define("precursor-operation-license", "非药品类易制毒化学品经营许可证编号由省级简称、固定代码 1J、6 位发证机关行政区划、2 位年份、2 位月份和 5 位顺序号组成。", () => `（京）1J110105${currentYear2()}01${randomSerial(5)}`);
define("precursor-production-filing", "非药品类易制毒化学品生产备案证明编号由省级简称、2S 或 3S 类别、6 位备案机关行政区划、颁证年月和 5 位顺序号组成。", () => `（京）2S110105${currentYear2()}01${randomSerial(5)}`);
define("precursor-operation-filing", "非药品类易制毒化学品经营备案证明编号由省级简称、2J 或 3J 类别、6 位备案机关行政区划、颁证年月和 5 位顺序号组成。", () => `（京）2J110105${currentYear2()}01${randomSerial(5)}`);
define("safety-assessment-qualification", "安全评价机构资质证书编号由 APJ、省级行政区简称、可选煤矿安全监管机关标识“·煤”和 3 位发证流水号组成。", () => `APJ-（京）-${randomSerial(3)}`);
define("safety-testing-qualification", "安全生产检测检验机构资质证书编号由省级行政区简称、发证机关简称“应急”或“煤监”、2 位发证年份和 2 位流水号组成。", () => `京应急${currentYear2()}${randomSerial(2)}`);
define("fire-engineer-registration", "注册消防工程师注册号共 11 位：1 位级别、2 位注册省份代码、2 位注册年份和 6 位注册顺序号。", () => `111${currentYear2()}${randomSerial(6)}`);

export const REGISTERED_GENERATOR_TYPE_IDS = new Set(DEFINITIONS.keys());

/** @param {string} id */
export function getGeneratorDefinition(id) {
  const definition = DEFINITIONS.get(id);
  const form = GENERATOR_FORM_CONFIGS.get(id);
  if (!definition || !form) return null;
  return Object.freeze({ ...definition, ...form, rule: definition.rule });
}

/**
 * 无流水字段的定义只返回一个结果；其余定义返回五个去重结果。
 * @param {string} id
 * @param {Record<string, string | (() => string)>} [suppliedValues]
 */
/**
 * @param {GeneratorDefinition} definition
 * @param {Record<string, string>} values
 */
export function generatorIsRandomized(definition, values = {}) {
  return typeof definition.randomized === "function" ? definition.randomized(values) : definition.randomized;
}

/**
 * @param {string} id
 * @param {Record<string, string | (() => string)>} [suppliedValues]
 */
export function generateNumbers(id, suppliedValues = {}) {
  const definition = getGeneratorDefinition(id);
  if (!definition) throw new Error(`尚未注册号码生成器：${id}`);
  const fields = /** @type {import("./generator-forms.js").GeneratorField[]} */ (definition.fields ?? []);
  const valueProviders = fields.map((field) => {
    const supplied = suppliedValues[field.id];
    const provider = typeof supplied === "function"
      ? supplied
      : () => supplied ?? (field.generationFallback || field.defaultValue || "");
    return /** @type {const} */ ([field, provider]);
  });
  const readValues = () => Object.fromEntries(valueProviders.map(([field, provider]) => {
    const raw = provider();
    const normalized = String(raw).normalize("NFKC").trim();
    return [field.id, ["text", "randomizable", "custom-random"].includes(field.type) ? normalized.toUpperCase() : normalized];
  }));
  const firstValues = readValues();
  const expected = generatorIsRandomized(definition, firstValues) ? 5 : 1;
  const generated = new Set();
  for (let attempt = 0; generated.size < expected && attempt < expected * 20; attempt += 1) {
    generated.add(definition.create(attempt === 0 ? firstValues : readValues(), generated.size));
  }
  if (generated.size !== expected) throw new Error(`无法为 ${id} 生成足够数量的唯一结果`);
  return [...generated];
}
