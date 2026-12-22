// The topology is generated locally; the same lane profile is used in both renderers.
import {STAGE_SPAN,stageOf,clamp} from './physics.js?v=6';
export const PROFILE_STEPS=24;
export const TRANSITION_RADIUS=22;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const pipe=level=>stageOf(level).id==='pipeworks'?1:0;
export function pipeMorphAt(z,runnerZ){
 const stage=Math.max(1,Math.floor(Math.max(0,z)/STAGE_SPAN)+1);
 const boundary=Math.round(z/STAGE_SPAN)*STAGE_SPAN;
 if(boundary<=0||Math.abs(z-boundary)>=TRANSITION_RADIUS)return pipe(stage);
 const after=boundary/STAGE_SPAN+1,from=pipe(after-1),to=pipe(after);
 if(from===to)return from;
 const local=(z-boundary+TRANSITION_RADIUS)/(TRANSITION_RADIUS*2);
 // As the runner approaches, the transition travels along the existing geometry.
 // Its influence is zero at both ends, so the next section always joins cleanly.
 const sway=clamp((runnerZ-boundary)/18,-.42,.42)*(1-Math.abs(z-boundary)/TRANSITION_RADIUS);
 return from+(to-from)*smooth(local+sway);
}
export function profilePoint(angle,t){
 const c=Math.cos(angle),s=Math.sin(angle),d=Math.max(Math.abs(c),Math.abs(s));
 const slabX=c/d,slabY=(s/d-1)*.28;
 // Flat running crown and a genuinely curved pipe below. The crown stays at y=0.
 const pipeX=c,pipeY=Math.min(0,(s-.88)*1.23);
 return [slabX+(pipeX-slabX)*t,slabY+(pipeY-slabY)*t];
}
