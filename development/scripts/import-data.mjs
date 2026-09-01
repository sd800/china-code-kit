import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const [, , regionsPath, countriesPath] = process.argv;
if (!regionsPath || !countriesPath) {
  throw new Error("用法：node scripts/import-data.mjs <areas.dat> <GBT2659.1.tsv>");
}

const root = resolve(import.meta.dirname, "../..");
const dataDirectory = resolve(root, "assets/data");
const regionDirectory = resolve(dataDirectory, "regions");
await mkdir(dataDirectory, { recursive: true });
await mkdir(regionDirectory, { recursive: true });

const regionLines = (await readFile(regionsPath, "utf8")).trim().split(/\r?\n/);
const regionHeaders = regionLines.shift().split("\t");
const index = Object.fromEntries(regionHeaders.map((header, position) => [header, position]));
const regions = regionLines.map((line) => {
  const columns = line.split("\t");
  return [
    columns[index.code], columns[index.name], columns[index.level], columns[index.province],
    columns[index.city], columns[index.status], columns[index.start_year], columns[index.end_year],
    columns[index.new_code],
  ];
});

const countryLines = (await readFile(countriesPath, "utf8")).trim().split(/\r?\n/);
countryLines.shift();
const countries = countryLines.map((line) => {
  const columns = line.split("\t");
  const name = columns[1].replace(/\s+[A-Z][\s\S]*$/, "").trim();
  return [columns[2], columns[5], name];
});

const banner = "// @ts-nocheck\n// 本文件由 development/scripts/import-data.mjs 生成；不要手工编辑。\n";
await Promise.all(Array.from({ length: 6 }, (_, index) => {
  const bucket = String(index + 1);
  const rows = regions.filter((row) => row[0][0] === bucket && row[2] !== "province");
  return writeFile(
    resolve(regionDirectory, `regions-${bucket}.js`),
    `${banner}// 来源：GB/T 2260 历史整理数据（1981–2025）；行政区划首位 ${bucket} 分片\nexport const REGION_ROWS = ${JSON.stringify(rows)};\n`,
  );
}));
await writeFile(
  resolve(dataDirectory, "countries.js"),
  `${banner}// 来源：GB/T 2659.1—2022 表 1\nexport const COUNTRY_ROWS = ${JSON.stringify(countries)};\n`,
);

console.log(`已生成 ${regions.length} 条行政区划记录（6 个分片）、${countries.length} 条国家和地区记录。`);
