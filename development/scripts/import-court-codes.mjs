import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { REGION_ROWS } from "./region-data.mjs";

const [, , htmlPath, updates2015Path, updates2016Path, military2016Path] = process.argv;
if (!htmlPath) {
  throw new Error("用法：node scripts/import-court-codes.mjs <各级法院代字表.html> [2015调整表.html] [2016调整表.html] [2016军事法院代字表.html]");
}

const root = resolve(import.meta.dirname, "../..");
const source = await readFile(htmlPath, "utf8");
const tables = parseTables(source);
const militaryTables = military2016Path ? parseTables(await readFile(military2016Path, "utf8")) : tables;

const civilTable = tables.find((rows) => rows[0]?.[0] === "法院名称" && rows[0]?.[1] === "法院代字");
const militaryTable = militaryTables.find((rows) => rows[0]?.[0] === "法院名称" && rows[0]?.[2] === "法院代字");
if (!civilTable || !militaryTable) throw new Error("未找到各级法院代字表或军事法院代字表");

const routeDefinitions = [
  ["最高法", "highest", "", []],
  ["京", "11", "北京市", ["北京"]],
  ["津", "12", "天津市", ["天津"]],
  ["冀", "13", "河北省", ["河北"]],
  ["晋", "14", "山西省", ["山西"]],
  ["内", "15", "内蒙古自治区", ["内蒙古"]],
  ["辽", "21", "辽宁省", ["辽宁"]],
  ["吉", "22", "吉林省", ["吉林"]],
  ["黑", "23", "黑龙江省", ["黑龙江"]],
  ["沪", "31", "上海市", ["上海"]],
  ["苏", "32", "江苏省", ["江苏"]],
  ["浙", "33", "浙江省", ["浙江"]],
  ["皖", "34", "安徽省", ["安徽"]],
  ["闽", "35", "福建省", ["福建"]],
  ["赣", "36", "江西省", ["江西"]],
  ["鲁", "37", "山东省", ["山东"]],
  ["豫", "41", "河南省", ["河南"]],
  ["鄂", "42", "湖北省", ["湖北"]],
  ["湘", "43", "湖南省", ["湖南"]],
  ["粤", "44", "广东省", ["广东"]],
  ["桂", "45", "广西壮族自治区", ["广西"]],
  ["琼", "46", "海南省", ["海南"]],
  ["渝", "50", "重庆市", ["重庆"]],
  ["川", "51", "四川省", ["四川"]],
  ["黔", "52", "贵州省", ["贵州"]],
  ["云", "53", "云南省", ["云南"]],
  ["藏", "54", "西藏自治区", ["西藏"]],
  ["陕", "61", "陕西省", ["陕西"]],
  ["甘", "62", "甘肃省", ["甘肃"]],
  ["青", "63", "青海省", ["青海"]],
  ["宁", "64", "宁夏回族自治区", ["宁夏"]],
  ["新", "65", "新疆维吾尔自治区", ["新疆"]],
  ["兵", "corps", "", []],
  ["军", "military", "", []],
];

const routes = new Map(routeDefinitions.map(([prefix, bucket, province, aliases]) => [prefix, { bucket, province, aliases }]));
const regionRowsByCode = new Map();
for (const row of REGION_ROWS) {
  const records = regionRowsByCode.get(row[0]) ?? [];
  records.push(row);
  regionRowsByCode.set(row[0], records);
}
const ordinaryRows = civilTable.slice(1)
  .filter((row) => row.length >= 2 && row[1] && !row[1].startsWith("军"))
  .map(([name, rawCode, administrativeCode = "", , courtType = ""]) => {
    const code = compactCourtCode(rawCode);
    return [code, normalizeCourtName(name, code, administrativeCode, courtType)];
  });
const currentMilitaryRows = militaryTable.slice(1)
  .filter((row) => row.length >= 3 && compactCourtCode(row[2]).startsWith("军"))
  .map(([name, , rawCode]) => [compactCourtCode(rawCode), name]);

if (ordinaryRows.length !== 3514) throw new Error(`普通及兵团法院应为 3514 条，实际提取 ${ordinaryRows.length} 条`);
if (currentMilitaryRows.length !== 34) throw new Error(`现行军事法院应为 34 条，实际提取 ${currentMilitaryRows.length} 条`);
const courts = new Map([...ordinaryRows, ...currentMilitaryRows]);
for (const updatesPath of [updates2015Path, updates2016Path].filter(Boolean)) {
  const updateTables = parseTables(await readFile(updatesPath, "utf8"));
  const updatesTable = updateTables.find((table) => table[0]?.includes("原代字") && table[0]?.includes("新代字"));
  if (!updatesTable) throw new Error(`${updatesPath} 未找到法院代字调整表`);
  for (const update of parseCourtUpdates(updatesTable)) {
    const administrativeCode = inferAdministrativeCode(update.newCode);
    const normalizedName = normalizeCourtName(update.name, update.newCode, administrativeCode, "1");
    courts.set(update.newCode, normalizedName);
  }
}
const rows = [...courts];

const buckets = new Map(routeDefinitions.map(([, bucket]) => [bucket, []]));
for (const row of rows) {
  const route = routeForCode(row[0]);
  if (!route) throw new Error(`法院代字无法路由：${row[0]}`);
  buckets.get(route.bucket).push(row);
}
if ([...buckets.values()].some((bucketRows) => bucketRows.length === 0)) throw new Error("存在空的法院代字分片");

