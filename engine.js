import {PROFILE_STEPS,profilePoint} from './terrain.js?v=6';
// Small instanced WebGL renderer; all world geometry is generated locally.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], normalize=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}, dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
export function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2),r=1/(near-far);return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*r,-1,0,0,2*far*near*r,0]}
export function view(eye,at){let z=normalize(eye.map((v,i)=>v-at[i])),x=normalize(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
export function mul(a,b){let out=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];return out}
export function qmul(a,b){return [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]}
export function quat(axis,angle){const l=Math.hypot(...axis)||1,s=Math.sin(angle/2)/l;return [axis[0]*s,axis[1]*s,axis[2]*s,Math.cos(angle/2)]}
function basis(q){let [x,y,z,w]=q;return [1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w,2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w,2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]}
const vsrc=`attribute vec3 aPos,aNormal;
attribute vec4 i0,i1,i2,iColor;
uniform mat4 vp;
varying vec3 wPos,vNormal,lPos;
varying vec4 color;
void main(){
 vec4 p=vec4(aPos,1.); wPos=vec3(dot(i0,p),dot(i1,p),dot(i2,p));
 vec3 bx=vec3(i0.x,i1.x,i2.x),by=vec3(i0.y,i1.y,i2.y),bz=vec3(i0.z,i1.z,i2.z);
 vNormal=normalize(bx*aNormal.x/max(dot(bx,bx),.0001)+by*aNormal.y/max(dot(by,by),.0001)+bz*aNormal.z/max(dot(bz,bz),.0001));
 lPos=aPos;color=iColor;gl_Position=vp*vec4(wPos,1.);
}`;
const fsrc=`precision mediump float;
varying vec3 wPos,vNormal,lPos;
varying vec4 color;
uniform vec3 eye,fogColor;
void main(){
 vec3 n=normalize(vNormal),sun=normalize(vec3(-.55,1.,.32)),v=normalize(eye-wPos);
 float diff=max(dot(n,sun),0.),ambient=.64+.18*n.y;
 vec3 c=color.rgb;float mat=color.a;
 if(mat>.5&&mat<1.5){
  // A painted stripe and seams on the actual rolling sphere.
  vec3 local=normalize(lPos);
  float band=abs(local.y),ripple=.055*sin(atan(local.z,local.x)*5.);
  if(abs(band-.46-ripple)<.063)c=mix(c,vec3(1.,.91,.67),.94);
  if(abs(band-.55-ripple)<.021)c=vec3(.36,.17,.065);
  float d=length(local-vec3(0.,.97,.21));if(d<.27)c=mix(c,vec3(1.,.71,.26),.9);
 }
 if(mat>4.5&&mat<5.5){float fleck=fract(sin(dot(floor(wPos*3.),vec3(12.9898,78.233,31.89)))*43758.5453); c*=.94+.12*fleck;}
 vec3 lit=c*(ambient+diff*.58)+vec3(.045,.045,.075)*(1.-diff);
 float spec=pow(max(dot(n,normalize(sun+v)),0.),mat>.5&&mat<2.5?34.:10.);
 if(mat>.5&&mat<1.5){lit+=vec3(1.,.86,.52)*spec*.65;lit+=vec3(.96,.68,.35)*pow(1.-max(dot(n,v),0.),3.)*.18;}
 else if(mat>1.5&&mat<2.5){lit+=vec3(1.,.94,.6)*spec*.8;lit+=c*.22;}
 else if(mat>3.5&&mat<4.5)lit=mix(lit,c,0.68)+c*.16;
 else lit+=spec*.035;
 if(mat>5.5)lit=c;
 float dist=length(wPos-eye),fog=1.-exp(-dist*.008-dist*dist*.000035);
 gl_FragColor=vec4(mix(lit,fogColor,clamp(fog,0.,.94)),1.);
}`;
function mesh(){return []}
function tri(a,b,c,out,n){n=n||normalize(cross(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i])));for(const p of [a,b,c])out.push(...p,...n)}
function cube(){const out=mesh(),p=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];for(const [a,b,c,d] of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]]){tri(p[a],p[b],p[c],out);tri(p[a],p[c],p[d],out)}return out}
function sphere(rows=17,cols=28){const out=mesh(),point=(a,b)=>[Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)];for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){let a=i*Math.PI/rows,b=j*Math.PI*2/cols,c=(i+1)*Math.PI/rows,d=(j+1)*Math.PI*2/cols;for(const p of [point(a,b),point(c,b),point(c,d),point(a,b),point(c,d),point(a,d)])out.push(...p,...p)}return out}
function cylinder(top=1,bottom=1,sides=10){let out=mesh();for(let i=0;i<sides;i++){let a=i*2*Math.PI/sides,b=(i+1)*2*Math.PI/sides,p=[Math.cos(a)*top,.5,Math.sin(a)*top],q=[Math.cos(b)*top,.5,Math.sin(b)*top],r=[Math.cos(a)*bottom,-.5,Math.sin(a)*bottom],s=[Math.cos(b)*bottom,-.5,Math.sin(b)*bottom];tri(p,s,r,out);tri(p,q,s,out);tri([0,.5,0],p,q,out,[0,1,0]);tri([0,-.5,0],s,r,out,[0,-1,0])}return out}
function diamond(sides=6){const out=mesh();for(let i=0;i<sides;i++){let a=i*Math.PI*2/sides,b=(i+1)*Math.PI*2/sides,p=[Math.cos(a),0,Math.sin(a)],q=[Math.cos(b),0,Math.sin(b)];tri([0,1,0],q,p,out);tri([0,-1,0],p,q,out)}return out}
function disc(sides=28){let out=mesh();for(let i=0;i<sides;i++){let a=i*Math.PI*2/sides,b=(i+1)*Math.PI*2/sides;tri([0,0,0],[Math.cos(a),0,Math.sin(a)],[Math.cos(b),0,Math.sin(b)],out,[0,1,0])}return out}
// A variable cross-section extrudes real solid lane geometry, not a texture swap.
function roadProfile(t,sides=16){
 const out=mesh(),center=[0,-(.25+t*.65),-.5];
 for(let i=0;i<sides;i++){
  const a=i*2*Math.PI/sides,b=(i+1)*2*Math.PI/sides,[x,y]=profilePoint(a,t),[xx,yy]=profilePoint(b,t);
  const p=[x,y,-.5],q=[xx,yy,-.5],r=[x,y,.5],s=[xx,yy,.5];
  tri(p,q,s,out);tri(p,s,r,out);
  tri(center,q,p,out,[0,0,-1]);tri([center[0],center[1],.5],r,s,out,[0,0,1]);
 }
 return out
}
// Curved, tapered botanical leaves with a raised midrib and gently wavy margins.
function leafBlade(rows=8,cols=4){
 const out=mesh(),point=(u,v)=>{const width=Math.pow(Math.sin(Math.PI*u),.72)*(1+.085*Math.sin(u*32));return [v*width,.02+u,.27*Math.sin(u*Math.PI)-.115*Math.abs(v)**1.5*width+.045*Math.sin(u*13)*v]};
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
  const a=point(i/rows,-1+j*2/cols),b=point((i+1)/rows,-1+j*2/cols),c=point((i+1)/rows,-1+(j+1)*2/cols),d=point(i/rows,-1+(j+1)*2/cols);
  tri(a,b,c,out);tri(a,c,d,out);tri(a,c,b,out);tri(a,d,c,out);
 }
 return out
}
function profileModels(sides){let all={};for(let i=0;i<=PROFILE_STEPS;i++)all['road'+i]=roadProfile(i/PROFILE_STEPS,sides);return all}
const colorCache=new Map();
function rgb(hex){if(!colorCache.has(hex)){let v=Number.parseInt(hex.replace('#',''),16);colorCache.set(hex,[(v>>16&255)/255,(v>>8&255)/255,(v&255)/255])}return colorCache.get(hex)}
export class Renderer{
 constructor(canvas){
 this.canvas=canvas;const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'high-performance'});if(!gl)throw Error('WebGL is unavailable');this.gl=gl;this.ext=gl.getExtension('ANGLE_instanced_arrays');if(!this.ext)throw Error('WebGL instancing unavailable');
 const compile=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 let p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vsrc));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fsrc));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);this.program=p;this.attrs={};for(let n of ['aPos','aNormal','i0','i1','i2','iColor'])this.attrs[n]=gl.getAttribLocation(p,n);this.uniform={};for(let n of ['vp','eye','fogColor'])this.uniform[n]=gl.getUniformLocation(p,n);
 this.meshes={};let sources={cube:cube(),ball:sphere(),orb:sphere(7,12),organic:sphere(12,20),blade:leafBlade(),vine:cylinder(.72,1,15),...profileModels(20),column:cylinder(.88,1,10),rock:cylinder(1,.48,7),cone:cylinder(.05,1,7),leaf:diamond(5),gem:diamond(7),disc:disc()};Object.entries(sources).forEach(([name,arr])=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);this.meshes[name]={buf:b,count:arr.length/6,data:[],inst:gl.createBuffer()}});
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
 }
 begin(){for(let m of Object.values(this.meshes))m.data.length=0}
 add(type,x,y,z,sx,sy,sz,hex,material=0,rotation=0){
 const m=this.meshes[type];if(!m)return;let r=Array.isArray(rotation)?basis(rotation):[Math.cos(rotation),0,Math.sin(rotation),0,1,0,-Math.sin(rotation),0,Math.cos(rotation)],c=rgb(hex);
 m.data.push(r[0]*sx,r[1]*sy,r[2]*sz,x,r[3]*sx,r[4]*sy,r[5]*sz,y,r[6]*sx,r[7]*sy,r[8]*sz,z,...c,material);
 }
 render(eye,target,fov=Math.PI/3.45){
 let gl=this.gl,ext=this.ext,canvas=this.canvas,dpr=Math.min(window.devicePixelRatio||1,canvas.clientWidth<800?1.25:1.5),width=Math.floor(canvas.clientWidth*dpr),height=Math.floor(canvas.clientHeight*dpr);if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);gl.uniformMatrix4fv(this.uniform.vp,false,new Float32Array(mul(perspective(fov,width/Math.max(1,height),.1,220),view(eye,target))));gl.uniform3fv(this.uniform.eye,eye);gl.uniform3fv(this.uniform.fogColor,[.60,.83,.96]);
 for(let m of Object.values(this.meshes)){if(!m.data.length)continue;gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);for(let [n,off] of [['aPos',0],['aNormal',12]]){const a=this.attrs[n];gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,off);ext.vertexAttribDivisorANGLE(a,0)}gl.bindBuffer(gl.ARRAY_BUFFER,m.inst);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.data),gl.DYNAMIC_DRAW);for(let [i,n] of ['i0','i1','i2','iColor'].entries()){let a=this.attrs[n];gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,64,i*16);ext.vertexAttribDivisorANGLE(a,1)}ext.drawArraysInstancedANGLE(gl.TRIANGLES,0,m.count,m.data.length/16)}
 }
}

