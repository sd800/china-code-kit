import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { LIBRARY_CLASS_GROUPS } from "../../assets/app/core/library-classification-groups.js";

// 输入采用类号、类名、直接上位类三列 TSV。原表由维护者在项目目录外保管。
const input = process.argv[2];
if (!input) throw new Error("用法：node scripts/compile-library-classification.mjs /path/to/classes.tsv");
const target = resolve(import.meta.dirname, "../../assets/data/library-classification");
const groups = new Map(LIBRARY_CLASS_GROUPS.map(([code]) => [code, []]));
const rows = new Map();
for (const line of (await readFile(input, "utf8")).split(/\r?\n/).filter(Boolean)) {
  const [code, name, parent, extra] = line.split("\t");
  const group = groups.get(code[0]);
  if (!group || !name || extra !== undefined || rows.has(code)) throw new Error("无效或重复类号：" + code);
  rows.set(code, parent || "");
  group.push([code, name, parent || ""].join("\t"));
}
for (const [code, parent] of rows) {
  if (code.length === 1 ? parent : !parent || parent[0] !== code[0] || !rows.has(parent)) {
    throw new Error("无效上位类：" + code);
  }
  const visited = new Set([code]);
  let ancestor = parent;
  while (ancestor) {
    if (visited.has(ancestor)) throw new Error("类目层级包含循环：" + code);
    visited.add(ancestor);
    ancestor = rows.get(ancestor);
  }
}
for (const key of groups.keys()) {
  if (!rows.has(key)) throw new Error("缺少大类：" + key);
}
for (const [key, lines] of groups) {
  const encoded = Buffer.from(lines.join("\n"), "utf8").toString("base64");
  await writeFile(resolve(target, key + ".js"),
    "// 由 compile-library-classification.mjs 生成的类目数据分片。\nexport const LIBRARY_CLASS_DATA = " + JSON.stringify(encoded) + ";\n");
}
