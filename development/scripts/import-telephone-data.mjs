import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { REGION_ROWS } from "./region-data.mjs";

const root = resolve(import.meta.dirname, "../..");
const fixedSource = process.argv[2];
const mobileSource = process.argv[3];
const carrierSource = process.argv[4];

if (!fixedSource || !mobileSource || !carrierSource) {
  throw new Error("用法：node scripts/import-telephone-data.mjs <district-code.json> <phone.dat> <CarrierCatalog.php>");
}

await generateFixedAreaData(fixedSource);
await generateMobileData(mobileSource);

async function generateFixedAreaData(source) {
  const sourceRows = JSON.parse(await readFile(source, "utf8"));
  const activeRegions = REGION_ROWS.filter((row) => row[5] === "active");
  const regionByName = new Map(activeRegions.map((row) => [row[1], row]));
  const historicalRegionByName = new Map(REGION_ROWS.map((row) => [row[1], row]));
  const namesByCode = new Map();

  for (const { code, name } of sourceRows) {
    const names = namesByCode.get(code) ?? new Set();
    names.add(name);
    namesByCode.set(code, names);
  }

  // 已实施的本地网合并。
  const mergedAreas = new Map([
    ["024", ["沈阳市", "抚顺市", "本溪市", "铁岭市"]],
    ["028", ["成都市", "眉山市", "资阳市"]],
    ["029", ["西安市", "咸阳市"]],
    ["0371", ["郑州市", "开封市"]],
    ["0531", ["济南市"]],
    ["0558", ["阜阳市", "亳州市"]],
    ["0731", ["长沙市", "株洲市", "湘潭市"]],
    ["0851", ["贵阳市", "遵义市", "安顺市"]],
    ["0898", ["海南省"]],
  ]);
  const retiredAreas = new Map([
    ["0378", "河南省 / 开封市"],
    ["0397", "河南省 / 潢川县、新县、息县、固始县、淮滨县、商城县、光山县"],
    ["0410", "辽宁省 / 铁岭市"],
    ["0413", "辽宁省 / 抚顺市"],
    ["0414", "辽宁省 / 本溪市"],
    ["0440", "吉林省 / 珲春市"],
    ["0448", "吉林省 / 梅河口市、辉南县、柳河县"],
    ["0450", "黑龙江省 / 阿城市"],
    ["0520", "江苏省 / 常熟市、张家港市、昆山市、太仓市"],
    ["0565", "安徽省 / 巢湖市"],
    ["0634", "山东省 / 莱芜市"],
    ["0661", "广东省 / 潮阳市"],
    ["0732", "湖南省 / 湘潭市"],
    ["0733", "湖南省 / 株洲市"],
    ["0765", "广东省 / 顺德市"],
    ["0810", "四川省 / 涪陵市"],
    ["0811", "四川省 / 重庆市"],
    ["0814", "四川省 / 永川地区"],
    ["0815", "四川省 / 温江地区"],
    ["0819", "四川省 / 万县市"],
    ["0829", "四川省 / 黔江地区"],
    ["0852", "贵州省 / 遵义市"],
    ["0853", "贵州省 / 安顺市"],
    ["0881", "云南省 / 东川市"],
    ["0890", "海南省 / 儋州本地网"],
    ["0899", "海南省 / 三亚本地网"],
    ["0910", "陕西省 / 咸阳市"],
    ["0978", "青海省 / 门源回族自治县"],
  ]);

  for (const [code, names] of mergedAreas) namesByCode.set(code, new Set(names));
  namesByCode.set("0832", new Set(["内江市"]));
  namesByCode.set("0833", new Set(["乐山市"]));
  // 0567 为镜像表中的未启用规划区号；亳州实际使用 0558。
  namesByCode.delete("0567");
  for (const code of retiredAreas.keys()) namesByCode.delete(code);

  const bucketOrder = ["beijing", "shenyang", "nanjing", "6", "wuhan", "chengdu", "xian"];
  const directAreas = new Set(["020", "021", "022", "023"]);
  const buckets = new Map(bucketOrder.map((bucket) => [bucket, []]));

  for (const [code, nameSet] of [...namesByCode].sort(([left], [right]) => left.localeCompare(right))) {
    if (directAreas.has(code)) continue;
    if (!/^0\d{2,3}$/.test(code)) continue;
    const grouped = new Map();
    for (const name of nameSet) {
      const region = regionByName.get(name) ?? historicalRegionByName.get(name);
      const province = region?.[3] ?? (name.endsWith("省") ? name : "其他地区");
      const names = grouped.get(province) ?? [];
      if (name === province) names.push("");
      else names.push(name);
      grouped.set(province, names);
    }
    const display = [...grouped]
      .map(([province, names]) => names.every((name) => !name) ? province : `${province} / ${names.filter(Boolean).join("、")}`)
      .join("；");
    buckets.get(fixedAreaBucket(code))?.push([code, display, false]);
  }

  for (const [code, display] of retiredAreas) {
    buckets.get(fixedAreaBucket(code))?.push([code, display, true]);
  }

  const fixedOutput = resolve(root, "assets/data/telephone/fixed-areas");
  await rm(fixedOutput, { recursive: true, force: true });
  await mkdir(fixedOutput, { recursive: true });
  for (const [bucket, rows] of buckets) {
    const centerCode = new Map([
      ["beijing", "010"],
      ["shenyang", "024"], ["nanjing", "025"], ["wuhan", "027"], ["chengdu", "028"],
      ["xian", "029"],
    ]).get(bucket);
    rows.sort((left, right) => {
      if (left[0] === centerCode) return -1;
      if (right[0] === centerCode) return 1;
      return telephoneCodeCompare(left[0], right[0]);
    });
    const sourceText = `// @ts-nocheck\n// 由 development/scripts/import-telephone-data.mjs 生成。\nexport const TELEPHONE_FIXED_AREA_ROWS = ${JSON.stringify(rows)};\n`;
    await writeFile(resolve(fixedOutput, `${bucket}.js`), sourceText);
  }
  await Promise.all(["beijing", "shanghai", "tianjin", "chongqing", "shenyang", "nanjing", "6", "wuhan", "chengdu", "xian", "guangzhou"].map((bucket) => (
    rm(resolve(root, `assets/data/telephone-fixed-areas-${bucket}.js`), { force: true })
  )));
  const total = [...buckets.values()].reduce((sum, rows) => sum + rows.length, 0);
  console.log(`固定电话区号：${total - retiredAreas.size + directAreas.size} 个现行区号（${directAreas.size} 个直接路由）、${retiredAreas.size} 个撤销区号，${buckets.size} 个分片`);
}

