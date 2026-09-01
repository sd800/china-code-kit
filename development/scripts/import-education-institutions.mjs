import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { PROVINCE_CODES } from "../../assets/app/core/provinces.js";
import { REGION_ROWS as REGION_ROWS_1 } from "../../assets/data/regions/regions-1.js";
import { REGION_ROWS as REGION_ROWS_2 } from "../../assets/data/regions/regions-2.js";
import { REGION_ROWS as REGION_ROWS_3 } from "../../assets/data/regions/regions-3.js";
import { REGION_ROWS as REGION_ROWS_4 } from "../../assets/data/regions/regions-4.js";
import { REGION_ROWS as REGION_ROWS_5 } from "../../assets/data/regions/regions-5.js";
import { REGION_ROWS as REGION_ROWS_6 } from "../../assets/data/regions/regions-6.js";

const regionLocationCodes = new Map();
for (const [code, name] of [
  ...PROVINCE_CODES.map((province) => [province.numeric, province.name]),
  ...REGION_ROWS_1,
  ...REGION_ROWS_2,
  ...REGION_ROWS_3,
  ...REGION_ROWS_4,
  ...REGION_ROWS_5,
  ...REGION_ROWS_6,
]) {
  const codes = regionLocationCodes.get(name) ?? [];
  codes.push(code);
  codes.sort();
  regionLocationCodes.set(name, codes);
}
const regionLocationAliases = new Map([["临夏州", "622900"]]);

const [, , ordinaryCsvPath, adultCsvPath] = process.argv;
if (!ordinaryCsvPath || !adultCsvPath) {
  throw new Error("用法：node scripts/import-education-institutions.mjs <全国普通高等学校名单.csv> <全国成人高等学校名单.csv>");
}

const root = resolve(import.meta.dirname, "../..");
const ordinaryCsv = await readFile(ordinaryCsvPath, "utf8");
const adultCsv = await readFile(adultCsvPath, "utf8");

const ordinary = ordinaryCsv
  .split(/\r?\n/)
  .map((line) => parseCsvLine(line).map((cell) => cell.trim()))
  .filter((cells) => /^\d+$/.test(cells[0] ?? "") && /^\d{10}$/.test(cells[2] ?? ""))
  .map((cells) => [
    cells[2],
    cells[1],
    cells[4],
    cells[5],
    "普通高等学校",
    cells[3],
    schoolNature(cells[6]),
    locationCode(cells[4], cells[2]),
  ]);

let adultRegion = "";
const adult = [];
for (const line of adultCsv.split(/\r?\n/)) {
  const cells = parseCsvLine(line).map((cell) => cell.trim());
  if (/（\d+所）$/.test(cells[0] ?? "")) {
    adultRegion = cells[0].replace(/（\d+所）$/, "");
    continue;
  }
  if (!/^\d+$/.test(cells[0] ?? "") || !/^\d{10}$/.test(cells[2] ?? "")) continue;
  adult.push([
    cells[2],
    cells[1],
    adultRegion,
    "成人高等教育",
    "成人高等学校",
    cells[3],
    schoolNature(cells[4]),
    locationCode(adultRegion, cells[2]),
  ]);
}

if (ordinary.length !== 2952) throw new Error(`普通高等学校应为 2952 所，实际提取 ${ordinary.length} 所`);
if (adult.length !== 244) throw new Error(`成人高等学校应为 244 所，实际提取 ${adult.length} 所`);

const rows = [...ordinary, ...adult];
const identifiers = new Set(rows.map(([identifier]) => identifier));
if (identifiers.size !== rows.length) throw new Error("学校（机构）标识码存在重复记录");

const nationalCodeCounts = new Map();
for (const [identifier] of rows) {
  const code = identifier.slice(-5);
  nationalCodeCounts.set(code, (nationalCodeCounts.get(code) ?? 0) + 1);
}
const collisions = [...nationalCodeCounts.values()].filter((count) => count > 1).length;

const banner = "// @ts-nocheck\n// 本文件由 development/scripts/import-education-institutions.mjs 生成；不要手工编辑。\n";
const specialProvinceBuckets = new Set(["32", "37", "41", "43", "44", "51"]);
const buckets = new Map(["1", "2", "3", "4", "5", "6", ...specialProvinceBuckets].map((key) => [key, []]));
const routes = [];
for (const row of rows) {
  const provinceCode = row[0].slice(2, 4);
  const bucket = specialProvinceBuckets.has(provinceCode) ? provinceCode : provinceCode[0];
  const bucketRows = buckets.get(bucket);
  if (!bucketRows) throw new Error(`院校 ${row[0]} 的省级代码无法分组`);
  bucketRows.push(row);
  routes.push([row[0].slice(-5), bucket]);
}

const dataDirectory = resolve(root, "assets/data/education-institutions");
await mkdir(dataDirectory, { recursive: true });
await Promise.all([
  writeFile(
    resolve(dataDirectory, "index.js"),
    `${banner}// 5 位学校国标代码到地区分片的按需加载路由。\nexport const EDUCATION_INSTITUTION_ROUTE_ROWS = ${JSON.stringify(routes)};\n`,
  ),
  ...[...buckets].map(([bucket, bucketRows]) => writeFile(
    resolve(dataDirectory, `education-institutions-${bucket}.js`),
    `${banner}// 来源：教育部《全国高等学校名单》（截至 2026 年 6 月 17 日）；地区分片 ${bucket}。\nexport const EDUCATION_INSTITUTION_ROWS = ${JSON.stringify(bucketRows)};\n`,
  )),
]);

console.log(`已生成 ${ordinary.length} 所普通高等学校、${adult.length} 所成人高等学校，共 ${rows.length} 条记录；5 位代码冲突 ${collisions} 组；地区分片 ${[...buckets].map(([bucket, bucketRows]) => `${bucket}:${bucketRows.length}`).join("，")}。`);

function schoolNature(note) {
  return note?.trim() || "公办";
}

function locationCode(name, identifier) {
  const alias = regionLocationAliases.get(name);
  if (alias) return alias;
  const candidates = regionLocationCodes.get(name) ?? [];
  const homeProvince = identifier.slice(2, 4);
  const code = candidates.find((candidate) => candidate.startsWith(homeProvince)) ?? candidates[0];
  if (!code) throw new Error(`未找到所在地“${name}”的行政区划代码`);
  return code;
}

function parseCsvLine(line) {
  const cells = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === "\"") {
      if (quoted && line[index + 1] === "\"") {
        cell += "\"";
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      cells.push(cell);
      cell = "";
    } else {
      cell += character;
    }
  }
  cells.push(cell);
  return cells;
}
