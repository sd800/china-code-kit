import { retryModuleImport } from "../module-retry.js";
import { LIBRARY_CLASS_DIVISION_BY_GROUP, LIBRARY_CLASS_GROUP_NAMES, LIBRARY_CLASSIFICATION_ID, normalizeLibraryClass } from "./library-classification-groups.js";

/** @typedef {() => Promise<{ LIBRARY_CLASS_DATA: string }>} ClassShardLoader */
/** @type {[string, ClassShardLoader][]} */
const shardLoaders = [
  ["A", () => import("../../data/library-classification/A.js")],
  ["B", () => import("../../data/library-classification/B.js")],
  ["C", () => import("../../data/library-classification/C.js")],
  ["D", () => import("../../data/library-classification/D.js")],
  ["E", () => import("../../data/library-classification/E.js")],
  ["F", () => import("../../data/library-classification/F.js")],
  ["G", () => import("../../data/library-classification/G.js")],
  ["H", () => import("../../data/library-classification/H.js")],
  ["I", () => import("../../data/library-classification/I.js")],
  ["J", () => import("../../data/library-classification/J.js")],
  ["K", () => import("../../data/library-classification/K.js")],
  ["N", () => import("../../data/library-classification/N.js")],
  ["O", () => import("../../data/library-classification/O.js")],
  ["P", () => import("../../data/library-classification/P.js")],
  ["Q", () => import("../../data/library-classification/Q.js")],
  ["R", () => import("../../data/library-classification/R.js")],
  ["S", () => import("../../data/library-classification/S.js")],
  ["T", () => import("../../data/library-classification/T.js")],
  ["U", () => import("../../data/library-classification/U.js")],
  ["V", () => import("../../data/library-classification/V.js")],
  ["X", () => import("../../data/library-classification/X.js")],
  ["Z", () => import("../../data/library-classification/Z.js")],
];
const loaders = new Map(shardLoaders);

/** @typedef {{ code: string, name: string, parent: string }} ClassRecord */
/** @typedef {{ classes: Map<string, ClassRecord>, children: Map<string, ClassRecord[]> }} ClassShard */
/** @type {Map<string, Promise<ClassShard>>} */
const loadedShards = new Map();

/** @param {string} group @returns {Promise<ClassShard>} */
export function loadLibraryClassGroup(group) {
  const load = loaders.get(group);
  if (!load) return Promise.reject(new Error("未知中图法大类"));
  const existing = loadedShards.get(group);
  if (existing) return existing;

  const pending = retryModuleImport("data/library-classification/" + group + ".js", load)
    .then(({ LIBRARY_CLASS_DATA }) => {
      const data = new TextDecoder().decode(Uint8Array.from(atob(LIBRARY_CLASS_DATA), character => character.charCodeAt(0)));
      /** @type {ClassShard["classes"]} */
      const classes = new Map();
      /** @type {ClassShard["children"]} */
      const children = new Map();
      for (const row of data.split("\n")) {
        const [code, name, parent = ""] = row.split("\t");
        const record = { code, name, parent };
        classes.set(code, record);
        if (!parent) continue;
        const siblings = children.get(parent);
        if (siblings) siblings.push(record);
        else children.set(parent, [record]);
      }
      return { classes, children };
    }).catch(error => {
      loadedShards.delete(group);
      throw error;
    });
  loadedShards.set(group, pending);
  return pending;
}

/** @param {ClassShard} shard @param {string} code */
export function libraryClassPath(shard, code) {
  const path = [];
  const visited = new Set();
  let record = shard.classes.get(code);
  while (record && !visited.has(record.code)) {
    path.push(record);
    visited.add(record.code);
    record = shard.classes.get(record.parent);
  }
  return path.reverse();
}

/**
 * @param {string} raw @param {boolean} [allowUnlisted]
 * @returns {Promise<import("./types.js").Interpretation | null>}
 */
export async function interpretLibraryClassification(raw, allowUnlisted = false) {
  const standard = normalizeLibraryClass(raw);
  if (!standard) return null;
  const group = standard[0];
  const groupName = LIBRARY_CLASS_GROUP_NAMES.get(group) ?? "";
  const shard = standard === group ? null : await loadLibraryClassGroup(group);
  const exact = standard === group || Boolean(shard?.classes.has(standard));
  if (!exact && !allowUnlisted) return null;
  if (!exact && /^[A-Z]{2}/.test(standard) && !shard?.classes.has(standard.slice(0, 2))) return null;

  let known = standard;
  while (shard && !shard.classes.has(known) && known.length > 1) known = known.slice(0, -1);
  const path = shard ? libraryClassPath(shard, known) : [{ code: group, name: groupName }];
  return {
    typeId: LIBRARY_CLASSIFICATION_ID,
    title: "中国图书馆分类法分类号",
    normalized: standard,
    tone: exact ? "valid" : "warning",
    status: exact ? "已收录类目" : "细分类号未收录",
    fields: [{
      label: "类目名称",
      value: exact ? (path.at(-1)?.name ?? groupName) : "本地目录未收录",
      wide: true,
    }],
    classificationDivision: LIBRARY_CLASS_DIVISION_BY_GROUP.get(group)?.name,
    classificationPath: path.map(({ code, name }) => ({ code, name })),
    notes: exact ? [] : ["上方是已收录的上位类，请用第五版详表核对输入的细分类号。"],
  };
}
