// Usage: node development/scripts/import-telegraph-data.mjs Unihan.zip license.txt | apply_patch
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
const [zip, license] = process.argv.slice(2);
if (!zip || !license) throw Error("Provide the Unicode 17.0.0 Unihan.zip and license.txt paths.");
const source = execFileSync("unzip", ["-p", zip, "Unihan_OtherMappings.txt"], { encoding: "utf8", maxBuffer: 20e6 });
const table = Array(10000).fill(" ");
const seen = new Set();
for (const match of source.matchAll(/^U\+([0-9A-F]+)\tkMainlandTelegraph\t(\d{4})$/gm)) {
  const character = String.fromCodePoint(parseInt(match[1], 16)), code = Number(match[2]);
  if (table[code] !== " " || seen.has(character)) throw Error("Duplicate mainland mapping");
  seen.add(character);
  table[code] = character;
}
if (seen.size !== 7078 || table[22] !== "中" || table[948] !== "国") throw Error("Unexpected Unicode 17.0.0 data");
const root = resolve(import.meta.dirname, "../..");
const checksum = createHash("sha256").update(readFileSync(zip)).digest("hex");
const data = [
  "// Unicode 17.0.0 Unihan kMainlandTelegraph: 7,078 unique Han mappings.",
  "// Source: Unicode 17.0.0 Unihan.zip; see assets/REFERENCES.md.",
  "// SHA-256: " + checksum,
  "// Copyright © 1991-2026 Unicode, Inc. See UNICODE-LICENSE.txt.",
  "export const TELEGRAPH_CHARACTERS = [",
  ...Array.from({ length: 100 }, (_, n) => "  " + JSON.stringify(table.slice(n * 100, n * 100 + 100).join("")) + ","),
  '].join("");', "",
].join("\n");
let patch = "*** Begin Patch\n";
for (const [name, content] of [["mainland.js", data], ["UNICODE-LICENSE.txt", readFileSync(license, "utf8")]]) {
  const path = resolve(root, "assets/data/chinese-telegraph", name);
  if (existsSync(path)) {
    patch += "*** Update File: " + path + "\n@@\n" + readFileSync(path, "utf8").trimEnd().split("\n").map(line => "-" + line).join("\n") + "\n";
    patch += content.trimEnd().split("\n").map(line => "+" + line).join("\n") + "\n";
  } else patch += "*** Add File: " + path + "\n" + content.trimEnd().split("\n").map(line => "+" + line).join("\n") + "\n";
}
process.stdout.write(patch + "*** End Patch\n");
