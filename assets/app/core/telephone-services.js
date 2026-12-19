const MOBILE = "中国移动";
const UNICOM = "中国联通";
const TELECOM = "中国电信";

const chargeGroups = {
  "4000": UNICOM, "4001": MOBILE, "4006": UNICOM, "4007": MOBILE, "4008": TELECOM, "4009": TELECOM,
  "8000": UNICOM, "8001": MOBILE, "8006": "", "8007": MOBILE, "8008": "", "8009": TELECOM,
};
export const CHARGE_GROUPS = Object.entries(chargeGroups);

// 工信部编号计划附件三。两个混合号段以六位号段区分基础运营商。
const unicom8006 = /^(?:0\d|10|22|24|26|31|35|37|4\d|53|6\d|8[0-468])$/;
const telecom8008 = /^(?:07|20|28|30|40|5[78]|6[89]|7[6-9]|80|86|89|9[1-57])$/;

/** @param {string} block 六位智能网号段 */
export function chargeBlockCarrier(block) {
  const group = block.slice(0, 4);
  const tail = block.slice(4);
  if (group === "8006") return unicom8006.test(tail) ? UNICOM : TELECOM;
  if (group === "8008") return telecom8008.test(tail) ? TELECOM : UNICOM;
  return CHARGE_GROUPS.find(([code]) => code === group)?.[1] ?? "";
}

/** @param {string} digits */
export function formatChargeTelephone(digits) {
  return digits.length === 10 ? `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}` : digits;
}

// 公开的固定服务号码。用于精确解读和在生成表单回显既定号码。
export const PUBLIC_SHORT_NUMBERS = new Map([
  ["110", "公安报警"], ["114", "电话号码查询"], ["119", "火警"], ["120", "医疗急救"], ["122", "道路交通事故报警"],
  ["10000", "中国电信客户服务"], ["10010", "中国联通客户服务"], ["10086", "中国移动客户服务"], ["10099", "中国广电客户服务"],
  ["11183", "中国邮政 EMS 客户服务"], ["11185", "中国邮政客户服务"],
  ["12110", "公安短信报警"], ["12122", "高速公路救援"], ["12123", "公安交管服务"],
  ["12306", "铁路客户服务"], ["12315", "市场监管投诉举报"], ["12321", "网络不良与垃圾信息举报"],
  ["12328", "交通运输服务监督"], ["12333", "人力资源和社会保障服务"], ["12340", "社情民意调查"],
  ["12345", "政务服务便民热线"], ["12348", "公共法律服务"], ["12360", "海关服务热线"],
  ["12367", "移民管理服务"], ["12368", "诉讼服务热线"], ["12366", "纳税缴费服务热线"],
  ["12381", "工业和信息化公共服务"], ["12395", "水上遇险求救"], ["12398", "能源监管热线"],
  ["95110", "中国海警报警"], ["96110", "反诈预警劝阻"],
]);

/** @type {Array<[RegExp, number, number, string]>} */
const SMS_RANGES = [
  [/^1062/, 8, 8, "省内经营性短信服务"],
  [/^1063[0-4]/, 8, 20, "省内非经营性短信接入平台"],
  [/^1063[5-8]/, 12, 12, "省内非经营性短信服务"],
  [/^10639/, 8, 8, "省内公益短信服务"],
  [/^1065/, 5, 20, "基础电信运营商自营短信服务"],
  [/^1066/, 8, 20, "跨省或全国经营性短信服务"],
  [/^(?:1068|1069[0-4])/, 8, 20, "跨省或全国非经营性短信接入平台"],
  [/^1069[68]/, 12, 12, "跨省或全国非经营性短信服务"],
  [/^10699/, 8, 8, "跨省或全国公益短信服务"],
];

/** @param {string} network @param {string} hlr */
export function isOrdinaryMobileHlr(network, hlr) {
  return /^\d{4}$/.test(hlr) && !(network === "134" && hlr.startsWith("9"));
}

/** @param {string} network */
export function isSpecialMobileNetwork(network) {
  return ["146", "148", "149", "174"].includes(network);
}