// Canvas-based software 3D renderer. Projects the same meshes and coordinates,
// preserving the game and camera on devices that cannot create WebGL contexts.
export class CanvasRenderer {
 constructor(canvas){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});if(!this.ctx)throw Error('Canvas unavailable');this.software=true;
  this.models={cube:cube(),column:cylinder(.88,1,8),rock:cylinder(1,.48,6),cone:cylinder(.05,1,6),leaf:diamond(5),gem:diamond(6),disc:disc(20),orb:sphere(4,7),organic:sphere(7,12),blade:leafBlade(5,2),vine:cylinder(.72,1,8),...profileModels(12),ball:sphere(13,22)};
  this.objs=[];
 }
 begin(){this.objs.length=0}
 add(type,x,y,z,sx,sy,sz,hex,mat=0,rotation=0){
  let r=Array.isArray(rotation)?basis(rotation):[Math.cos(rotation),0,Math.sin(rotation),0,1,0,-Math.sin(rotation),0,Math.cos(rotation)];
  this.objs.push({type,x,y,z,sx,sy,sz,c:rgb(hex),mat,r});
 }
 render(eye,target,fov){
  const cv=this.canvas,ctx=this.ctx,ratio=Math.min(1,1200/Math.max(cv.clientWidth,1),900/Math.max(cv.clientHeight,1)),w=Math.round(cv.clientWidth*ratio),h=Math.round(cv.clientHeight*ratio);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  ctx.clearRect(0,0,w,h);
  const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#299fec');sky.addColorStop(.48,'#c0efff');sky.addColorStop(1,'#98d9f7');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  const sun=ctx.createRadialGradient(w*.83,h*.15,0,w*.83,h*.15,w*.33);sun.addColorStop(0,'#fff7c79e');sun.addColorStop(.27,'#fbf4bc38');sun.addColorStop(1,'#fff4b400');ctx.fillStyle=sun;ctx.fillRect(0,0,w,h);
  let forward=normalize(target.map((v,i)=>v-eye[i])),right=normalize(cross(forward,[0,1,0])),up=cross(right,forward),fl=h/(2*Math.tan(fov/2)),faces=[];
  function cp(x,y,z){let a=x-eye[0],b=y-eye[1],c=z-eye[2];return [a*right[0]+b*right[1]+c*right[2],a*up[0]+b*up[1]+c*up[2],a*forward[0]+b*forward[1]+c*forward[2]]}
  function screen(v){return [w/2+v[0]*fl/v[2],h/2-v[1]*fl/v[2]]}
  const light=normalize([-.55,1,.32]),fogColor=[.60,.83,.96];
  function css(color,b=1,fog=0,extra=0){return 'rgb('+color.map((c,i)=>Math.round(clamp((c*b+extra)*(1-fog)+fogColor[i]*fog,0,1)*255)).join(',')+')'}
  for(const o of this.objs){
   const {x,y,z,sx,sy,sz,r,c,mat,type}=o,p=cp(x,y,z),rad=Math.hypot(sx,sy,sz)*(type==='cube'?.56:1.05),dist=p[2];
   if(dist+rad<.22||dist-rad>136)continue;
   let pr=fl*rad/Math.max(.25,dist),sc=screen([p[0],p[1],Math.max(.25,p[2])]);if(sc[0]+pr<0||sc[0]-pr>w||sc[1]+pr<0||sc[1]-pr>h)continue;
   let fog=clamp(1-Math.exp(-Math.max(0,dist)*.0075-Math.max(0,dist)**2*.000035),0,.96);
   let layer=type.startsWith('road')?2:Math.abs(x)>6.5?0:y<-.15?1:(type==='cube'&&y<.04&&sy<.36?2:3);
   if(type==='orb'||type==='organic'){
    let rx=fl*sx/Math.max(.2,dist),ry=fl*sy/Math.max(.2,dist);
    const organic=type==='organic'&&dist<64;
    faces.push({layer,depth:dist,ellipse:[sc[0],sc[1],rx,ry],fill:css(c,1.04,fog),highlight:organic?css(c,1.24,fog,.04):null,shade:organic?css(c,.63,fog):null});continue
   }
   if(type==='ball'&&dist>1){
    faces.push({layer:y<-.4?1:5,depth:dist,ball:o,center:sc,radius:fl*sy/dist,fog});continue
   }
   let model=this.models[type];if(!model)continue;
   if(type==='cube'){
     // Draw cube faces as quads instead of overlapping triangles.
     const points=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
     let worldPoints=points.map(([a,b,c])=>[x+r[0]*a*sx+r[1]*b*sy+r[2]*c*sz,y+r[3]*a*sx+r[4]*b*sy+r[5]*c*sz,z+r[6]*a*sx+r[7]*b*sy+r[8]*c*sz]),cameraPoints=worldPoints.map(a=>cp(...a));
     for(let [indices,n0] of [[[0,3,2,1],[0,0,-1]],[[4,5,6,7],[0,0,1]],[[0,4,7,3],[-1,0,0]],[[1,2,6,5],[1,0,0]],[[3,7,6,2],[0,1,0]],[[0,1,5,4],[0,-1,0]]]){
       if(Math.abs(x)<4.6&&y<-.19&&sx>5&&n0[1]>.5)continue;
       if(layer===2&&sx>2.5&&sy<.25&&n0[1]<.5)continue;
       let n=[r[0]*n0[0]+r[1]*n0[1]+r[2]*n0[2],r[3]*n0[0]+r[4]*n0[1]+r[5]*n0[2],r[6]*n0[0]+r[7]*n0[1]+r[8]*n0[2]],a=worldPoints[indices[0]];
       if(dot(n,eye.map((v,i)=>v-a[i]))<-.01)continue;
       let vs=indices.map(i=>cameraPoints[i]);if(vs.every(v=>v[2]<.14))continue;
       if(vs.some(v=>v[2]<.14)){let clipped=[];for(let j=0;j<vs.length;j++){let a=vs[j],b=vs[(j+1)%vs.length];if(a[2]>=.14)clipped.push(a);if((a[2]>=.14)!==(b[2]>=.14)){let k=(.14-a[2])/(b[2]-a[2]);clipped.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,.14])}}vs=clipped;if(vs.length<3)continue}
       let pts=vs.map(screen),xs=pts.map(v=>v[0]),ys=pts.map(v=>v[1]);if(Math.max(...xs)<0||Math.min(...xs)>w||Math.max(...ys)<0||Math.min(...ys)>h)continue;
       let depth=vs.reduce((a,b)=>a+b[2],0)/vs.length,shade=mat>3.5&&mat<4.5?1.12:.65+.17*n[1]+Math.max(dot(n,light),0)*.62;
       faces.push({layer,depth,points:pts,fill:css(c,shade,fog)});
     }
     continue;
   }
   for(let k=0;k<model.length;k+=18){
    const ax=model[k],ay=model[k+1],az=model[k+2],bx=model[k+6],by=model[k+7],bz=model[k+8],cx=model[k+12],cy=model[k+13],cz=model[k+14];
    let nx=(model[k+3]+model[k+9]+model[k+15])/3/Math.max(sx,.002),ny=(model[k+4]+model[k+10]+model[k+16])/3/Math.max(sy,.002),nz=(model[k+5]+model[k+11]+model[k+17])/3/Math.max(sz,.002);
    let n=normalize([r[0]*nx+r[1]*ny+r[2]*nz,r[3]*nx+r[4]*ny+r[5]*nz,r[6]*nx+r[7]*ny+r[8]*nz]);
    const world=(a,b,c)=>[x+r[0]*a*sx+r[1]*b*sy+r[2]*c*sz,y+r[3]*a*sx+r[4]*b*sy+r[5]*c*sz,z+r[6]*a*sx+r[7]*b*sy+r[8]*c*sz];
    let pa=world(ax,ay,az),pb=world(bx,by,bz),pc=world(cx,cy,cz),center=[(pa[0]+pb[0]+pc[0])/3,(pa[1]+pb[1]+pc[1])/3,(pa[2]+pb[2]+pc[2])/3];
    if(dot(n,eye.map((v,i)=>v-center[i]))<-.05)continue;
    let vs=[cp(...pa),cp(...pb),cp(...pc)];
    if(vs.every(a=>a[2]<.14))continue;
    // Near-plane polygon clipping prevents large perspective artifacts.
    if(vs.some(a=>a[2]<.14)){let clipped=[];for(let i=0;i<vs.length;i++){let a=vs[i],b=vs[(i+1)%vs.length];if(a[2]>=.14)clipped.push(a);if((a[2]>=.14)!==(b[2]>=.14)){let t=(.14-a[2])/(b[2]-a[2]);clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.14])}}vs=clipped;if(vs.length<3)continue}
    let points=vs.map(screen),xs=points.map(a=>a[0]),ys=points.map(a=>a[1]);if(Math.max(...xs)<0||Math.min(...xs)>w||Math.max(...ys)<0||Math.min(...ys)>h)continue;
    let depth=vs.reduce((a,b)=>a+b[2],0)/vs.length,shade=mat>5.5?1:mat>3.5&&mat<4.5?1.12:.65+.17*n[1]+Math.max(dot(n,light),0)*.62,extra=mat>1.5&&mat<2.5?.07:0;
    let f=clamp(1-Math.exp(-Math.max(0,depth)*.009-Math.max(0,depth)**2*.00004),0,.96);
    faces.push({layer,depth,points,fill:css(c,shade,f,extra)});
   }
  }
  faces.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
  for(let face of faces){
   if(face.ball){
    let o=face.ball,[cx,cy]=face.center,rr=face.radius,rx=rr*o.sx/o.sy;
    ctx.save();ctx.translate(cx,cy);ctx.scale(rx/rr,1);ctx.beginPath();ctx.arc(0,0,rr,0,Math.PI*2);ctx.clip();
    let g=ctx.createRadialGradient(-rr*.36,-rr*.45,rr*.07,0,0,rr*1.08);g.addColorStop(0,'#fff0d3');g.addColorStop(.24,'#ff9184');g.addColorStop(.55,'#f74a58');g.addColorStop(.86,'#d42043');g.addColorStop(1,'#8d1746');ctx.fillStyle=g;ctx.fillRect(-rr,-rr,rr*2,rr*2);
    // Rotate the painted latitude stripes with the ball quaternion.
    let r=o.r;
    for(let latitude of [-.46,.46]){const rad=Math.sqrt(1-latitude*latitude);let path=false;ctx.beginPath();for(let i=0;i<=100;i++){let a=i*Math.PI*2/100,x=Math.cos(a)*rad,y=latitude,z=Math.sin(a)*rad,n=[r[0]*x+r[1]*y+r[2]*z,r[3]*x+r[4]*y+r[5]*z,r[6]*x+r[7]*y+r[8]*z];if(dot(n,forward)<.02){let xx=dot(n,right)*rr,yy=-dot(n,up)*rr;path?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);path=true}else path=false}ctx.lineWidth=rr*.12;ctx.strokeStyle='#fff1e7e6';ctx.stroke()}
    let highlight=ctx.createRadialGradient(-rr*.38,-rr*.44,0,-rr*.38,-rr*.44,rr*.46);highlight.addColorStop(0,'#fff5d5b0');highlight.addColorStop(1,'#fff5d500');ctx.fillStyle=highlight;ctx.fillRect(-rr,-rr,rr*2,rr*2);ctx.restore();continue
   }
   ctx.fillStyle=face.fill;ctx.beginPath();if(face.ellipse){let [a,b,c,d]=face.ellipse;if(face.highlight){let g=ctx.createRadialGradient(a-c*.28,b-d*.32,0,a,b,Math.max(1,c,d));g.addColorStop(0,face.highlight);g.addColorStop(.58,face.fill);g.addColorStop(1,face.shade);ctx.fillStyle=g}ctx.ellipse(a,b,Math.max(0,c),Math.max(0,d),0,0,Math.PI*2)}else{let pts=face.points;ctx.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)ctx.lineTo(...pts[i]);ctx.closePath()}
   ctx.fill();
   // Fine matching stroke removes seams between adjacent triangles.
   if(face.points){ctx.strokeStyle=face.fill;ctx.lineWidth=.45;ctx.stroke()}
  }
 }
}
