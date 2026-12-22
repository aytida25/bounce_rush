import {LANES,LEN} from './physics.js?v=5';

export const LESSONS=['lane','blink','jump','plant'];
export const TUTORIAL_SCALE=.20;
const safeLane=(obstacles,lane,z)=>!obstacles.some(o=>o.kind!=='low'&&Math.abs(o.z-z)<1.8&&Math.abs(o.x-LANES[lane])<(o.w||2)/2+.55);

export class TutorialCoach{
 constructor(learned=[],onChange=()=>{}){
  this.learned=new Set(Array.isArray(learned)?learned.filter(k=>LESSONS.includes(k)):[]);
  this.onChange=onChange;this.active=null;
 }
 clear(){this.active=null}
 reset(){this.learned.clear();this.clear();this.onChange([])}
 complete(kind){
  if(!LESSONS.includes(kind)||this.learned.has(kind))return;
  this.learned.add(kind);if(this.active?.kind===kind)this.clear();this.onChange([...this.learned]);
 }
 // Only genuine physics actions count, even if the player already knows the controls.
 respond(event,p,segs){
  const active=this.active;
  // A snaproot cue is specific to the hazard: moving into a safe lane or jumping
  // acknowledges it, not an unrelated action or a swipe against the edge.
  if(active?.kind==='plant'&&(event==='jump'||event==='lane'&&safeLane(segs.flatMap(s=>s.obstacles),p.lane,active.hazardZ)))this.complete('plant');
  if(event==='lane'||event==='jump'||event==='blink')this.complete(event);
 }
 update(p,segs,enabled=true){
  if(!enabled||p.dead){this.clear();return null}
  if(this.learned.size===LESSONS.length){this.clear();return null}
  if(this.active){
   // If another movement carried the runner beyond this obstacle, discard that cue.
   if(this.learned.has(this.active.kind)||this.active.hazardZ!==undefined&&p.z>this.active.hazardZ+1.8){this.clear()}
   else return this.active;
  }
  if(!this.learned.has('lane')&&p.distance<13){
   return this.active={kind:'lane',direction:'both',stopZ:Math.min(p.z+4,14)};
  }
  const obstacles=segs.flatMap(s=>s.obstacles).filter(o=>!p.passed.has(o.id));
  if(!this.learned.has('blink')&&p.grounded&&p.blinkCooldown<=0){
   const gate=obstacles.filter(o=>o.kind==='low'&&o.z-p.z>1.7&&o.z-p.z<=p.speed*.56+1.6).sort((a,b)=>a.z-b.z)[0];
   if(gate)return this.active={kind:'blink',direction:'down',hazardZ:gate.z,stopZ:Math.max(p.z,gate.z-Math.max(2.6,p.speed*.36+1.6))};
  }
  if(!this.learned.has('jump')&&p.grounded){
   const range=Math.max(2.6,Math.min(4.0,p.speed*.31));
   const gap=segs.flatMap(s=>s.ground.filter(([a,b])=>b<s.start+LEN-.1).map(([a,b])=>b)).filter(z=>z-p.z>1.4&&z-p.z<=range).sort((a,b)=>a-b)[0];
   if(gap!==undefined)return this.active={kind:'jump',direction:'up',hazardZ:gap,stopZ:Math.max(p.z,gap-1.9)};
  }
  if(!this.learned.has('plant')&&p.grounded){
   const plant=obstacles.filter(o=>o.kind==='plant'&&Math.abs(o.x-LANES[p.lane])<.5&&o.z-p.z>2.5&&o.z-p.z<Math.max(8,p.speed*.65)).sort((a,b)=>a.z-b.z)[0];
   if(plant){
    const clear=[0,1,2].filter(l=>l!==p.lane&&safeLane(obstacles,l,plant.z)).sort((a,b)=>Math.abs(a-p.lane)-Math.abs(b-p.lane));
    if(clear.length)return this.active={kind:'plant',direction:clear[0]<p.lane?'left':'right',hazardZ:plant.z,stopZ:Math.max(p.z,plant.z-Math.max(3.5,p.speed*.37))};
   }
  }
  return null;
 }
 // Give the player time to look, then hold at a safe point until the gesture.
 // Input is processed even at this hold. No timer can kill the player while reading.
 scale(p){return !this.active?1:p.z>=this.active.stopZ?0:TUTORIAL_SCALE}
}
