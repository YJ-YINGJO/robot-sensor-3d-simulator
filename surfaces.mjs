// Local 3D room faces used by the planar FOV/coverage intersection engine.
// Coordinates are metres; each face uses base + u*U + v*V.
export function roomSurfaceSpecs(bounds, groundZ, targetHeight) {
  if (!bounds) return [];
  const width = bounds.xmax - bounds.xmin;
  const depth = bounds.ymax - bounds.ymin;
  const height = bounds.zmax - bounds.zmin;
  const faces = [];
  const z = groundZ + targetHeight;
  if (z >= bounds.zmin - 1e-9 && z <= bounds.zmax + 1e-9) {
    faces.push({
      id: "floor", name: `地面高度截面 ${Math.round(targetHeight * 1000)}mm`,
      base: [bounds.xmin, bounds.ymin, z], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1],
      box: [0, 0, width, depth]
    });
  }
  if (bounds.walls) {
    faces.push(
      {id:"front",name:"前墙",base:[bounds.xmin,bounds.ymin,bounds.zmin],u:[1,0,0],v:[0,0,1],n:[0,1,0],box:[0,0,width,height]},
      {id:"back",name:"后墙",base:[bounds.xmin,bounds.ymax,bounds.zmin],u:[1,0,0],v:[0,0,1],n:[0,-1,0],box:[0,0,width,height]},
      {id:"left",name:"左墙",base:[bounds.xmin,bounds.ymin,bounds.zmin],u:[0,1,0],v:[0,0,1],n:[1,0,0],box:[0,0,depth,height]},
      {id:"right",name:"右墙",base:[bounds.xmax,bounds.ymin,bounds.zmin],u:[0,1,0],v:[0,0,1],n:[-1,0,0],box:[0,0,depth,height]}
    );
  }
  return faces;
}

export function projectedCircleRadius(radius, perpendicularDistance) {
  const r = Math.max(0, Number(radius) || 0);
  const d = Math.abs(Number(perpendicularDistance) || 0);
  const r2 = r * r - d * d;
  return r2 > 0 ? Math.sqrt(r2) : 0;
}
