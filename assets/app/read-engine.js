import {
  getRegions, getCountry, getCountryAlpha2, getCodebooks, getVehiclePlateProfile,
  getEducationInstitution, getUndergraduateMajor, getVocationalMajor, getGraduateDiscipline,
  getFilmCodebooks, getCourt, getTelephoneArea, getMobileNetwork, getMobileHlr,
} from "./lazy-data-service.js";

/** @param {string} raw @param {string} typeId */
export async function parseNumber(raw, typeId) {
  if (typeId === "chinese-library-classification") {
    const { interpretLibraryClassification } = await import("./core/library-classification.js");
    const result = await interpretLibraryClassification(raw, true);
    return result ? [result] : [];
  }
  // 专属转换入口采用宽松过滤；首页仍由 interpretNumbers 严格匹配。
  if (typeId === "chinese-telegraph-code") {
    const text = raw.normalize("NFKC");
    const characters = text.match(/\p{Script=Han}/gu);
    const filtered = characters ? characters.join("") : text.replace(/[^0-9]/g, "");
    const { interpretChineseTelegraph } = await import("./core/chinese-telegraph.js");
    const result = await interpretChineseTelegraph(filtered);
    return result ? [result] : [];
  }
  const [{ interpretNumbers }, regions] = await Promise.all([
    import("./core/interpreter.js"), getRegions(raw),
  ]);
  return interpretNumbers(raw, {
    regions, getCountry, getCountryAlpha2, getCodebooks, getVehiclePlateProfile,
    getEducationInstitution, getUndergraduateMajor, getVocationalMajor, getGraduateDiscipline,
    getFilmCodebooks, getCourt, getTelephoneArea, getMobileNetwork, getMobileHlr,
  }, typeId);
}