function fixedAreaBucket(code) {
  const centers = new Map([
    ["010", "beijing"],
    ["024", "shenyang"], ["025", "nanjing"], ["027", "wuhan"], ["028", "chengdu"],
    ["029", "xian"],
  ]);
  if (centers.has(code)) return centers.get(code);
  return new Map([
    ["3", "beijing"], ["4", "shenyang"], ["5", "nanjing"], ["6", "6"],
    ["7", "wuhan"], ["8", "chengdu"], ["9", "xian"],
  ]).get(code[1]);
}

function telephoneCodeCompare(left, right) {
  const rank = (value) => [...value.slice(1)].map((digit) => digit === "0" ? ":" : digit).join("");
  return rank(left).localeCompare(rank(right));
}

async function generateMobileData(source) {
  const data = await readFile(source);
  if (data.toString("ascii", 0, 4) !== "JPHN") throw new Error("phone.dat 文件头无效");
  const count = data.readUInt32LE(8);
  const indexOffset = data.readUInt32LE(12);
  const dictionaryOffset = data.readUInt32LE(20);
  const dictionaryCount = data.readUInt32LE(28);
  const regions = readMobileRegions(data, dictionaryOffset, dictionaryCount);

  const networkGroups = {
    "china-mobile": {
      name: "中国移动",
      prefixes: ["134", "135", "136", "137", "138", "139", "147", "148", "150", "151", "152", "157", "158", "159", "172", "178", "182", "183", "184", "187", "188", "195", "197", "198"],
    },
    "china-unicom": {
      name: "中国联通",
      prefixes: ["130", "131", "132", "145", "146", "155", "156", "166", "175", "176", "185", "186", "196"],
    },
    "china-telecom": {
      name: "中国电信",
      prefixes: ["133", "149", "153", "173", "174", "177", "180", "181", "189", "190", "191", "193", "199"],
    },
    other: {
      name: "其他运营商",
      prefixes: ["162", "165", "167", "170", "171", "192"],
    },
  };
  const groupByPrefix = new Map(Object.entries(networkGroups).flatMap(([group, value]) => value.prefixes.map((prefix) => [prefix, group])));
  const denseRows = new Map([...groupByPrefix].map(([prefix]) => [prefix, {
    cities: new Uint16Array(10000).fill(0xffff),
    carriers: new Uint8Array(10000),
  }]));

  for (let index = 0; index < count; index += 1) {
    const offset = indexOffset + index * 10;
    const prefix7 = String(data.readUInt32LE(offset));
    const prefix3 = prefix7.slice(0, 3);
    const row = denseRows.get(prefix3);
    if (!row || prefix7.length !== 7) continue;
    const hlr = Number(prefix7.slice(3));
    const cityId = data.readUInt32LE(offset + 4);
    const carrierId = data.readUInt16LE(offset + 8);
    if (cityId >= regions.length || carrierId > 255) continue;
    row.cities[hlr] = cityId;
    row.carriers[hlr] = carrierId;
  }

  const carrierNames = parseCarrierNames(await readFile(carrierSource, "utf8"));
  const { provinceSortCodes, citySortCodes } = createAdministrativeSortCodes();
  const mobileOutput = resolve(root, "assets/data/telephone/mobile");
  const hlrOutput = resolve(root, "assets/data/telephone/mobile-hlr");
  await rm(hlrOutput, { recursive: true, force: true });
  await mkdir(mobileOutput, { recursive: true });
  await mkdir(hlrOutput, { recursive: true });

  const regionSource = `// @ts-nocheck\n// 手机号码归属地字典；由 development/scripts/import-telephone-data.mjs 生成。\nexport const TELEPHONE_MOBILE_REGIONS = ${JSON.stringify(regions)};\nexport const TELEPHONE_CARRIER_NAMES = ${JSON.stringify(carrierNames)};\n`;
  await writeFile(resolve(mobileOutput, "regions.js"), regionSource);

  const networkRows = Object.entries(networkGroups).flatMap(([group, details]) => details.prefixes
    .map((prefix) => [prefix, networkDescription(prefix, details.name), group]));
  const networkSource = `// @ts-nocheck\n// 公众移动通信网网号索引；由 development/scripts/import-telephone-data.mjs 生成。\nexport const TELEPHONE_MOBILE_NETWORK_ROWS = ${JSON.stringify(networkRows)};\n`;
  await writeFile(resolve(mobileOutput, "networks.js"), networkSource);

  for (const [prefix, dense] of denseRows) {
    const prefixOutput = resolve(hlrOutput, prefix);
    await mkdir(prefixOutput, { recursive: true });
    const shards = Array.from({ length: 10 }, () => ({}));
    const regionIndex = {};
    for (let index = 0; index < 10000; index += 1) {
      const cityId = dense.cities[index];
      const carrierId = dense.carriers[index];
      if (cityId === 0xffff || !carrierId) continue;
      const hlr = String(index).padStart(4, "0");
      const digit = hlr[0];
      shards[Number(digit)][hlr.slice(1)] = cityId * 256 + carrierId;
      const [province, city] = splitMobileRegion(regions[cityId]);
      const provinceSortCode = provinceSortCodes.get(province) ?? "999999";
      const citySortCode = citySortCodes.get(`${province}/${city}`) ?? `${provinceSortCode.slice(0, 2)}9999`;
      regionIndex[province] ??= {};
      regionIndex[province][city] ??= [cityId, new Set(), provinceSortCode, citySortCode];
      regionIndex[province][city][1].add(digit);
    }
    const serialIndex = Object.fromEntries(Object.entries(regionIndex).map(([province, cities]) => [
      province,
      Object.fromEntries(Object.entries(cities).map(([city, [cityId, digits, provinceCode, cityCode]]) => [city, [cityId, [...digits].sort(), provinceCode, cityCode]])),
    ]));
    await writeFile(resolve(prefixOutput, "regions.js"), `// @ts-nocheck\n// 网号 ${prefix} 的 HLR 地区索引。\nexport const TELEPHONE_MOBILE_HLR_REGION_INDEX = ${JSON.stringify(serialIndex)};\n`);
    await Promise.all(shards.map((rows, digit) => writeFile(
      resolve(prefixOutput, `${digit}.js`),
      `// @ts-nocheck\n// 网号 ${prefix}、HLR 首位 ${digit} 的稀疏哈希分片。\nexport const TELEPHONE_MOBILE_HLR_MAP = ${JSON.stringify(rows)};\n`,
    )));
  }

  const prefixes = [...denseRows.keys()];
  const shardRoutes = prefixes.flatMap((prefix) => Array.from({ length: 10 }, (_, digit) => (
    `  ["${prefix}${digit}", () => retryModuleImport("data/telephone/mobile-hlr/${prefix}/${digit}.js", () => import("./${prefix}/${digit}.js"))]`
  ))).join(",\n");
  const indexRoutes = prefixes.map((prefix) => `  ["${prefix}", () => retryModuleImport("data/telephone/mobile-hlr/${prefix}/regions.js", () => import("./${prefix}/regions.js"))]`).join(",\n");
  await writeFile(resolve(hlrOutput, "routes.js"), `// @ts-nocheck\nimport { retryModuleImport } from "../../../app/module-retry.js";\n// 移动 HLR 按网号及首位数字的按需路由。\nexport const TELEPHONE_MOBILE_HLR_LOADERS = new Map([\n${shardRoutes}\n]);\nexport const TELEPHONE_MOBILE_HLR_INDEX_LOADERS = new Map([\n${indexRoutes}\n]);\n`);

  await Promise.all(prefixes.map((prefix) => rm(resolve(root, `assets/data/telephone-mobile-hlr-${prefix}.js`), { force: true })));
  await Promise.all([
    rm(resolve(root, "assets/data/telephone-mobile-regions.js"), { force: true }),
    rm(resolve(root, "assets/data/telephone-mobile-networks.js"), { force: true }),
  ]);
  console.log(`移动电话归属地：${count} 条源记录，1 个网号索引，${denseRows.size * 10} 个 HLR 哈希分片`);
}

