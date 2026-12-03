// Relative display model only; it is not a vendor-calibrated RSSI equation.
export function opticalReturnStrength(reflectance, incidence, distance, referenceDistance = 0.8) {
  const rho = Math.max(0, Math.min(1, Number(reflectance) || 0));
  const cosine = Math.max(0, Math.min(1, Number(incidence) || 0));
  const d = Math.max(0, Number(distance) || 0);
  const scale = Math.max(0.05, Number(referenceDistance) || 0.8);
  const value = rho * Math.pow(cosine, 1.5) / (0.20 + Math.pow(d / scale, 2));
  return Math.max(0, Math.min(1, value));
}