const expectedExamples = new Map([
  ["最高法", "中华人民共和国最高人民法院"],
  ["京0105", "北京市朝阳区人民法院"],
  ["沪72", "中华人民共和国上海海事法院"],
  ["琼9002", "海南省琼海市人民法院"],
  ["川3436", "四川省美姑县人民法院"],
  ["苏05", "江苏省苏州市中级人民法院"],
]);
for (const [code, expectedName] of expectedExamples) {
  if (courts.get(code) !== expectedName) throw new Error(`${code} 法院名称应为 ${expectedName}，实际为 ${courts.get(code)}`);
}

const courtOutput = resolve(root, "assets/data/courts");
await mkdir(courtOutput, { recursive: true });

const banner = "// @ts-nocheck\n// 本文件由 development/scripts/import-court-codes.mjs 生成；不要手工编辑。\n";
const sourceNote = "// 来源：最高人民法院法〔2015〕137号配套《各级法院代字表》、截至2016年2月26日的调整事项及法〔2016〕142号军事法院代字表。\n";
await Promise.all([...buckets].map(([bucket, bucketRows]) => writeFile(
  resolve(courtOutput, `court-codes-${bucket}.js`),
  `${banner}${sourceNote}// 按需加载分片 ${bucket}，共 ${bucketRows.length} 条。\nexport const COURT_ROWS = ${JSON.stringify(bucketRows)};\n`,
)));

console.log(`已生成 ${rows.length} 条法院代字记录，分为 ${buckets.size} 个按需加载分片：${[...buckets].map(([bucket, bucketRows]) => `${bucket}:${bucketRows.length}`).join("，")}。`);

function routeForCode(code) {
  if (code === "最高法") return routes.get("最高法");
  return routes.get(code[0]);
}

function inferAdministrativeCode(code) {
  const route = routeForCode(code);
  if (!/^\d{2}$/.test(route?.bucket ?? "")) return "";
  const numericPart = code.slice(1);
  if (!numericPart) return `${route.bucket}0000`;
  if (numericPart.length === 2) return `${route.bucket}${numericPart}00`;
  if (numericPart.length === 4) return `${route.bucket}${numericPart}`;
  return "";
}

function parseCourtUpdates(table) {
  const updates = [];
  for (const row of table.slice(1)) {
    if (![4, 5].includes(row.length)) continue;
    const [name, oldCodes, newCodes] = row.length === 5
      ? [row[1] || row[0], row[3], row[4]]
      : [row[0], row[2], row[3]];
    const parsedNewCodes = extractCourtCodes(newCodes);
    if (!name || parsedNewCodes.length !== 1) continue;
    updates.push({ name, oldCodes: extractCourtCodes(oldCodes), newCode: parsedNewCodes[0] });
  }
  return updates;
}

function extractCourtCodes(value) {
  return compactCourtCode(value).match(/[京津冀晋内辽吉黑沪苏浙皖闽赣鲁豫鄂湘粤桂琼渝川黔云藏陕甘青宁新兵军](?:\d{4}|\d{2})?/g) ?? [];
}

function compactCourtCode(value) {
  return value.replace(/\s+/g, "");
}

function withCountryPrefixForMaritimeCourt(name) {
  return name.endsWith("海事法院") && !name.startsWith("中华人民共和国")
    ? `中华人民共和国${name}`
    : name;
}

function normalizeCourtName(rawName, code, administrativeCode, courtType) {
  const name = rawName.replace(/\[\d+\]$/g, "").replace("中级人法院", "中级人民法院");
  if (code === "最高法") return "中华人民共和国最高人民法院";
  if (!administrativeCode) return withCountryPrefixForMaritimeCourt(name);
  const route = routeForCode(code);
  if (!route?.province) return withCountryPrefixForMaritimeCourt(name);
  const records = regionRowsByCode.get(administrativeCode) ?? [];
  const region = records.find((row) => row[5] === "active") ?? records.at(-1);
  const numericPart = code.slice(1);
  if (courtType === "1" && region) {
    if (!numericPart) return withCountryPrefixForMaritimeCourt(`${route.province}高级人民法院`);
    if (numericPart.length === 2 && region[2] === "prefecture") {
      return withCountryPrefixForMaritimeCourt(`${route.province}${region[1]}中级人民法院`);
    }
    if (numericPart.length === 4 && region[2] === "county") {
      const city = region[4];
      const cityStem = city.replace(/[市州盟地区]$/, "");
      const includeCity = city && city !== "直辖" && (name.includes(city) || (cityStem.length >= 2 && name.includes(cityStem))) ? city : "";
      return withCountryPrefixForMaritimeCourt(`${route.province}${includeCity}${region[1]}人民法院`);
    }
  }
  if (name.startsWith(route.province)) return withCountryPrefixForMaritimeCourt(name);
  const alias = route.aliases.find((candidate) => name.startsWith(candidate));
  const aliasIsPlaceName = alias && route.province === "吉林省" && name.startsWith("吉林市");
  const expandedName = alias && !aliasIsPlaceName ? `${route.province}${name.slice(alias.length)}` : `${route.province}${name}`;
  return withCountryPrefixForMaritimeCourt(expandedName);
}

function cleanHtml(value) {
  return value
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|&#160;|&ensp;|&emsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .normalize("NFKC")
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseTables(html) {
  return [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)]
    .map((table) => [...table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
      .map((row) => [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
        .map((cell) => cleanHtml(cell[1])))
      .filter((row) => row.length > 0));
}
