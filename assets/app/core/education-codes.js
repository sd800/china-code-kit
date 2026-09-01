/**
 * JY/T 1001—2012 的学校（机构）类别二位代码。
 * 学校（机构）标识码随后依次编入 2 位省码和 6 位学校顺序码。
 */
/** @type {ReadonlyArray<readonly [string, string]>} */
export const SCHOOL_IDENTIFIER_CATEGORY_OPTIONS = Object.freeze([
  ["11", "幼儿园"],
  ["21", "小学"],
  ["22", "成人小学"],
  ["31", "普通初中"],
  ["32", "职业初中"],
  ["33", "成人初中"],
  ["34", "普通高中"],
  ["35", "成人高中"],
  ["36", "中等职业学校"],
  ["37", "工读学校"],
  ["41", "普通高等学校"],
  ["42", "成人高等学校"],
  ["51", "特殊教育学校"],
  ["91", "培养研究生的科研机构"],
  ["92", "民办的其他高等教育机构"],
  ["93", "中等职业培训机构"],
]);

export const SCHOOL_IDENTIFIER_CATEGORIES = new Map(SCHOOL_IDENTIFIER_CATEGORY_OPTIONS);
export const SCHOOL_IDENTIFIER_CATEGORY_PATTERN = `(?:${SCHOOL_IDENTIFIER_CATEGORY_OPTIONS.map(([code]) => code).join("|")})`;
