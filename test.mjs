import assert from 'node:assert/strict';
import {generate,newPlayer,step,LEN,R,WIDTH,groundAt,scoreOf,SLIDE_HALF,LANES,LANE_CHANGE_TIME} from './physics.js';
let checked=0;
for(let seed=1;seed<=20;seed++)for(let i=0;i<150;i++){
 let s=generate(i,seed);assert.deepEqual(s,generate(i,seed));assert(s.ground.length>=1);
 assert(s.ground.every(([a,b])=>a>=i*LEN&&b<=(i+1)*LEN&&a<b));
 assert(s.obstacles.length<=2);assert(s.gems.length>0);assert(s.gems.every(g=>Math.abs(g.x)<WIDTH/2));
 checked++;
}
const flat={ground:[[-50,1000]],obstacles:[],gems:[],pads:[],power:[]};
let p=newPlayer(),input={steer:0,press:true,hold:true},max=0;
for(let i=0;i<140;i++){step(p,input,[flat],.01);input.press=false;max=Math.max(max,p.y)}
assert(max>R+1);assert(p.grounded);assert.equal(p.y,R);
let short=newPlayer();let high=0;for(let i=0;i<140;i++){step(short,{steer:0,press:i===0,hold:false},[flat],.01);high=Math.max(high,short.y)}assert(max>high+.1);
let turn=newPlayer();step(turn,{laneDelta:1},[flat],.01);assert.equal(turn.lane,2);assert(turn.x>0&&turn.x<LANES[2]);for(let i=0;i<40;i++)step(turn,{},[flat],.01);assert.equal(turn.x,LANES[2]);assert.equal(turn.vx,0);
for(let i=0;i<40;i++)step(turn,{laneDelta:i===0?1:0},[flat],.01);assert.equal(turn.x,LANES[2]);
for(let i=0;i<40;i++)step(turn,{laneDelta:i===0?-1:0},[flat],.01);assert.equal(turn.lane,1);assert.equal(turn.x,0);
for(let i=0;i<40;i++)step(turn,{laneDelta:i===0?-1:0},[flat],.01);assert.equal(turn.x,LANES[0]);
for(let i=0;i<40;i++)step(turn,{laneDelta:i===0?-1:0},[flat],.01);assert.equal(turn.lane,0);assert.equal(turn.x,LANES[0]);
let reversal=newPlayer();step(reversal,{laneDelta:-1},[flat],.01);step(reversal,{laneDelta:1,press:true},[flat],.01);for(let i=0;i<40;i++)step(reversal,{},[flat],.01);assert.equal(reversal.x,0);assert(!reversal.grounded);
let off=newPlayer();for(let i=0;i<180;i++)step(off,{laneDelta:i===0?-1:0},[{...flat,ground:[]}],.01);assert(off.dead);
let hit=newPlayer();let obs={...flat,obstacles:[{x:0,z:3.6,w:2,h:1,d:1,id:'1o'}]};for(let i=0;i<100;i++)step(hit,{steer:0},[obs],.01);assert(hit.dead);
let shield=newPlayer();shield.shield=true;for(let i=0;i<100;i++)step(shield,{steer:0},[obs],.01);assert(!shield.dead&&!shield.shield);
let spring=newPlayer();let pad={...flat,pads:[{x:0,z:3,id:'1p'}]};for(let i=0;i<8;i++)step(spring,{steer:0},[pad],.01);assert(spring.vy>9&&!spring.grounded);
let gap=newPlayer();gap.z=7;let bridge={...flat,ground:[[0,10],[14,40]]};for(let i=0;i<140;i++)step(gap,{steer:0,press:i===13,hold:i<42},[bridge],.01);assert(!gap.dead&&gap.grounded);
console.log('PASS:',checked,'deterministic generated segments; jump height, single-tap lane changes, lane limits, reversal, fall, shield, bounce pad and gap crossing verified.');
const low={...flat,obstacles:[{kind:'low',x:0,z:10,w:8.65,h:2.75,clearance:.81,d:1.05,id:'1low'}]};
let normal=newPlayer();normal.z=6;for(let i=0;i<85;i++)step(normal,{},[low],.01);assert(normal.dead);
let blinking=newPlayer();blinking.z=6;const events=[];
step(blinking,{down:true},[low],.01,(...e)=>events.push(e));assert(blinking.z>7.6&&blinking.slide>0);assert.equal(blinking.y,R);assert(SLIDE_HALF*2<.81);
const zAfter=blinking.z;step(blinking,{down:true},[low],.01);assert(blinking.z-zAfter<.2);
for(let i=0;i<80;i++)step(blinking,{},[low],.01,(...e)=>events.push(e));assert(!blinking.dead);assert.equal(blinking.lowCleared,1);assert(events.some(e=>e[0]==='lowpass'));assert.equal(scoreOf(blinking),Math.floor(blinking.distance)*10+100);
let gapBlink=newPlayer();gapBlink.z=9;step(gapBlink,{down:true},[bridge],.01);assert(gapBlink.z<10);
let airborne=newPlayer();airborne.y=2;airborne.grounded=false;airborne.vy=3;step(airborne,{down:true},[flat],.01);assert.equal(airborne.y,R);assert(airborne.grounded);
console.log('PASS: low hurdle requires blink; teleport distance, cooldown, low-pass score, safe ground and airborne snap verified.');

