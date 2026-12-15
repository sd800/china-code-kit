import { normalizeNumber } from "./shared.js";

export const LIBRARY_CLASSIFICATION_ID = "chinese-library-classification";

// 第五版 22 个大类及常用子类。标记和名称取自公开简表和馆藏示例，详见 REFERENCES.md。
/** @type {Array<[string, string]>} */
const GROUPS = [
  ["A", "马克思主义、列宁主义、毛泽东思想、邓小平理论"],
  ["B", "哲学、宗教"], ["C", "社会科学总论"], ["D", "政治、法律"],
  ["E", "军事"], ["F", "经济"], ["G", "文化、科学、教育、体育"],
  ["H", "语言、文字"], ["I", "文学"], ["J", "艺术"], ["K", "历史、地理"],
  ["N", "自然科学总论"], ["O", "数理科学和化学"], ["P", "天文学、地球科学"],
  ["Q", "生物科学"], ["R", "医药、卫生"], ["S", "农业科学"],
  ["T", "工业技术"], ["U", "交通运输"], ["V", "航空、航天"],
  ["X", "环境科学、安全科学"], ["Z", "综合性图书"],
];

const CLASSES = new Map([
  ...GROUPS,
  ["A1", "马克思、恩格斯著作"], ["A2", "列宁著作"], ["A4", "毛泽东著作"], ["A49", "邓小平著作"],
  ["B0", "哲学理论"], ["B2", "中国哲学"], ["B5", "欧洲哲学"], ["B84", "心理学"], ["B9", "宗教"],
  ["C8", "统计学"], ["C91", "社会学"], ["C92", "人口学"], ["C93", "管理学"], ["C96", "人才学"],
  ["D0", "政治学、政治理论"], ["D2", "中国共产党"], ["D6", "中国政治"], ["D8", "外交、国际关系"], ["D9", "法律"], ["DF", "法律"],
  ["E0", "军事理论"], ["E1", "世界军事"], ["E2", "中国军事"], ["E9", "军事技术"],
  ["F0", "经济学"], ["F2", "经济管理"], ["F23", "会计"], ["F27", "企业经济"], ["F3", "农业经济"],
  ["F4", "工业经济"], ["F49", "信息产业经济"], ["F5", "交通运输经济"], ["F59", "旅游经济"], ["F7", "贸易经济"], ["F8", "财政、金融"],
  ["G0", "文化理论"], ["G2", "信息与知识传播"], ["G25", "图书馆学、图书馆事业"], ["G250", "图书馆学"],
  ["G250.76", "电子图书馆、数字图书馆"], ["G3", "科学、科学研究"], ["G4", "教育"], ["G8", "体育"],
  ["H0", "语言学"], ["H1", "汉语"], ["H2", "中国少数民族语言"], ["H3", "常用外国语"],
  ["H31", "英语"], ["H319", "英语教学"], ["H319.4", "读物"],
  ["I0", "文学理论"], ["I1", "世界文学"], ["I2", "中国文学"], ["I22", "诗歌、韵文"], ["I24", "小说"],
  ["I247", "中国当代小说"], ["I247.4", "章回小说"], ["I247.5", "新体长篇、中篇小说"], ["I247.57", "社会、言情小说"],
  ["I247.8", "故事、微型小说"], ["I26", "散文"], ["I267", "中国当代散文"], ["I28", "儿童文学"],
  ["I3", "亚洲文学"], ["I313", "日本文学"], ["I4", "非洲文学"], ["I5", "欧洲文学"],
  ["I561", "英国文学"], ["I565", "法国文学"], ["I6", "大洋洲文学"], ["I7", "美洲文学"], ["I712", "美国文学"],
  ["J0", "艺术理论"], ["J2", "绘画"], ["J29", "书法、篆刻"], ["J3", "雕塑"], ["J4", "摄影艺术"],
  ["J5", "工艺美术"], ["J6", "音乐"], ["J7", "舞蹈"], ["J9", "电影、电视艺术"],
  ["K0", "史学理论"], ["K1", "世界史"], ["K2", "中国史"], ["K81", "传记"], ["K85", "文物考古"], ["K9", "地理"],
  ["N0", "自然科学理论与方法论"], ["N4", "自然科学教育与普及"],
  ["O1", "数学"], ["O17", "数学分析"], ["O22", "运筹学"], ["O3", "力学"], ["O4", "物理学"], ["O6", "化学"], ["O7", "晶体学"],
  ["P1", "天文学"], ["P2", "测绘学"], ["P4", "大气科学（气象学）"], ["P5", "地质学"], ["P7", "海洋学"], ["P9", "自然地理学"],
  ["Q1", "普通生物学"], ["Q2", "细胞生物学"], ["Q3", "遗传学"], ["Q5", "生物化学"],
  ["Q7", "分子生物学"], ["Q93", "微生物学"], ["Q94", "植物学"], ["Q95", "动物学"],
  ["R1", "预防医学、卫生学"], ["R2", "中国医学"], ["R3", "基础医学"], ["R4", "临床医学"],
  ["R5", "内科学"], ["R6", "外科学"], ["R71", "妇产科学"], ["R72", "儿科学"], ["R73", "肿瘤学"], ["R9", "药学"],
  ["S1", "农业基础科学"], ["S2", "农业工程"], ["S4", "植物保护"], ["S5", "农作物"],
  ["S6", "园艺"], ["S7", "林业"], ["S9", "水产、渔业"],
  ["TB", "一般工业技术"], ["TD", "矿业工程"], ["TE", "石油、天然气工业"], ["TF", "冶金工业"],
  ["TG", "金属学与金属工艺"], ["TH", "机械、仪表工业"], ["TJ", "武器工业"], ["TK", "能源与动力工程"],
  ["TL", "原子能技术"], ["TM", "电工技术"], ["TN", "电子技术、通信技术"], ["TP", "自动化技术、计算机技术"],
  ["TP18", "人工智能理论"], ["TP181", "自动推理、机器学习"], ["TP3", "计算技术、计算机技术"],
  ["TP31", "计算机软件"], ["TP311", "程序设计、软件工程"], ["TP311.1", "程序设计"],
  ["TP311.12", "数据结构"], ["TP311.13", "数据库理论与系统"], ["TP311.132", "数据库系统（按类型分）"],
  ["TP311.132.3", "关系数据库"], ["TP312", "程序语言、算法语言"], ["TP316", "操作系统"],
  ["TP39", "计算机的应用"], ["TQ", "化学工业"], ["TS", "轻工业、手工业、生活服务业"], ["TU", "建筑科学"], ["TV", "水利工程"],
  ["U1", "综合运输"], ["U2", "铁路运输"], ["U4", "公路运输"], ["U6", "水路运输"],
  ["V2", "航空"], ["V4", "航天（宇宙航行）"], ["X1", "环境科学基础理论"], ["X5", "环境污染及其防治"], ["X9", "安全科学"],
  ["Z1", "丛书"], ["Z2", "百科全书、类书"], ["Z3", "辞典"], ["Z5", "年鉴、年刊"], ["Z6", "期刊、连续性出版物"],
]);

