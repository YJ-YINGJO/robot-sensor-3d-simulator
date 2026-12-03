// Convex clipping + planar arrangement. All coordinates are metres.
export const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
export function clip(poly,a,b,c){
 const out=[]; for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],u=a*p[0]+b*p[1]+c,v=a*q[0]+b*q[1]+c;
 if(u>=-1e-10)out.push(p);if((u>1e-10&&v< -1e-10)||(u< -1e-10&&v>1e-10)){const t=u/(u-v);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}}
 return out;
}
export function diskClip(poly,x,y,r,n=96){if(r<=0)return [];for(let i=0;i<n&&poly.length>=3;i++){let a=(i+.5)*Math.PI*2/n,dx=Math.cos(a),dy=Math.sin(a);poly=clip(poly,-dx,-dy,dx*x+dy*y+r*Math.cos(Math.PI/n));}return poly;}
export function circle(x,y,r,n=96){return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)]);}
// Regions are convex polygons with signed membership. Negative polygons are range holes.
// Slice at every vertex and every actual edge intersection, not a raster grid.
export function partition(regions,domain, classify,emit){
 const edges=[],xs=[domain[0],domain[2]];
 for(const [pi,r] of regions.entries()){const p=r.poly;if(p.length<3)continue;const rid=r.id;for(let i=0;i<p.length;i++){let [x,y]=p[i],[X,Y]=p[(i+1)%p.length];xs.push(x);if(Math.abs(X-x)<1e-9)continue;if(X<x){[x,X]=[X,x];[y,Y]=[Y,y];}const m=(Y-y)/(X-x);edges.push({x,X,m,b:y-m*x,rid,pi,w:r.w??1});}}
 for(let i=0;i<edges.length;i++){const a=edges[i];for(let j=i+1;j<edges.length;j++){const b=edges[j],lo=Math.max(a.x,b.x),hi=Math.min(a.X,b.X);if(hi-lo<1e-9||Math.abs(a.m-b.m)<1e-10)continue;const x=(b.b-a.b)/(a.m-b.m);if(x>lo+1e-8&&x<hi-1e-8)xs.push(x);}}
 const cuts=xs.filter(x=>x>=domain[0]-1e-8&&x<=domain[2]+1e-8).sort((a,b)=>a-b).filter((x,i,a)=>i===0||x-a[i-1]>1e-8);
 const flat=y=>({m:0,b:y}); const yAt=(e,x)=>e.m*x+e.b;
 for(let k=0;k<cuts.length-1;k++){const l=cuts[k],r=cuts[k+1],x=(l+r)/2;if(r-l<1e-8)continue;
  const groups=new Map();for(const e of edges){if(x<=e.x||x>=e.X)continue;const key=e.pi;
   if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}
  const events=[];for(const arr of groups.values()){arr.sort((a,b)=>yAt(a,x)-yAt(b,x));for(let i=0;i+1<arr.length;i+=2){const a=arr[i],b=arr[i+1];events.push({e:a,delta:a.w,id:a.rid},{e:b,delta:-b.w,id:b.rid});}}
  events.sort((a,b)=>yAt(a.e,x)-yAt(b.e,x));let low=flat(domain[1]),members=new Map();
  const band=(high)=>{const y0=yAt(low,x),y1=yAt(high,x);if(y1-y0>1e-9){const label=classify(members);if(label!=null)emit(label,[[l,yAt(low,l)],[r,yAt(low,r)],[r,yAt(high,r)],[l,yAt(high,l)]],(r-l)*(y1-y0));}low=high;};
  for(const ev of events){if(yAt(ev.e,x)<domain[1]-1e-8||yAt(ev.e,x)>domain[3]+1e-8)continue;band(ev.e);members.set(ev.id,(members.get(ev.id)||0)+ev.delta);}band(flat(domain[3]));
 }
}

// Choose the first physical intersection; near-range blockers must not be seen through.
export function firstReturn(candidates,min=0){
 let first=null;for(const c of candidates){if(c&&Number.isFinite(c.distance)&&c.distance>=0&&(!first||c.distance<first.distance))first=c;}
 return first&&first.distance>=min?first:null;
}


// Intersect a convex circle approximation with a rectangular analysis surface.
// Clipping is required even when the circle fully contains the rectangle;
// otherwise the partitioner sees no mask boundary inside the analysis domain.
export function circleClipToRect(x, y, radius, domain, n = 96) {
  if (!(radius > 0)) return [];
  let poly = circle(x, y, radius, n);
  poly = clip(poly, 1, 0, -domain[0]);
  poly = clip(poly, -1, 0, domain[2]);
  poly = clip(poly, 0, 1, -domain[1]);
  poly = clip(poly, 0, -1, domain[3]);
  return poly.length >= 3 ? poly : [];
}
