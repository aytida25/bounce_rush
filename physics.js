export const LEN=20,WIDTH=8.4,R=.64,LANES=[-2.8,0,2.8],GRAVITY=22,SLIDE_DURATION=.96,SLIDE_HALF=.265,LANE_CHANGE_TIME=.23;
export const STAGE_SPAN=120;
export const STAGES=[{id:'highland',name:'Emerald Highlands'},{id:'pipeworks',name:'Copper Pipeworks'},{id:'wildroot',name:'Wildroot Ravine'}];
// Distance begins at z=2. Align terrain transitions with complete generated segments.
export const levelAt=z=>Math.max(1,Math.floor(Math.max(0,z-2)/STAGE_SPAN)+1);
export const stageOf=level=>STAGES[(Math.max(1,level)-1)%STAGES.length];
export const stageAt=z=>stageOf(levelAt(z));
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function rand(seed){let x=(seed|0)+0x6d2b79f5|0;x=Math.imul(x^x>>>15,x|1);x^=x+Math.imul(x^x>>>7,x|61);return ((x^x>>>14)>>>0)/4294967296}
export function generate(index,seed=42){
 const r=n=>rand(seed+index*2137+n*719),start=index*LEN,seg={index,start,stage:stageAt(start+2).id,level:levelAt(start+2),ground:[[start,start+LEN]],obstacles:[],gems:[],pads:[],power:[],decor:[]};
 const lane=Math.floor(r(1)*3);let x=LANES[lane],type=index<1?'intro':index===1||index%5===4?'low':index===2?'gap':r(2)<.22?'gap':r(2)<.59?'block':r(2)<.83?'mixed':'low';
 if(index<0)type='intro';
 if(index>0&&index%6===0)type=seg.stage==='highland'?'block':'mixed'; // clear entry to the next world, plus a first signature hazard
 const hazard=(l,i,z,w,h,d)=>{
  const plant=seg.stage!=='highland'&&(index%6===0||seg.stage==='wildroot'||r(i+44)>.35);
  return plant?{kind:'plant',x:LANES[l],z,w:1.85,h:1.66,d:1.25,id:index+'o'+i}:
  {kind:seg.stage==='pipeworks'?'pipe':'block',x:LANES[l],z,w,h,d,id:index+'o'+i};
 };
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
  blocked.forEach((l,i)=>seg.obstacles.push(hazard(l,i,start+11.6,2.05,.95+(r(i+7)>.7?.4:0),1.1)));
  for(let i=0;i<7;i++)seg.gems.push({x,z:start+2+i*2.5,y:1,id:index+'g'+i});
 }else if(type==='mixed'){
  const obsLane=(lane+1)%3;seg.obstacles.push(hazard(obsLane,0,start+7.2,2,1.22,1.3));
  seg.obstacles.push(hazard((lane+2)%3,1,start+14,2.18,.96,1.2));
  for(let i=0;i<6;i++)seg.gems.push({x,z:start+3+i*2.6,y:1,id:index+'g'+i});
  if(index%4===2)seg.pads.push({x,z:start+9,id:index+'pad'});
 }
 if(index>2&&index%6===4)seg.power.push({x,z:start+16.6,y:1.15,id:index+'shield'});
 return seg
}
export function groundAt(segs,x,z){if(Math.abs(x)>WIDTH/2+.10)return false;return segs.some(s=>s.ground.some(([a,b])=>z>=a-.05&&z<=b+.05))}
export function newPlayer(){return {x:0,level:1,lane:1,laneFrom:0,laneTime:LANE_CHANGE_TIME,z:2,y:R,vx:0,vy:0,speed:10,grounded:true,coyote:.12,jumpBuffer:0,hold:0,impact:0,gems:0,combo:0,comboTimer:0,shield:false,dead:false,reason:'',seen:new Set(),passed:new Set(),distance:0,slide:0,blinkCooldown:0,blinkFlash:0,lowCleared:0,recordCelebrated:false,celebration:null}}
export function scoreOf(p){return Math.floor(p.distance)*10+p.gems*50+p.lowCleared*100}
export const CELEBRATION_TIME=4.5,CELEBRATION_SCALE=.25;
export function activateRecord(p,goal){
 if(p.recordCelebrated||!Number.isFinite(goal)||goal<=0||scoreOf(p)<goal)return false;
 p.recordCelebrated=true;
 const from=Math.floor(p.z/LEN)*LEN;
 p.celebration={from,to:from+LEN*3,remaining:CELEBRATION_TIME,score:scoreOf(p)};
 if(p.y<R){p.y=R;p.vy=0;p.grounded=true;p.coyote=.115}
 return true;
}
export const celebrating=p=>!!p.celebration&&p.celebration.remaining>0;
export function safeSection(p,seg){const zone=p.celebration;return !!zone&&Number.isFinite(seg.start)&&seg.start>=zone.from&&seg.start<zone.to}
export function safeSegments(p,segs){
 if(!p.celebration||p.z>p.celebration.to+LEN)return segs;
 return segs.map(s=>safeSection(p,s)?{...s,safe:true,ground:[[s.start,s.start+LEN]],obstacles:[],pads:[]}:s);
}
export function step(p,input,segs,dt,emit=()=>{},recordGoal=Infinity){
 if(p.dead)return;
 dt=clamp(dt,0,.037);const prevZ=p.z,prevY=p.y;segs=safeSegments(p,segs);
 const checkRecord=()=>{if(activateRecord(p,recordGoal)){segs=safeSegments(p,segs);emit('record',p.celebration.score)}};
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
 p.distance=Math.max(0,p.z-2);checkRecord();const nextLevel=levelAt(p.z);if(nextLevel!==p.level){p.level=nextLevel;emit('stage',nextLevel)}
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
  for(const pad of s.pads){if(!safeSection(p,s)&&!p.passed.has(pad.id)&&p.grounded&&p.slide===0&&Math.abs(p.x-pad.x)<1.05&&Math.abs(p.z-pad.z)<1){p.passed.add(pad.id);p.vy=11.5;p.grounded=false;p.coyote=0;p.hold=.12;p.impact=1;emit('bounce')}}
  for(const g of s.gems){if(p.seen.has(g.id))continue;const y=p.y-(p.slide>0?R-SLIDE_HALF:0),d=Math.hypot(p.x-g.x,y-g.y,(p.z-g.z)*.9);if(d<1.05){p.seen.add(g.id);p.gems++;p.combo++;p.comboTimer=2.8;checkRecord();emit('gem',p.combo)}}
  for(const g of s.power){if(!p.seen.has(g.id)&&Math.hypot(p.x-g.x,p.y-g.y,p.z-g.z)<1.2){p.seen.add(g.id);p.shield=true;emit('shield')}}
  if(safeSection(p,s))continue;
  for(const o of s.obstacles){
   if(p.passed.has(o.id))continue;
   const horizontal=Math.abs(p.x-o.x)<o.w/2+R*.73,present=p.z+R>o.z-o.d/2&&prevZ-R<o.z+o.d/2,low=o.kind==='low',bodyTop=p.y-R+2*(p.slide>0?SLIDE_HALF:R);
   const vertical=low?bodyTop>o.clearance&&p.y-R<o.h:p.y-R*.78<o.h;
   if(horizontal&&present&&vertical){
    p.passed.add(o.id);
    if(p.shield){p.shield=false;p.slide=0;p.vy=5;p.grounded=false;emit('break')}
    else{p.dead=true;p.reason=low?'Hit a low hurdle — blink underneath!':o.kind==='plant'?'Caught by a snaproot plant!':'Crashed into a barrier';emit('dead',p.reason);return}
   }else if(low&&horizontal&&p.z-R>=o.z+o.d/2&&prevZ-R<o.z+o.d/2){
    p.passed.add(o.id);p.lowCleared++;checkRecord();emit('lowpass',p.lowCleared)
   }
  }
 }
 p.comboTimer-=dt;if(p.comboTimer<=0)p.combo=0;
 if(p.seen.size>150){const min=Math.floor(p.z/LEN)-2;for(const id of p.seen)if(parseInt(id,10)<min)p.seen.delete(id)}
 if(p.passed.size>100){const min=Math.floor(p.z/LEN)-2;for(const id of p.passed)if(parseInt(id,10)<min)p.passed.delete(id)}
}
