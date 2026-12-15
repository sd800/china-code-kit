/**
 * @typedef {"valid" | "invalid" | "warning"} ResultTone
 *
 * @typedef DetailField
 * @property {string} label
 * @property {string} value
 * @property {ResultTone} [tone]
 * @property {boolean} [future]
 * @property {boolean} [wide]
 *
 * @typedef Interpretation
 * @property {string} normalized
 * @property {string} typeId
 * @property {string} title
 * @property {ResultTone} tone
 * @property {string} status
 * @property {DetailField[]} fields
 * @property {string[]} notes
 * @property {string} [catalogId]
 * @property {string} [classificationDivision]
 * @property {Array<{ code: string, name: string }>} [classificationPath]
 *
 * @typedef RegionResult
 * @property {boolean} known
 * @property {string} code
 * @property {string} display
 * @property {boolean} historical
 * @property {string} note
 *
 * @typedef CountryResult
 * @property {boolean} known
 * @property {string} alpha3
 * @property {string} numeric
 * @property {string} name
 *
 * @typedef CountryAlpha2Result
 * @property {boolean} known
 * @property {string} alpha2
 * @property {string} name
 *
 * @typedef EducationInstitutionResult
 * @property {boolean} known
 * @property {string} identifier
 * @property {string} nationalCode
 * @property {string} name
 * @property {string} region
 * @property {string} level
 * @property {string} category
 * @property {string} authority
 * @property {string} nature
 * @property {string} locationCode
 *
 * @typedef EducationSpecialtyResult
 * @property {string} code
 * @property {string} name
 * @property {string} [level]
 * @property {string} [disciplineCode]
 * @property {string} [disciplineName]
 * @property {string} [categoryCode]
 * @property {string} [categoryName]
 * @property {string} [classCode]
 * @property {string} [className]
 * @property {string} [kind]
 * @property {string} [marker]
 * @property {boolean} [mastersOnly]
 *
 * @typedef CourtResult
 * @property {string} code
 * @property {string} name
 *
 * @typedef TelephoneAreaResult
 * @property {boolean} known
 * @property {string} code
 * @property {string} display
 * @property {boolean} retired
 *
 * @typedef MobileNetworkResult
 * @property {boolean} known
 * @property {string} code
 * @property {string} carrier
 * @property {string} group
 *
 * @typedef MobileHlrResult
 * @property {boolean} known
 * @property {string} prefix
 * @property {string} region
 * @property {string} carrier
 *
 * @typedef VehiclePlateProfile
 * @property {Array<{ code: string, name: string }>} countyAreas
 * @property {string} scopeNote
 * @property {Array<{ code: string, name: string }>} otherAuthorities
 *
 * @typedef InterpreterContext
 * @property {{
 *   lookupArea(code: string): RegionResult,
 *   lookupApplication(code: string): RegionResult,
 *   listProvinces(): Array<{ code: string, name: string }>,
 *   listPrefectures(provinceCode: string): Array<{ code: string, name: string }>,
 *   listCounties(provinceCode: string, prefectureCode: string): Array<{ code: string, name: string }>,
 *   findActiveArea(name: string, provinceCode: string): { code: string, name: string, level: string } | null,
 *   listCountyAreas(areaCode: string): Array<{ code: string, name: string }>
 * }} regions
 * @property {(code: string) => Promise<CountryResult>} getCountry
 * @property {(code: string) => Promise<CountryAlpha2Result>} [getCountryAlpha2]
 * @property {() => Promise<{ provinces: Map<string, string>, plateKinds: Map<string, string>, plateAuthorities: Map<string, string>, teacherTypes: Map<string, string>, industryDivisions: Map<string, string> }>} [getCodebooks]
 * @property {(authorityCode: string) => Promise<VehiclePlateProfile | null>} [getVehiclePlateProfile]
 * @property {(code: string) => Promise<EducationInstitutionResult>} [getEducationInstitution]
 * @property {(code: string) => Promise<EducationSpecialtyResult | null>} [getUndergraduateMajor]
 * @property {(code: string) => Promise<EducationSpecialtyResult | null>} [getVocationalMajor]
 * @property {(code: string) => Promise<EducationSpecialtyResult | null>} [getGraduateDiscipline]
 * @property {(code: string) => Promise<CourtResult | null>} [getCourt]
 * @property {(code: string) => Promise<TelephoneAreaResult>} [getTelephoneArea]
 * @property {(code: string) => Promise<MobileNetworkResult>} [getMobileNetwork]
 * @property {(prefix: string) => Promise<MobileHlrResult>} [getMobileHlr]
 * @property {() => Promise<{ countries: Map<string, string>, types: Map<string, string>, versions: Map<string, string>, legacyFormats: Map<string, string> }>} [getFilmCodebooks]
 */

export {};
