import {isFixedFocusRgb} from "./sensor-presets.mjs";

// Structural validation only. It does not certify datasheet accuracy or physical calibration.
export function auditSensorConfig(sensors) {
  const issues = [];
  const ids = new Set();
  for (const sensor of sensors ?? []) {
    const name = sensor.name || sensor.id || "unnamed sensor";
    if (!sensor.id || ids.has(sensor.id)) issues.push(`${name}: missing or duplicate ID`);
    ids.add(sensor.id);
    if (!Array.isArray(sensor.posMm) || sensor.posMm.length !== 3 || sensor.posMm.some(v => !Number.isFinite(Number(v)))) {
      issues.push(`${name}: invalid XYZ`);
    }
    if (!Array.isArray(sensor.dims) || sensor.dims.length !== 3 || sensor.dims.some(v => !Number.isFinite(Number(v)) || Number(v) <= 0)) {
      issues.push(`${name}: invalid housing dimensions`);
    }
    for (const angle of ["yaw", "pitch", "roll"]) {
      if (sensor[angle] != null && !Number.isFinite(Number(sensor[angle]))) issues.push(`${name}: invalid ${angle}`);
    }
    if (sensor.type === "tofsense" && sensor.resolution != null && ![4, 8].includes(Number(sensor.resolution))) {
      issues.push(`${name}: invalid zone mode`);
    }
    if (sensor.type === "imu") continue;
    const range = Number(sensor.range), minRange = Number(sensor.minRange);
    const hFov = Number(sensor.hFov), vFov = Number(sensor.vFov), hz = Number(sensor.hz);
    if (!Number.isFinite(range) || (range <= 0 && !(range===0&&isFixedFocusRgb(sensor)))) issues.push(`${name}: invalid maximum range`);
    if (!Number.isFinite(minRange) || minRange < 0 || minRange > range) issues.push(`${name}: invalid minimum range`);
    if (!Number.isFinite(hFov) || hFov < 0 || hFov > 360) issues.push(`${name}: invalid horizontal FOV`);
    if (!Number.isFinite(vFov) || vFov < 0 || vFov > 180) issues.push(`${name}: invalid vertical FOV`);
    if (!Number.isFinite(hz) || hz <= 0) issues.push(`${name}: invalid update rate`);
  }
  return issues;
}
