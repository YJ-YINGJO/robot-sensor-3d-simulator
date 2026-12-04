// Values transcribed from the supplied A1 sensor parameter table, Sheet1 rows 2–7.
export const rgbCamera={width:1920,height:1080,focusMm:3000,focalLengthMm:1.86,fNumber:1.8};
export const isFixedFocusRgb=sensor=>sensor.type==="rgb"&&String(sensor.model).trim().toUpperCase()==="2M FF";
export const presets = {
  "LDS-50C-E": {
    defaults: {hFov:360, vFov:Math.atan(0.005)*180/Math.PI, minRange:100, hz:10},
    modes: [
      ["low", "10% 反射率 · 15 m", {range:15000}],
      ["high", "90% 反射率 · 40 m", {range:40000}],
    ],
  },
  "SSL-20N": {
    defaults: {hFov:110, vFov:0, minRange:30, hz:30, sampleCount:160},
    modes: [
      ["white", "白色靶面 · 80% / 400 mm", {range:400}],
      ["black", "黑色靶面 · 4% / 300 mm", {range:300}],
    ],
  },
  "DaBai DW2": {
    defaults: {minRange:150, hz:15, pixelWidth:640, baselineMm:40},
    modes: [
      ["depth", "深度 · 常规能级", {hFov:91, vFov:62, range:3000, minRange:150, hz:15, pixelWidth:640}],
      ["depth-high", "深度 · 高能级", {hFov:91, vFov:62, range:5000, minRange:150, hz:15, pixelWidth:640}],
      ["ir", "红外成像", {hFov:94.1, vFov:68.2, range:3000, minRange:0, hz:15, pixelWidth:640}],
      ["color-wide", "彩色成像 · 16:9", {hFov:86, vFov:55, range:3000, minRange:0, hz:30, pixelWidth:1920}],
      ["color-crop", "彩色成像 · 4:3", {hFov:64, vFov:55, range:3000, minRange:0, hz:30, pixelWidth:640}],
    ],
  },
  "2M FF": {
    // The data sheet gives the diagonal only. Match the V2.9 display frustum.
    defaults: {hFov:120,vFov:80,diagonalFov:180,minRange:0,range:0,hz:30},
  },
  "TOFSense-M S": {
    defaults: {hFov:45, vFov:45, minRange:15, hz:15, resolution:8},
    modes: [
      ["600lux", "600 lx · 4 m", {range:4000}],
      ["60klux", "60,000 lx · 2 m", {range:2000}],
      ["100klux", "100,000 lx · 1.2 m", {range:1200}],
    ],
  },
  "GS2-808/805": {
    defaults: {hFov:108, vFov:0, minRange:25, range:300, hz:15, angleStep:0.6},
  },
};

export function canonicalSensorModel(model) {
  const name=String(model??"").trim();
  return Object.keys(presets).find(key=>key.toLowerCase()===name.toLowerCase())??name;
}

export function presetFor(model) {
  const name=canonicalSensorModel(model);
  return Object.hasOwn(presets,name)?presets[name]:undefined;
}

export function presetValues(model) {
  const preset=presetFor(model);
  if(!preset)return {};
  const first=preset.modes?.[0];
  return {...preset.defaults,...(first&&{profile:first[0],...first[2]})};
}

export function pixelModes(sensor) {
  if(sensor.model!=="DaBai DW2")return [];
  if(sensor.profile==="color-wide")return [[320,180],[640,360],[1280,720],[1920,1080]];
  if(sensor.profile==="color-crop")return [[320,240],[640,480]];
  return [[320,200],[640,400]];
}

export function fishEyeFov(diagonal) {
  const {width,height}=rgbCamera,size=Math.hypot(width,height);
  return [diagonal*width/size,diagonal*height/size];
}

export function lineSamples(sensor) {
  if(sensor.model==="LDS-50C-E"&&sensor.hz>0)return Math.min(6000,Math.max(2,Math.round(sensor.hFov/360*30000/sensor.hz)));
  if(sensor.sampleCount)return sensor.sampleCount;
  if(sensor.angleStep>0)return Math.min(6000,Math.max(2,Math.round(sensor.hFov/sensor.angleStep)+1));
  return 0;
}
