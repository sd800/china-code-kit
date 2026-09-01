import { compactNumber, normalizeNumber } from "./shared.js";

/** @param {string} characters */
export function createTelegraphCodebook(characters) {
  /** @type {Map<string, string>} */
  const byCode = new Map();
  /** @type {Map<string, string>} */
  const byCharacter = new Map();
  [...characters].forEach((character, index) => {
    if (character !== " ") {
      const code = String(index).padStart(4, "0");
      byCode.set(code, character);
      byCharacter.set(character, code);
    }
  });
  /** @param {string} raw */
  const normalize = raw => compactNumber(normalizeNumber(raw));
  /** @param {string} raw */
  const validate = raw => {
    const text = normalize(raw);
    if (!text) return "请输入需要生成电码的汉字。";
    if ([...text].length > 128) return "每次最多输入 128 个汉字。";
    const missing = [...new Set([...text].filter(character => !byCharacter.has(character)))];
    return missing.length ? "电码表未收录：" + missing.join("、") : "";
  };
  /** @param {string} raw */
  const encode = raw => {
    const error = validate(raw);
    if (error) throw new Error(error);
    return [...normalize(raw)].map(character => byCharacter.get(character)).join(" ");
  };
  return { byCode, byCharacter, validate, encode };
}