const {STAGE_SPAN,levelAt,stageOf}=await import('./physics.js');
assert.equal(STAGE_SPAN,120);assert.equal(levelAt(2),1);assert.equal(levelAt(121.999),1);assert.equal(levelAt(122),2);assert.equal(levelAt(242),3);assert.equal(levelAt(362),4);
for(let seed=1;seed<=40;seed++){
 for(let level=1;level<=12;level++){
  const first=generate((level-1)*6,seed);
  assert.equal(first.stage,stageOf(level).id);assert.equal(first.level,level);
  if(level%3!==1)assert(first.obstacles.some(o=>o.kind==='plant'));
  for(let i=(level-1)*6;i<level*6;i++){
   const seg=generate(i,seed);
   assert.equal(seg.stage,stageOf(level).id);
   for(const o of seg.obstacles.filter(o=>o.kind!=='low'))assert(seg.obstacles.filter(v=>v.z===o.z).length<3);
  }
 }
}
const pipeline=generate(6,42),plant=pipeline.obstacles[0],plantWorld={...pipeline,gems:[],power:[],pads:[]};
let bitten=newPlayer();bitten.x=bitten.laneFrom=plant.x;bitten.lane=LANES.indexOf(plant.x);bitten.z=plant.z-3;
for(let i=0;i<70;i++)step(bitten,{},[plantWorld],.01);
assert(bitten.dead);assert.match(bitten.reason,/snaproot/);
let evasion=newPlayer();evasion.x=evasion.laneFrom=LANES.find(x=>x!==plant.x);evasion.lane=LANES.indexOf(evasion.x);evasion.z=plant.z-3;
for(let i=0;i<36;i++)step(evasion,{},[plantWorld],.01);
assert(!evasion.dead);
let progressing=newPlayer();progressing.z=121.8;progressing.distance=119.8;const transitions=[];
for(let i=0;i<25;i++)step(progressing,{},[flat],.01,(...e)=>transitions.push(e));
assert.equal(progressing.level,2);assert.deepEqual(transitions.filter(e=>e[0]==='stage'),[['stage',2]]);
progressing.z=241.8;progressing.distance=239.8;
for(let i=0;i<25;i++)step(progressing,{},[flat],.01,(...e)=>transitions.push(e));
assert.equal(progressing.level,3);assert.deepEqual(transitions.filter(e=>e[0]==='stage'),[['stage',2],['stage',3]]);
console.log('PASS: 480 stage entries, recurring worlds, snaproot collisions and lane evasion, one stage event per milestone.');

