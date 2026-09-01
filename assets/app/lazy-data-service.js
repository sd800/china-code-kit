/**
 * 数据服务在首屏完成后或用户产生明确操作意图时才载入。
 * 各公开函数保留原签名，让识别与生成界面无需感知分片边界。
 */
import { retryModuleImport } from "./module-retry.js";

/** @type {Promise<typeof import("./data-service.js")> | null} */
let dataServicePromise = null;

/** @returns {Promise<typeof import("./data-service.js")>} */
export function loadDataService() {
  dataServicePromise ??= retryModuleImport("app/data-service.js", () => import("./data-service.js")).catch(error => { dataServicePromise = null; throw error; });
  return dataServicePromise;
}

export function warmDataService() {
  void loadDataService().catch(() => {});
}

export function beginRegionInitialization() {
  const initialize = () => {
    void loadDataService().then((service) => service.beginRegionInitialization()).catch(() => {});
  };
  const requestIdle = /** @type {typeof globalThis & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }} */ (globalThis).requestIdleCallback;
  if (requestIdle) requestIdle(initialize, { timeout: 1200 });
  else globalThis.setTimeout(initialize, 1);
}

/** @type {typeof import("./data-service.js").getCodebooks} */
export const getCodebooks = (...args) => loadDataService().then((service) => service.getCodebooks(...args));
/** @type {typeof import("./data-service.js").getCountry} */
export const getCountry = (...args) => loadDataService().then((service) => service.getCountry(...args));
/** @type {typeof import("./data-service.js").getCountryAlpha2} */
export const getCountryAlpha2 = (...args) => loadDataService().then((service) => service.getCountryAlpha2(...args));
/** @type {typeof import("./data-service.js").getCountryAlpha2Options} */
export const getCountryAlpha2Options = (...args) => loadDataService().then((service) => service.getCountryAlpha2Options(...args));
/** @type {typeof import("./data-service.js").getCountryAlpha3Options} */
export const getCountryAlpha3Options = (...args) => loadDataService().then((service) => service.getCountryAlpha3Options(...args));
/** @type {typeof import("./data-service.js").getCountryOptions} */
export const getCountryOptions = (...args) => loadDataService().then((service) => service.getCountryOptions(...args));
/** @type {typeof import("./data-service.js").getCourt} */
export const getCourt = (...args) => loadDataService().then((service) => service.getCourt(...args));
/** @type {typeof import("./data-service.js").getCourtOptions} */
export const getCourtOptions = (...args) => loadDataService().then((service) => service.getCourtOptions(...args));
/** @returns {Promise<ReturnType<typeof import("./data-service.js").getCourtRouteOptions>>} */
export const getCourtRouteOptions = () => loadDataService().then((service) => service.getCourtRouteOptions());
/** @type {typeof import("./data-service.js").getEducationInstitution} */
export const getEducationInstitution = (...args) => loadDataService().then((service) => service.getEducationInstitution(...args));
/** @type {typeof import("./data-service.js").getEducationInstitutionOptions} */
export const getEducationInstitutionOptions = (...args) => loadDataService().then((service) => service.getEducationInstitutionOptions(...args));
/** @type {typeof import("./data-service.js").getFilmCountryOptions} */
export const getFilmCountryOptions = (...args) => loadDataService().then((service) => service.getFilmCountryOptions(...args));
/** @type {typeof import("./data-service.js").getFilmCodebooks} */
export const getFilmCodebooks = (...args) => loadDataService().then((service) => service.getFilmCodebooks(...args));
/** @type {typeof import("./data-service.js").getFilmVersionOptions} */
export const getFilmVersionOptions = (...args) => loadDataService().then((service) => service.getFilmVersionOptions(...args));
/** @type {typeof import("./data-service.js").getGraduateDiscipline} */
export const getGraduateDiscipline = (...args) => loadDataService().then((service) => service.getGraduateDiscipline(...args));
/** @type {typeof import("./data-service.js").getGraduateDisciplineOptions} */
export const getGraduateDisciplineOptions = (...args) => loadDataService().then((service) => service.getGraduateDisciplineOptions(...args));
/** @type {typeof import("./data-service.js").getIndustryOptions} */
export const getIndustryOptions = (...args) => loadDataService().then((service) => service.getIndustryOptions(...args));
/** @type {typeof import("./data-service.js").getMobileHlr} */
export const getMobileHlr = (...args) => loadDataService().then((service) => service.getMobileHlr(...args));
/** @type {typeof import("./data-service.js").getMobileHlrCityOptions} */
export const getMobileHlrCityOptions = (...args) => loadDataService().then((service) => service.getMobileHlrCityOptions(...args));
/** @type {typeof import("./data-service.js").getMobileHlrOptions} */
export const getMobileHlrOptions = (...args) => loadDataService().then((service) => service.getMobileHlrOptions(...args));
/** @type {typeof import("./data-service.js").getMobileHlrProvinceOptions} */
export const getMobileHlrProvinceOptions = (...args) => loadDataService().then((service) => service.getMobileHlrProvinceOptions(...args));
/** @type {typeof import("./data-service.js").getMobileNetwork} */
export const getMobileNetwork = (...args) => loadDataService().then((service) => service.getMobileNetwork(...args));
/** @type {typeof import("./data-service.js").getMobileNetworkOptions} */
export const getMobileNetworkOptions = (...args) => loadDataService().then((service) => service.getMobileNetworkOptions(...args));
/** @type {typeof import("./data-service.js").getRegions} */
export const getRegions = (...args) => loadDataService().then((service) => service.getRegions(...args));
/** @type {typeof import("./data-service.js").getTelephoneArea} */
export const getTelephoneArea = (...args) => loadDataService().then((service) => service.getTelephoneArea(...args));
/** @type {typeof import("./data-service.js").getTelephoneAreaOptions} */
export const getTelephoneAreaOptions = (...args) => loadDataService().then((service) => service.getTelephoneAreaOptions(...args));
/** @type {typeof import("./data-service.js").getFixedTelephoneOptions} */
export const getFixedTelephoneOptions = (...args) => loadDataService().then((service) => service.getFixedTelephoneOptions(...args));
/** @type {typeof import("./data-service.js").getUndergraduateMajor} */
export const getUndergraduateMajor = (...args) => loadDataService().then((service) => service.getUndergraduateMajor(...args));
/** @type {typeof import("./data-service.js").getUndergraduateMajorOptions} */
export const getUndergraduateMajorOptions = (...args) => loadDataService().then((service) => service.getUndergraduateMajorOptions(...args));
/** @type {typeof import("./data-service.js").getVocationalMajor} */
export const getVocationalMajor = (...args) => loadDataService().then((service) => service.getVocationalMajor(...args));
/** @type {typeof import("./data-service.js").getVocationalMajorOptions} */
export const getVocationalMajorOptions = (...args) => loadDataService().then((service) => service.getVocationalMajorOptions(...args));
/** @type {typeof import("./data-service.js").getVehiclePlateProfile} */
export const getVehiclePlateProfile = (...args) => loadDataService().then((service) => service.getVehiclePlateProfile(...args));
