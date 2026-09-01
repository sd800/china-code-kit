import { compactNumber, normalizeNumber } from "./shared.js";
import { createTelegraphCodebook } from "./telegraph-codebook.js";

/** @type {Promise<ReturnType<typeof createTelegraphCodebook>> | null} */
let pending = null;
function loadCodebook() {
  pending ??= import("../../data/chinese-telegraph/mainland.js")
    .then(({ TELEGRAPH_CHARACTERS }) => createTelegraphCodebook(TELEGRAPH_CHARACTERS))
    .catch(error => { pending = null; throw error; });
  return pending;
}

/** @param {string} raw @returns {Promise<import("./types.js").Interpretation | null>} */
export async function interpretChineseTelegraph(raw) {
  const text = compactNumber(normalizeNumber(raw));
  const numeric = /^(?:[0-9]{4}){1,128}$/u.test(text);
  if (!numeric && !/^\p{Script=Han}{1,128}$/u.test(text)) return null;
  const book = await loadCodebook();
  if (!numeric && book.validate(text)) return null;
  const codes = numeric ? text.match(/.{4}/gu) ?? [] : book.encode(text).split(" ");
  if (!codes.every(code => book.byCode.has(code))) return null;
  const characters = codes.map(code => book.byCode.get(code) ?? "");
  return {
    typeId: "chinese-telegraph-code", catalogId: "chinese-telegraph-code",
    title: "中文电码", normalized: codes.join(" "), tone: "valid", status: "电码表匹配",
    fields: [
      { label: "汉字内容", value: characters.join(""), wide: true },
      { label: "中文电码", value: codes.join(" "), wide: true },
      { label: "汉字数量", value: String(characters.length) },
      { label: "电码表", value: "中国内地电码表" },
      { label: "逐字对应", value: codes.map((code, index) => characters[index] + " → " + code).join("；"), wide: true },
    ],
    notes: [],
  };
}