const {TutorialCoach,TUTORIAL_SCALE}=await import('./tutorial.js');
let writes=[],coach=new TutorialCoach([],v=>writes.push(v));
let runner=newPlayer(),lessons=[generate(0,17),generate(1,17),generate(2,17)];
assert.equal(coach.update(runner,lessons).kind,'lane');
assert.equal(coach.scale(runner),TUTORIAL_SCALE);
for(let i=0;i<1000;i++){coach.update(runner,lessons);if(coach.scale(runner)>0)step(runner,{},lessons,.01)}
assert.equal(coach.scale(runner),0);assert(!runner.dead);assert(runner.z<7);
step(runner,{laneDelta:-1},lessons,.01,(event)=>coach.respond(event,runner,lessons));assert(coach.learned.has('lane'));assert.equal(coach.active,null);assert.equal(coach.scale(runner),1);
let restored=new TutorialCoach(writes.at(-1));assert.equal(restored.update(newPlayer(),lessons),null);
// Wait for the gate's prompt, stop at the safe action point, then blink.
for(let i=0;i<600&&!coach.active;i++){step(runner,{},lessons,.01);coach.update(runner,lessons)}
assert.equal(coach.active.kind,'blink');
for(let i=0;i<600&&coach.scale(runner)>0;i++)step(runner,{},lessons,.01);
assert(!runner.dead);assert.equal(coach.scale(runner),0);
step(runner,{down:true},lessons,.01,event=>coach.respond(event,runner,lessons));
assert(coach.learned.has('blink'));assert.equal(coach.active,null);
for(let i=0;i<600&&!coach.active;i++){step(runner,{},lessons,.01);coach.update(runner,lessons)}
assert(!runner.dead);assert.equal(coach.active.kind,'jump');
for(let i=0;i<600&&coach.scale(runner)>0;i++)step(runner,{},lessons,.01);
assert.equal(coach.scale(runner),0);assert(!runner.dead);
step(runner,{press:true,hold:true},lessons,.01,event=>coach.respond(event,runner,lessons));
assert(coach.learned.has('jump'));assert.equal(coach.active,null);
for(let i=0;i<80;i++)step(runner,{hold:i<23},lessons,.01);
assert(!runner.dead);assert(runner.z>54);
const stage=generate(6,17),o=stage.obstacles[0],plantRunner=newPlayer();plantRunner.lane=LANES.indexOf(o.x);plantRunner.x=plantRunner.laneFrom=o.x;plantRunner.z=o.z-6;plantRunner.distance=plantRunner.z-2;plantRunner.level=2;plantRunner.speed=11.5;
const guide=new TutorialCoach(['lane','blink','jump']);let active=guide.update(plantRunner,[stage]);assert.equal(active.kind,'plant');
step(plantRunner,{laneDelta:active.direction==='left'?-1:1},[stage],.01,event=>guide.respond(event,plantRunner,[stage]));
assert(guide.learned.has('plant'));assert.equal(guide.active,null);
assert.equal(guide.update(plantRunner,[stage],false),null);guide.reset();assert.equal(guide.learned.size,0);
console.log('PASS: tutorial slow motion, safe hold, lane/blink/jump completion, plant evasion, persistent mastery and replay reset.');

const {pipeMorphAt,profilePoint,TRANSITION_RADIUS}=await import('./terrain.js');
const {recordTarget,goalInfo,activateRecord,safeSegments,safeSection,CELEBRATION_SCALE,CELEBRATION_TIME,celebrating}=await import('./celebration.js');
assert.equal(pipeMorphAt(70,120),0);assert.equal(pipeMorphAt(165,120),1);assert.equal(pipeMorphAt(270,240),0);
assert(pipeMorphAt(120,110)<pipeMorphAt(120,130));
assert(pipeMorphAt(240,230)>pipeMorphAt(240,250));
for(let z=120-TRANSITION_RADIUS;z<120+TRANSITION_RADIUS;z++)assert(pipeMorphAt(z,120)<=pipeMorphAt(z+1,120));
assert.equal(profilePoint(Math.PI/2,0)[1],0);assert.equal(profilePoint(Math.PI/2,1)[1],0);
assert(profilePoint(-Math.PI/2,1)[1]<profilePoint(-Math.PI/2,0)[1]);
assert.equal(recordTarget(0),1000);assert.equal(recordTarget(650),651);
assert.equal(goalInfo(600,650).target,651);assert.equal(goalInfo(1000,650,true).target,2000);
let record=newPlayer();record.z=30;record.distance=28;record.gems=1;
const original=[generate(0,42),generate(1,42),generate(2,42),generate(3,42),generate(4,42)];
assert.equal(activateRecord(record,400),false);assert(activateRecord(record,330));assert.equal(activateRecord(record,330),false);
assert(celebrating(record));assert.equal(record.celebration.remaining,CELEBRATION_TIME);assert.equal(CELEBRATION_SCALE,.25);
const corridor=safeSegments(record,original);
assert.equal(corridor[0],original[0]);assert.equal(corridor[4],original[4]);
for(const s of corridor.slice(1,4)){assert(s.safe);assert(safeSection(record,s));assert.deepEqual(s.ground,[[s.start,s.start+LEN]]);assert.equal(s.obstacles.length,0);assert.equal(s.pads.length,0)}
record.celebration.remaining=0;assert(!celebrating(record));assert(safeSegments(record,original)[2].safe);
record.z=101;assert.equal(safeSegments(record,original),original);
let crossing=newPlayer();crossing.z=30.2;crossing.distance=28.2;const recordEvents=[];
for(let i=0;i<100;i++)step(crossing,{},original,.01,(event)=>recordEvents.push(event),280);
assert(!crossing.dead);assert.equal(recordEvents.filter(e=>e==='record').length,1);assert(celebrating(crossing));
console.log('PASS: animated slab-to-pipe profiles, score targets, record detection and obstacle-free celebration corridor.');
