import { beginRegionInitialization } from "./lazy-data-service.js";

export const initializeReadRegions = beginRegionInitialization;
export function loadReadEngine() {
  return import("./read-engine.js");
}