export const SATELLITE_GENERATOR_PREFIXES = /** @type {const} */ ([
  ["1349", "卫星移动通信"],
  ...Array.from({ length: 6 }, (_, digit) => /** @type {const} */ ([`1740${digit}`, "中国电信 · 天通卫星移动通信"])),
]);
export const IOT_GENERATOR_PREFIXES = /** @type {const} */ ([
  ["1400", "中国联通（13 位）"], ["1410", "中国电信（13 位）"], ["1440", "中国移动（13 位）"],
  ["146", "中国联通（11 位）"], ["148", "中国移动（11 位）"], ["149", "中国电信（11 位）"],
]);

/** @param {string} digits @param {number} prefixLength */
export function formatSatelliteTelephone(digits, prefixLength = digits.startsWith("174") ? 5 : 4) {
  return digits.length === 7 ? `${digits.slice(0, prefixLength)} ${digits.slice(prefixLength)}`
    : digits.length === 11
    ? `${digits.slice(0, prefixLength)} ${digits.slice(prefixLength, 7)} ${digits.slice(7)}`
    : digits;
}

/** @param {string} digits */
export function formatIotTelephone(digits) {
  return digits.length === 13 ? `${digits.slice(0, 5)} ${digits.slice(5, 9)} ${digits.slice(9)}`
    : formatSatelliteTelephone(digits, 3);
}

/**
 * @param {string} category
 * @param {string} standard
 * @param {Array<{label: string, value: string}>} fields
 * @param {string} note
 * @param {string} [international]
 * @param {string} [standardLabel]
 * @returns {import("./registry.js").RuleDetails}
 */
function service(category, standard, fields, note, international, standardLabel = "电话号码（国内）") {
  return {
    title: `电话号码 – ${category}`,
    standard,
    standardLabel,
    alternateStandards: international ? [{ label: "电话号码（国际）", value: international }] : [],
    fields: [{ label: "电话号码类别", value: category }, ...fields],
    note,
  };
}

