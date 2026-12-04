import {isFixedFocusRgb, pixelModes, presetFor} from "./sensor-presets.mjs";
import {auditSensorConfig} from "./sensor-audit.mjs";

const fields = [
  ["ID","id"], ["器件类型","type"], ["器件名称","name"], ["型号","model"],
  ["X (mm)","posMm.0"], ["Y (mm)","posMm.1"], ["Z (mm)","posMm.2"],
  ["Yaw (°)","yaw"], ["Pitch (°)","pitch"], ["Roll (°)","roll"],
  ["水平FOV (°)","hFov"], ["垂直FOV (°)","vFov"],
  ["最小量程 (mm)","minRange"], ["最大量程 (mm)","range"], ["更新频率 (Hz)","hz"],
  ["外壳宽 (mm)","dims.0"], ["外壳深 (mm)","dims.1"], ["外壳高 (mm)","dims.2"],
  ["点阵边长 (4 或 8)","resolution"], ["工况代码","profile"], ["图像宽 (px)","pixelWidth"],
  ["线阵采样点数","sampleCount"], ["角采样间隔 (°)","angleStep"],
  ["对角FOV (°)","diagonalFov"], ["颜色","color"], ["来源","source"], ["备注","note"],
];
const textKeys = new Set(["id","type","name","model","profile","color","source","note"]);
const optionalNumbers = new Set(["resolution","pixelWidth","sampleCount","angleStep","diagonalFov"]);

export function sensorRows(sensors) {
  return [fields.map(([header])=>header),...sensors.map(sensor=>fields.map(([,key])=>{
    if(isFixedFocusRgb(sensor)&&(key==="range"||key==="minRange"))return null;
    const [property,index]=key.split(".");
    return (index===undefined?sensor[property]:sensor[property][index])??null;
  }))];
}

export function sensorsFromRows([headers,...values], allowedTypes) {
  if(!headers||!values.length||values.length>500)throw new Error("请导入含 1–500 行器件的导出表格。");
  const indices=fields.map(([header])=>{
    const index=headers.indexOf(header);
    if(index<0||index!==headers.lastIndexOf(header))throw new Error("缺少列或列重复 · "+header);
    return index;
  });
  const sensors=values.map((row,rowIndex)=>{
    const sensor={posMm:[],dims:[]};
    const reject=field=>{throw new Error(`表格第 ${rowIndex+2} 行参数无效 · ${field}`);};
    for(const [index,[header,key]] of fields.entries()){
      const value=row[indices[index]];
      if(textKeys.has(key)){
        if(value!=null&&typeof value!=="string")reject(header);
        if(key==="profile"&&(value==null||value===""))continue;
        sensor[key]=value??"";
        continue;
      }
      if((value==null||value==="")&&optionalNumbers.has(key))continue;
      if((value==null||value==="")&&isFixedFocusRgb(sensor)&&(key==="range"||key==="minRange")){
        sensor[key]=0;
        continue;
      }
      if(typeof value!=="number"||!Number.isFinite(value))reject(header);
      const [property,slot]=key.split(".");
      if(slot===undefined)sensor[property]=value;
      else sensor[property][slot]=value;
    }
    if(!allowedTypes.has(sensor.type)||!sensor.id.trim()||!sensor.name.trim()||!/^#[0-9a-f]{6}$/i.test(sensor.color))reject("ID、器件类型、名称或颜色");
    if(sensor.profile&&!presetFor(sensor.model)?.modes?.some(([id])=>id===sensor.profile))reject("工况代码");
    if(sensor.pixelWidth!==undefined&&!pixelModes(sensor).some(([width])=>width===sensor.pixelWidth))reject("图像宽");
    if(sensor.sampleCount!==undefined&&(!Number.isInteger(sensor.sampleCount)||sensor.sampleCount<2||sensor.sampleCount>6000))reject("线阵采样点数");
    if(sensor.angleStep!==undefined&&(sensor.angleStep<=0||sensor.angleStep>360))reject("角采样间隔");
    if(sensor.diagonalFov!==undefined&&(sensor.diagonalFov<=0||sensor.diagonalFov>200))reject("对角FOV");
    if(sensor.posMm.some(value=>Math.abs(value)>40000)||sensor.range>50000||sensor.hz>1000||
       Math.abs(sensor.yaw)>360||Math.abs(sensor.pitch)>180||Math.abs(sensor.roll)>360)reject("位置、量程、频率或姿态");
    const errors=auditSensorConfig([sensor]);
    // Zero frequency pauses measurement, as in the parameter panel.
    if(errors.some(error=>!(sensor.hz===0&&error.endsWith("invalid update rate"))&&
      !(sensor.range===0&&sensor.minRange===0&&error.endsWith("invalid maximum range"))))reject(errors[0]);
    return sensor;
  });
  if(new Set(sensors.map(sensor=>sensor.id)).size!==sensors.length)throw new Error("同一器件 ID 出现多次。");
  return sensors;
}