// 简表中的并列项可能与前一类共享数字前缀。
const PARENT_OVERRIDES = new Map([["A49", "A"], ["F49", "F"], ["F59", "F"]]);

/** @param {string} code @param {string} name @returns {[string, string]} */
function option(code, name) {
  return [code, code + " - " + name];
}

export const LIBRARY_CLASS_GROUP_OPTIONS = GROUPS.map(([code, name]) => option(code, name));
export const LIBRARY_CLASS_OPTIONS_BY_GROUP = Object.fromEntries(GROUPS.map(([group]) => [
  group,
  [...CLASSES.entries()].filter(([code]) => code[0] === group)
    .sort(([left], [right]) => left.localeCompare(right, "en"))
    .map(([code, name]) => ({ value: code, label: option(code, name)[1] })),
]));

/** @param {string} value */
export function isListedLibraryClass(value) {
  return CLASSES.has(value);
}

/** @param {string} code */
function describeClass(code) {
  return option(code, CLASSES.get(code) ?? "")[1];
}

/**
 * 类号有自己的分隔语法，应直接读取原文以免将索书号或复分号误合并进数字。
 * @param {string} raw @param {boolean} [allowUnlisted]
 * @returns {import("./types.js").Interpretation | null}
 */
export function interpretLibraryClassification(raw, allowUnlisted = false) {
  const value = normalizeNumber(raw)
    .replace(/^(?:CLC|中图法分类号|中图分类号|分类号):?/, "")
    .replace(/[·•。]/g, ".");
  const match = /^([A-Z]{1,2})((?:\d{3}\.)*\d{1,12}|)$/.exec(value);
  if (!match) return null;
  const [, letters, separatedDigits] = match;
  if (!CLASSES.has(letters)) return null;
  const digits = separatedDigits.replaceAll(".", "");
  if (digits.length > 12) return null;
  const groupedDigits = digits.replace(/(\d{3})(?=\d)/g, "$1.");
  const standard = letters + groupedDigits;
  const exact = CLASSES.has(standard);
  if (!exact && !allowUnlisted) return null;

  const hierarchy = [];
  for (let prefix = standard; prefix; prefix = PARENT_OVERRIDES.get(prefix) ?? prefix.slice(0, -1)) {
    if (CLASSES.has(prefix)) hierarchy.unshift(prefix);
  }
  return {
    typeId: LIBRARY_CLASSIFICATION_ID,
    title: "中国图书馆分类法分类号",
    normalized: standard,
    tone: exact ? "valid" : "warning",
    status: exact ? "已收录类目" : "细分类号未收录",
    fields: [
      { label: "分类号", value: standard },
      { label: "类目名称", value: exact ? (CLASSES.get(standard) ?? "") : "本地目录未收录" },
      { label: "分类层级", value: hierarchy.map(describeClass).join(" / "), wide: true },
    ],
    notes: exact ? [] : ["仅显示已收录的上位类，请用第五版详表核对完整类号。"],
  };
}
