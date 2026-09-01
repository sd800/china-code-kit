import { PROVINCE_CODES } from "../../assets/app/core/provinces.js";

const bucketModules = await Promise.all([
  import("../../assets/data/regions/regions-1.js"),
  import("../../assets/data/regions/regions-2.js"),
  import("../../assets/data/regions/regions-3.js"),
  import("../../assets/data/regions/regions-4.js"),
  import("../../assets/data/regions/regions-5.js"),
  import("../../assets/data/regions/regions-6.js"),
]);

const provinceRows = PROVINCE_CODES.map((province) => [
  province.numeric, province.name, "province", province.name,
  "", "active", "", "", "",
]);

export const REGION_ROWS = [
  ...provinceRows,
  ...bucketModules.flatMap((module) => module.REGION_ROWS),
];
