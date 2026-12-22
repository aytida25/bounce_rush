export {CELEBRATION_TIME,CELEBRATION_SCALE,celebrating,safeSection,safeSegments,activateRecord} from './physics.js?v=6';
export const FIRST_GOAL=1000;
export const recordTarget=best=>best>0?Math.floor(best)+1:FIRST_GOAL;
export function goalInfo(score,best,celebrated=false){
 const first=recordTarget(best);
 if(!celebrated)return {target:first,base:0,label:best>0?'BEAT BEST':'FIRST GOAL'};
 const target=(Math.floor(Math.max(score,first)/1000)+1)*1000;
 return {target,base:Math.max(first,target-1000),label:'NEXT GOAL'};
}