function createAdministrativeSortCodes() {
  const provinceSortCodes = new Map();
  const citySortCodes = new Map();
  for (const row of REGION_ROWS) {
    const [code, name, level, province, prefecture, status] = row;
    if (status !== "active") continue;
    if (level === "province") provinceSortCodes.set(name, code);
    if (!province) continue;
    for (const city of new Set([name, prefecture].filter(Boolean))) {
      const key = `${province}/${city}`;
      const existing = citySortCodes.get(key);
      if (!existing || Number(code) < Number(existing)) citySortCodes.set(key, code);
    }
  }
  return { provinceSortCodes, citySortCodes };
}

function splitMobileRegion(region) {
  const [province, city = province] = region.split(" / ");
  return [province, city];
}

function readMobileRegions(data, dictionaryOffset, count) {
  let offset = dictionaryOffset;
  const rows = [];
  for (let index = 0; index < count; index += 1) {
    let length = data.readUInt16LE(offset);
    offset += 2;
    const province = data.toString("utf8", offset, offset + length);
    offset += length;
    length = data.readUInt16LE(offset);
    offset += 2;
    const city = data.toString("utf8", offset, offset + length);
    offset += length;
    rows.push(formatMobileRegion(province, city));
  }
  return rows;
}

function formatMobileRegion(province, city) {
  const provinceNames = new Map([
    ["北京", "北京市"], ["天津", "天津市"], ["上海", "上海市"], ["重庆", "重庆市"],
    ["内蒙古", "内蒙古自治区"], ["广西", "广西壮族自治区"], ["西藏", "西藏自治区"],
    ["宁夏", "宁夏回族自治区"], ["新疆", "新疆维吾尔自治区"],
  ]);
  const fullProvince = provinceNames.get(province) ?? `${province}省`;
  if (["北京", "天津", "上海", "重庆"].includes(province) && city === province) return fullProvince;
  const specialCities = new Map([
    ["阿拉善", "阿拉善盟"], ["锡盟", "锡林郭勒盟"], ["兴安", "兴安盟"], ["延边", "延边朝鲜族自治州"],
    ["恩施", "恩施土家族苗族自治州"], ["湘西", "湘西土家族苗族自治州"], ["黔东南", "黔东南苗族侗族自治州"],
    ["黔南", "黔南布依族苗族自治州"], ["黔西南", "黔西南布依族苗族自治州"], ["西双版纳", "西双版纳傣族自治州"],
    ["大理", "大理白族自治州"], ["德宏", "德宏傣族景颇族自治州"], ["怒江", "怒江傈僳族自治州"],
    ["迪庆", "迪庆藏族自治州"], ["临夏", "临夏回族自治州"], ["甘南", "甘南藏族自治州"],
    ["海北", "海北藏族自治州"], ["黄南", "黄南藏族自治州"], ["海南", "海南藏族自治州"],
    ["果洛", "果洛藏族自治州"], ["玉树", "玉树藏族自治州"], ["昌吉", "昌吉回族自治州"],
    ["博州", "博尔塔拉蒙古自治州"], ["巴州", "巴音郭楞蒙古自治州"], ["克州", "克孜勒苏柯尔克孜自治州"],
    ["伊犁", "伊犁哈萨克自治州"], ["大兴安岭", "大兴安岭地区"], ["神农架", "神农架林区"],
    ["图木", "图木舒克市"],
  ]);
  const fullCity = specialCities.get(city) ?? (/市|地区|盟|自治州|林区$/.test(city) ? city : `${city}市`);
  return `${fullProvince} / ${fullCity}`;
}


function parseCarrierNames(source) {
  return [...source.matchAll(/^\s*(\d+)\s*=>\s*'([^']+)'/gm)].map((match) => [Number(match[1]), match[2]]);
}

function networkDescription(prefix, defaultName) {
  if (prefix === "192") return "中国广电";
  if (["162", "165", "167", "170", "171"].includes(prefix)) return "移动通信转售（虚拟运营商）";
  return defaultName;
}