/** @param {string} body */
export function parseTelephoneService(body) {
  const access = body.slice(0, 3);
  const group = body.slice(0, 4);
  const length = body.length;
  if (access === "400" || access === "800") {
    const groupEntry = CHARGE_GROUPS.find(([code]) => code === group);
    if (length !== 3 && (!groupEntry || ![4, 6, 10].includes(length))) return null;
    const category = access === "400" ? "400 主被叫分摊付费号码" : "800 被叫集中付费号码";
    const carrier = length >= 6 ? chargeBlockCarrier(body.slice(0, 6)) : groupEntry?.[1];
    return service(category, formatChargeTelephone(body), [
      { label: "业务接入码", value: access },
      ...(length >= 6 ? [{ label: "数据库标识码", value: body.slice(3, 6) }] : []),
      ...(carrier ? [{ label: "号段分配运营商", value: carrier }] : []),
      ...(length === 10 ? [{ label: "用户号码", value: body.slice(6) }] : []),
    ], "按编号计划解读国内智能网号码。号码本身不能确认企业身份或境外能否拨通。");
  }

  const hotline = PUBLIC_SHORT_NUMBERS.get(body);
  if (hotline) {
    return service("服务短号码", body, [{ label: "服务用途", value: hotline }], body === "12110"
      ? "这是短信报警接入号码。"
      : "按公开服务用途解读。实际接入和服务范围由当地网络与主管部门确定。",
    undefined, body === "12110" ? "短信接入号码" : undefined);
  }
  const shortService = /^(?:95[356]\d{2,3})$/.test(body) ? "全国客户服务短号码"
    : /^(?:95[0147]\d{2,10}|952\d{3,10})$/.test(body) ? "全国电信业务接入号码"
    : /^96\d{3,11}$/.test(body) ? "省内服务短号码或电信业务接入号码"
    : /^123\d{2}$/.test(body) ? "政府公务类短号码"
    : /^121\d{2}$/.test(body) ? "社会服务类短号码"
    : /^100[0-689]\d$/.test(body) ? "电信运营企业客户服务号码"
    : /^(?:101|102|116|118|125|163|168|169|179)\d{2}$/.test(body) ? "电信业务接入短号码"
    : /^(?:200|201|10800\d|108[1-9])$/.test(body) ? "电话卡或受话付费业务接入码" : "";
  if (shortService) {
    return service("服务短号码", body, [{ label: "规划用途", value: shortService }],
      "仅依据号段和位长解读，号码是否核配、扩展位长是否获批及实际使用单位以主管部门为准。");
  }

  if (access === "700" && [11, 15].includes(length)) {
    return service("号码保护服务号码", formatProtectedTelephone(body), [
      { label: "业务接入码", value: "700" },
      { label: "业务台号码", value: body.slice(0, 11) },
      ...(length === 15 ? [{ label: "扩展号码", value: body.slice(11) }] : []),
    ], "700 号码保护业务的管理位长为 11 位，使用位长为 15 位。仅凭号码无法查询所关联的电话号码或平台。");
  }
  const legacy = /^(?:600[68]\d{2}|6007(?:0[1-9]|1\d|20)|6009[12]\d)$/.test(body.slice(0, 6)) && length >= 6 && length <= 13
    ? (group === "6009" ? "国际虚拟专用网业务接入号码" : "国内虚拟专用网业务接入号码")
    : /^(?:7008\d{2}|7007(?:0[1-9]|1\d|20))$/.test(body.slice(0, 6)) && [6, 12, 13].includes(length)
      ? "通用个人通信业务号码" : "";
  if (legacy || length === 3 && (access === "600" || access === "700")) {
    const usage = legacy || (access === "600" ? "虚拟专用网业务" : "通用个人通信业务或号码保护服务");
    return service("智能网业务号码", body, [
      { label: "业务接入码", value: access }, { label: "规划用途", value: usage },
      ...(legacy ? [{ label: "数据库标识码", value: body.slice(3, 6) }, { label: "号段分配运营商", value: /[67]007/.test(group) ? MOBILE : group.endsWith("8") ? TELECOM : UNICOM }] : []),
    ], "按公布的业务编号计划解读，实际号码分配与开通状态以主管部门或运营商为准。");
  }

  if (group === "1349" || access === "174") {
    if (![3, 4, 5, 7, 11].includes(length) || (access === "174" && length > 3 && !/^174[0-5]/.test(body))) return null;
    const emergency = /^174(?:0[6-9]|1[0-2])/.test(body);
    const prefixLength = body.startsWith("174") && length >= 5 ? 5 : Math.min(length, 4);
    const standard = formatSatelliteTelephone(body, prefixLength);
    return service("卫星移动通信号码", standard, [
      { label: "卫星移动通信网号段", value: body.slice(0, prefixLength) },
      ...(emergency ? [{ label: "规划用途", value: "国家应急通信" }]
        : /^174[0-5]/.test(body) ? [{ label: "服务网络", value: "中国电信 · 天通卫星移动通信" }] : []),
    ], "按卫星移动通信专用号段解读。", length === 11 ? `+86 ${standard}` : undefined);
  }

  const longIot = /^14[0-4]\d{0,10}$/.test(body) && [3, 5, 13].includes(length);
  const shortIot = /^14[689]\d{0,8}$/.test(body) && [3, 7, 11].includes(length);
  const machine = /^1064\d{0,9}$/.test(body) && [4, 5, 13].includes(length);
  if (longIot || shortIot || machine) {
    const carrier = IOT_GENERATOR_PREFIXES.find(([code]) => body.startsWith(code))?.[1].split("（")[0];
    return service(machine ? "机器通信号码" : "物联网号码", machine ? body : formatIotTelephone(body), [
      { label: "接入号段", value: body.slice(0, shortIot ? 3 : 5) },
      ...(carrier ? [{ label: "号段分配运营商", value: carrier }] : []),
    ], machine ? "1064 机器通信号码仅用于非语音业务。" : "按物联网规划解读，终端支持的业务取决于运营商和套餐。",
    undefined, "号码");
  }

  const sms = SMS_RANGES.find(([pattern, minimum, maximum]) =>
    pattern.test(body) && length >= minimum && length <= maximum);
  if (sms) {
    return service("短消息服务接入代码", body, [
      { label: "业务号段", value: body.slice(0, ["1063", "1069"].includes(group) ? 5 : 4) },
      { label: "规划用途", value: sms[3] },
    ], "106 号段用于短信服务。结构相符不能确认发信单位或短信内容的真实性。", undefined, "短信接入代码");
  }
  return null;
}

/** @param {string} digits */
export function formatProtectedTelephone(digits) {
  return [digits.slice(0, 3), digits.slice(3, 7), digits.slice(7, 11), digits.slice(11)].filter(Boolean).join(" ");
}
