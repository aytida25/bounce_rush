export const LEN=20,WIDTH=8.4,R=.64,LANES=[-2.8,0,2.8],GRAVITY=22,SLIDE_DURATION=.96,SLIDE_HALF=.265,LANE_CHANGE_TIME=.23;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function rand(seed){let x=(seed|0)+0x6d2b79f5|0;x=Math.imul(x^x>>>15,x|1);x^=x+Math.imul(x^x>>>7,x|61);return ((x^x>>>14)>>>0)/4294967296}
export function generate(index,seed=42){
 const r=n=>rand(seed+index*2137+n*719),start=index*LEN,seg={index,start,ground:[[start,start+LEN]],obstacles:[],gems:[],pads:[],power:[],decor:[]};
 const lane=Math.floor(r(1)*3);let x=LANES[lane],type=index<1?'intro':index===1||index%5===4?'low':index===2?'gap':r(2)<.22?'gap':r(2)<.59?'block':r(2)<.83?'mixed':'low';
 if(index<0)type='intro';
 if(type==='intro'){x=0;for(let i=0;i<7;i++)seg.gems.push({x,z:start+4+i*2.25,y:1,id:index+'g'+i})}
 if(type==='low'){
  const z=start+10.8;seg.obstacles.push({kind:'low',x:0,z,w:WIDTH+.25,h:2.75,clearance:.81,d:1.05,id:index+'low'});
  x=index===1?0:x;
  for(let i=0;i<7;i++)seg.gems.push({x,z:start+2.2+i*2.5,y:i===3||i===4?.40:1,id:index+'g'+i});
  if(index===1)seg.pads.push({x:0,z:start+18,id:index+'pad'});
 }else if(type==='gap'){
  let g=3.1+Math.min(index,20)*.06,gs=start+10.8;seg.ground=[[start,gs],[gs+g,start+LEN]];
  if(index%3===0)seg.pads.push({x,z:gs-5.1,id:index+'pad'});
  for(let i=0;i<6;i++)seg.gems.push({x,z:gs-4+i*1.8,y:1+Math.sin(i*Math.PI/5)*1.9,id:index+'g'+i});
 }else if(type==='block'){
  let blocked=[0,1,2].filter(i=>i!==lane);if(r(4)<.35)blocked=blocked.slice(0,1);
  blocked.forEach((l,i)=>seg.obstacles.push({kind:'block',x:LANES[l],z:start+11.6,w:2.05,h:.95+(r(i+7)>.7?.4:0),d:1.1,id:index+'o'+i}));
  for(let i=0;i<7;i++)seg.gems.push({x,z:start+2+i*2.5,y:1,id:index+'g'+i});
 }else if(type==='mixed'){
  const obsLane=(lane+1)%3;seg.obstacles.push({kind:'block',x:LANES[obsLane],z:start+7.2,w:2,h:1.22,d:1.3,id:index+'o0'});
  seg.obstacles.push({kind:'block',x:LANES[(lane+2)%3],z:start+14,w:2.18,h:.96,d:1.2,id:index+'o1'});
  for(let i=0;i<6;i++)seg.gems.push({x,z:start+3+i*2.6,y:1,id:index+'g'+i});
  if(index%4===2)seg.pads.push({x,z:start+9,id:index+'pad'});
 }
 if(index>2&&index%6===4)seg.power.push({x,z:start+16.6,y:1.15,id:index+'shield'});
 return seg
}
export function groundAt(segs,x,z){if(Math.abs(x)>WIDTH/2+.10)return false;return segs.some(s=>s.ground.some(([a,b])=>z>=a-.05&&z<=b+.05))}
export function newPlayer(){return {x:0,lane:1,laneFrom:0,laneTime:LANE_CHANGE_TIME,z:2,y:R,vx:0,vy:0,speed:10,grounded:true,coyote:.12,jumpBuffer:0,hold:0,impact:0,gems:0,combo:0,comboTimer:0,shield:false,dead:false,reason:'',seen:new Set(),passed:new Set(),distance:0,slide:0,blinkCooldown:0,blinkFlash:0,lowCleared:0}}
export function scoreOf(p){return Math.floor(p.distance)*10+p.gems*50+p.lowCleared*100}
export function step(p,input,segs,dt,emit=()=>{}){
 if(p.dead)return;
 dt=clamp(dt,0,.037);const prevZ=p.z,prevY=p.y;
 p.speed=Math.min(23,10+p.distance*.012);
 // A directional tap or swipe picks exactly one adjacent lane; no drifting.
 const delta=clamp(Math.trunc(input.laneDelta||0),-2,2);
 if(delta){const next=clamp(p.lane+delta,0,LANES.length-1);if(next!==p.lane){p.laneFrom=p.x;p.laneTime=0;p.lane=next;emit('lane',next)}}
 const oldX=p.x;p.laneTime=Math.min(LANE_CHANGE_TIME,p.laneTime+dt);
 const amount=p.laneTime/LANE_CHANGE_TIME,eased=amount*amount*(3-2*amount);
 p.x=p.laneFrom+(LANES[p.lane]-p.laneFrom)*eased;p.vx=dt>0?(p.x-oldX)/dt:0;
 p.z+=p.speed*dt;p.impact=Math.max(0,p.impact-dt*4.5);
 p.slide=Math.max(0,p.slide-dt);p.blinkCooldown=Math.max(0,p.blinkCooldown-dt);p.blinkFlash=Math.max(0,p.blinkFlash-dt);
 if(input.down&&p.blinkCooldown===0){
  p.slide=SLIDE_DURATION;p.blinkCooldown=1.06;p.blinkFlash=.26;p.hold=0;p.jumpBuffer=0;p.impact=.85;
  // Blink forward only along solid ground, never across an unsupported gap.
  const safe=p.y>=R-.25&&[0,.4,.8,1.2,1.6].every(d=>groundAt(segs,p.x,p.z+d));
  if(safe){p.z+=1.6;p.y=R;p.grounded=true;p.vy=0;p.coyote=.115}
  else if(!p.grounded){p.vy=Math.min(-13,p.vy);p.coyote=0}
  emit('blink',safe);
 }
 p.distance=Math.max(0,p.z-2);
 if(input.press&&!input.down){p.jumpBuffer=.14;p.slide=0}else p.jumpBuffer=Math.max(0,p.jumpBuffer-dt);
 if(p.grounded)p.coyote=.115;else p.coyote=Math.max(0,p.coyote-dt);
 if(p.jumpBuffer>0&&p.coyote>0){p.vy=8.3;p.grounded=false;p.coyote=0;p.jumpBuffer=0;p.hold=.22;p.impact=.6;emit('jump')}
 if(!p.grounded){p.vy-=(input.hold&&p.hold>0&&p.vy>0?GRAVITY*.43:GRAVITY)*dt;p.hold=Math.max(0,p.hold-dt);p.y+=p.vy*dt;}
 const grounded=groundAt(segs,p.x,p.z);
 if(p.grounded&&!grounded){p.grounded=false;p.vy=0}
 if(!p.grounded&&grounded&&p.vy<=0&&p.y<=R&&prevY>=R-.25){const fall=Math.abs(p.vy);p.y=R;p.vy=0;p.grounded=true;p.impact=clamp(fall/10,.3,1);emit('land',fall)}
 if(p.grounded)p.y=R;
 if(p.y<-8){p.dead=true;p.reason='Fell into the clouds';emit('dead',p.reason);return}
 for(const s of segs){
  for(const pad of s.pads){if(!p.passed.has(pad.id)&&p.grounded&&p.slide===0&&Math.abs(p.x-pad.x)<1.05&&Math.abs(p.z-pad.z)<1){p.passed.add(pad.id);p.vy=11.5;p.grounded=false;p.coyote=0;p.hold=.12;p.impact=1;emit('bounce')}}
  for(const g of s.gems){if(p.seen.has(g.id))continue;const y=p.y-(p.slide>0?R-SLIDE_HALF:0),d=Math.hypot(p.x-g.x,y-g.y,(p.z-g.z)*.9);if(d<1.05){p.seen.add(g.id);p.gems++;p.combo++;p.comboTimer=2.8;emit('gem',p.combo)}}
  for(const g of s.power){if(!p.seen.has(g.id)&&Math.hypot(p.x-g.x,p.y-g.y,p.z-g.z)<1.2){p.seen.add(g.id);p.shield=true;emit('shield')}}
  for(const o of s.obstacles){
   if(p.passed.has(o.id))continue;
   const horizontal=Math.abs(p.x-o.x)<o.w/2+R*.73,present=p.z+R>o.z-o.d/2&&prevZ-R<o.z+o.d/2,low=o.kind==='low',bodyTop=p.y-R+2*(p.slide>0?SLIDE_HALF:R);
   const vertical=low?bodyTop>o.clearance&&p.y-R<o.h:p.y-R*.78<o.h;
   if(horizontal&&present&&vertical){
    p.passed.add(o.id);
    if(p.shield){p.shield=false;p.slide=0;p.vy=5;p.grounded=false;emit('break')}
    else{p.dead=true;p.reason=low?'Hit a low hurdle — blink underneath!':'Crashed into a barrier';emit('dead',p.reason);return}
   }else if(low&&horizontal&&p.z-R>=o.z+o.d/2&&prevZ-R<o.z+o.d/2){
    p.passed.add(o.id);p.lowCleared++;emit('lowpass',p.lowCleared)
   }
  }
 }
 p.comboTimer-=dt;if(p.comboTimer<=0)p.combo=0;
 if(p.seen.size>150){const min=Math.floor(p.z/LEN)-2;for(const id of p.seen)if(parseInt(id,10)<min)p.seen.delete(id)}
 if(p.passed.size>100){const min=Math.floor(p.z/LEN)-2;for(const id of p.passed)if(parseInt(id,10)<min)p.passed.delete(id)}
}
