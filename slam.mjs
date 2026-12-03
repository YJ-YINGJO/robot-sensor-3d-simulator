// Lightweight 2D occupancy-grid SLAM, no access to true pose in the estimator.
const TAU=Math.PI*2;

export function scanAngle(index,count,span){
 if(count<=1)return 0;
 // A full circle samples the seam once. Partial sweeps include both limits.
 return span*(index/(span>=TAU-1e-9?count:count-1)-.5);
}

export function playbackBudget(remainder,elapsedMs,hz,multiplier){
 const due=remainder+Math.min(250,Math.max(0,elapsedMs))*hz*multiplier/1000;
 const whole=Math.floor(due+1e-9);
 return {steps:Math.min(24,whole),remainder:Math.max(0,due-whole)};
}

// Relative illustrative optical return, not calibrated device RSSI. The bounded square-root compresses the dynamic range.
export function echoStrength(reflectance,incidence,distance){return Math.max(0,Math.min(1,Math.sqrt(Math.max(0,reflectance*incidence)/(1+(distance/.8)**2))));}
export function raySegment(x,y,dx,dy,s){const [ax,ay,bx,by]=s,ux=bx-ax,uy=by-ay,den=dx*uy-dy*ux;if(Math.abs(den)<1e-10)return Infinity;const t=((ax-x)*uy-(ay-y)*ux)/den,u=((ax-x)*dy-(ay-y)*dx)/den;return t>0&&u>=0&&u<=1?t:Infinity;}
export function boxSegments(x0,y0,x1,y1){return [[x0,y0,x1,y0],[x1,y0,x1,y1],[x1,y1,x0,y1],[x0,y1,x0,y0]];}
export function roomSlamScene(bounds,center,size,yaw,height){
 const xmin=-bounds.ymax,xmax=-bounds.ymin,ymin=bounds.xmin,ymax=bounds.xmax;
 const x=-center.y,y=center.x;
 const inset=Math.hypot(size.x,size.y)/2+.05;
 const left=xmin+inset,right=xmax-inset,bottom=ymin+inset,top=ymax-inset;
 const route=left<right&&bottom<top?[[x,y],[left,bottom],[right,bottom],[right,top],[left,top],[x,y]]:[];
 const segments=bounds.walls&&height>=bounds.zmin&&height<=bounds.zmax?boxSegments(xmin,ymin,xmax,ymax):[];
 return {segments,route,yaw,view:{x:(xmin+xmax)/2,y:(ymin+ymax)/2,span:Math.max(xmax-xmin,ymax-ymin)*1.15}};
}
export class Slam {
 constructor(config={}){this.config={range:8,min:.1,fov:360,hz:10,offset:[0,0],yaw:0,speed:.6,...config};this.res=.04;this.n=200;this.origin=-4;this.grid=new Float32Array(this.n*this.n);this.segments=[...boxSegments(-3,-2.5,3,2.5),...boxSegments(-.8,-.8,.65,.35),...boxSegments(1.25,.5,1.95,1.65),...boxSegments(-2.25,.45,-1.4,1.55)];this.route=[[-2,-1.65],[2.45,-1.65],[2.45,2.05],[-2.55,2.05],[-2.55,-1.65],[-2,-1.65]];const room=config.room;
 this.view=room?.view??{x:0,y:0,span:7.1};
 this.originY=this.origin;
 if(room){
  this.segments=room.segments;this.route=room.route;
  this.res=Math.max(.04,this.view.span/200);
  this.origin=this.view.x-this.n*this.res/2;
  this.originY=this.view.y-this.n*this.res/2;
 }
 const [x,y]=this.route[0];
 this.truth={x,y,a:room?.yaw??0};this.pose={...this.truth};this.odom={...this.truth};this.path=[];this.truePath=[];this.odomPath=[];this.frame=0;this.way=1;this.done=false;this.seed=271828;this.lastScan=[];this.score=0;this.errorSum=0;this.lastScan=this.scan();this.update(this.lastScan,this.pose);}
 random(){this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;return this.seed/4294967296;}
 index(x,y){const i=Math.floor((x-this.origin)/this.res),j=Math.floor((y-this.originY)/this.res);return i>=0&&j>=0&&i<this.n&&j<this.n?j*this.n+i:-1;}
 sensor(p){const [x,y]=this.config.offset,c=Math.cos(p.a),s=Math.sin(p.a);return {x:p.x+c*x-s*y,y:p.y+s*x+c*y,a:p.a+this.config.yaw};}
 scan(){const p=this.sensor(this.truth),rays=[],n=Math.max(2,Math.round(this.config.fov*2));for(let i=0;i<n;i++){const a=scanAngle(i,n,this.config.fov*Math.PI/180),dx=Math.cos(p.a+a),dy=Math.sin(p.a+a);let d=Infinity,face=-1;for(let j=0;j<this.segments.length;j++){const t=raySegment(p.x,p.y,dx,dy,this.segments[j]);if(t<d){d=t;face=j;}}const hit=d<=this.config.range;let intensity=0;if(!hit)d=this.config.range;else{const [ax,ay,bx,by]=this.segments[face],ux=bx-ax,uy=by-ay;intensity=echoStrength(face<4?.65:.45,Math.abs(dx*uy-dy*ux)/Math.hypot(ux,uy),d);d+=.008*(this.random()+this.random()-1);}if(d>=this.config.min)rays.push({a,d,hit,intensity});}return rays;}
 likelihood(scan,p){const o=this.sensor(p);let sum=0,n=0;for(let i=0;i<scan.length;i+=8){const r=scan[i];if(!r.hit)continue;const a=o.a+r.a,x=o.x+Math.cos(a)*r.d,y=o.y+Math.sin(a)*r.d;let score=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const k=this.index(x+dx*this.res,y+dy*this.res);if(k>=0&&this.grid[k]>0.7)score=Math.max(score,1/(1+dx*dx+dy*dy));}sum+=score;n++;}return n?sum/n:0;}
 match(scan,pred){if(this.frame===0)return pred;let best=pred,bestS=-Infinity;for(const [ds,da,count] of [[.05,.035,2],[.018,.012,1]]){const center=best;for(let j=-count;j<=count;j++)for(let i=-count;i<=count;i++)for(let k=-count;k<=count;k++){const p={x:center.x+i*ds,y:center.y+j*ds,a:center.a+k*da};const score=this.likelihood(scan,p)-.12*Math.hypot(p.x-pred.x,p.y-pred.y)-.08*Math.abs(p.a-pred.a);if(score>bestS){bestS=score;best=p;}}}this.score=bestS;return best;}
 update(scan,p){const o=this.sensor(p);for(let j=0;j<scan.length;j+=2){const r=scan[j],a=o.a+r.a,dx=Math.cos(a),dy=Math.sin(a);let last=-1;for(let t=0;t<r.d-(r.hit?this.res:0);t+=this.res*.8){const k=this.index(o.x+dx*t,o.y+dy*t);if(k>=0&&k!==last){this.grid[k]=Math.max(-4,this.grid[k]-.22);last=k;}}if(r.hit){const k=this.index(o.x+dx*r.d,o.y+dy*r.d);if(k>=0)this.grid[k]=Math.min(4,this.grid[k]+.85);}}}
 step(){if(this.done)return;const dt=1/Math.max(1,this.config.hz),target=this.route[this.way],dx=target[0]-this.truth.x,dy=target[1]-this.truth.y,dist=Math.hypot(dx,dy),desired=Math.atan2(dy,dx);let turn=Math.atan2(Math.sin(desired-this.truth.a),Math.cos(desired-this.truth.a));const da=Math.max(-dt*1.6,Math.min(dt*1.6,turn)),travel=Math.abs(turn)<.18?Math.min(dist,this.config.speed*dt):0;
 this.truth.a+=da;this.truth.x+=travel*Math.cos(this.truth.a);this.truth.y+=travel*Math.sin(this.truth.a);if(Math.hypot(target[0]-this.truth.x,target[1]-this.truth.y)<.025){this.way++;if(this.way===this.route.length)this.done=true;}
 const noisyD=travel*1.025+travel*.03*(this.random()-.5),noisyA=da+(travel+Math.abs(da))*.022+(this.random()-.5)*.002;const predict=p=>({x:p.x+noisyD*Math.cos(p.a+noisyA),y:p.y+noisyD*Math.sin(p.a+noisyA),a:p.a+noisyA});this.odom=predict(this.odom);const scan=this.scan();this.pose=this.match(scan,predict(this.pose));this.update(scan,this.pose);this.lastScan=scan;this.frame++;this.path.push({...this.pose});this.truePath.push({...this.truth});this.odomPath.push({...this.odom});this.errorSum+=Math.hypot(this.pose.x-this.truth.x,this.pose.y-this.truth.y)**2;
 }
}
