import { partition } from "./geometry.mjs";

/**
 * Calculate the covered/missing area for one sensing function.
 * `regions` may contain all sensor polygons; allowedTypes selects the function.
 * An optional body polygon identified by bodyId is excluded from valid area.
 */
export function measureFunctionCoverage(regions, domain, typeById, allowedTypes, bodyId = "body", maskId = "analysisMask") {
  const types = new Set(allowedTypes);
  const hasMask = regions.some(region => region.id === maskId);
  const result = { covered: 0, missing: 0, excluded: 0, outside: 0 };
  partition(
    regions,
    domain,
    members => {
      if (hasMask && (members.get(maskId) || 0) <= 0) return "outside";
      if ((members.get(bodyId) || 0) > 0) return "excluded";
      for (const [id, weight] of members) {
        if (id !== bodyId && weight > 0 && types.has(typeById.get(id))) return "covered";
      }
      return "missing";
    },
    (label, polygon, area) => { result[label] += area; }
  );
  result.valid = result.covered + result.missing;
  result.coveragePercent = result.valid ? result.covered / result.valid * 100 : 0;
  result.missingPercent = result.valid ? result.missing / result.valid * 100 : 100;
  return result;
}
