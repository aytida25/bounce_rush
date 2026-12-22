import {Renderer,CanvasRenderer,quat,qmul,lerp} from './engine.js?v=5';
import {LEN,WIDTH,R,LANES,rand,generate,groundAt,newPlayer,step,clamp,scoreOf,SLIDE_HALF,LANE_CHANGE_TIME,STAGE_SPAN,levelAt,stageOf} from './physics.js?v=5';
import {TutorialCoach} from './tutorial.js?v=5';
const $=id=>document.getElementById(id), game=$('game');let canvas=$('world');
let renderer;
try{renderer=new Renderer(canvas)}catch(e){console.info('Using software 3D rendering:',e.message);try{let replacement=canvas.cloneNode();canvas.replaceWith(replacement);canvas=replacement;renderer=new CanvasRenderer(canvas)}catch(err){console.error(err);$('unsupported').hidden=false;$('intro').hidden=true;throw err}}
let p=newPlayer(),mode='menu',seed=4242,time=0,last=0,acc=0,origin=0,segments=new Map(),particles=[],q=[0,0,0,1],camX=0,camY=6.4,shake=0,toastTimer=0,runBest=0,runBestScore=0;
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const write=(key,val)=>{try{if(val===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(val))}catch{}};
const RUN_KEY='bounce-rush-run-v2',SCORE_KEY='bounce-rush-best-score-v2',HISTORY_KEY='bounce-rush-history-v2';
let best=Number(read('bounce-rush-best',0))||0,bestScore=Number(read(SCORE_KEY,0))||0,history=read(HISTORY_KEY,[]),saved=read(RUN_KEY,null);
if(!Array.isArray(history))history=[];
if(saved?.version!==2||!saved?.player||saved.player.dead||!Array.isArray(saved.player.seen)||!Array.isArray(saved.player.passed))saved=null;
const fmt=n=>Math.floor(n).toLocaleString('en-US');
const keys=new Set(),touch={jump:false,dragId:null,swipeHold:0,swipeType:null},input={laneDelta:0,press:false,hold:false,down:false};
let tutorial=read('bounce-rush-tutorial',true)!==false,feedback=read('bounce-rush-feedback',true)!==false,settingsFrom='intro';
const coach=new TutorialCoach(read('bounce-rush-lessons-v1',[]), learned=>write('bounce-rush-lessons-v1',learned));
let cueSignature='',simScale=1,renderAt=0;
function syncViewport(){game.style.setProperty('--app-height',Math.floor(window.visualViewport?.height||window.innerHeight)+'px')}
window.addEventListener('resize',syncViewport);window.visualViewport?.addEventListener('resize',syncViewport);syncViewport();
function refreshCue(segs=currentSegments()){
 const active=coach.update(p,segs,tutorial&&mode==='playing'),el=$('tutorialCue');
 const signature=active?active.kind+':'+active.direction:'';
 simScale=active?coach.scale(p):1;
 const pace=simScale===0?'Ⅱ':'0.2×';
 if(signature!==cueSignature){
  cueSignature=signature;el.hidden=!active;
  game.dataset.cue=active?.direction||'';
  if(active){
   const cues={both:['↔','← →','Swipe horizontally or press an arrow to change lane.'],left:['←','←','Move left to dodge the plant.'],right:['→','→','Move right to dodge the plant.'],up:['↑','↑','Swipe up or press up to jump.'],down:['↓','↓','Swipe down or press down to blink.']};
   const [arrow,key,label]=cues[active.direction];
   $('cueArrow').textContent=arrow;$('cueKey').textContent=key;$('cueAccessible').textContent=label;el.dataset.direction=active.direction;
  }else $('cueAccessible').textContent='';
 }
 if(active)$('cuePace').textContent=pace;
}
function clearCue(){coach.clear();cueSignature='';simScale=1;$('tutorialCue').hidden=true;game.dataset.cue='';$('cueAccessible').textContent=''}
let muted=read('bounce-rush-muted',false)===true,audio,audioUnlocked=false,saveTimer=0,confirmFrom='menu';
const music=$('music');music.volume=.50;
function soundButton(){const enabled=!muted&&audioUnlocked,el=$('sound');el.textContent=enabled?'♫':'♪';el.classList.toggle('muted',!enabled);el.setAttribute('aria-pressed',String(enabled));el.setAttribute('aria-label',enabled?'Mute music and game sounds':'Enable music and game sounds');el.title=enabled?'Mute music and sounds':'Enable music and sounds'}
function syncMusic(){soundButton();if(muted||!audioUnlocked||mode==='paused'||mode==='over'||document.hidden){music.pause();return}if(music.paused){music.play().catch(()=>{if(!music.paused||muted||['paused','over'].includes(mode))return;audioUnlocked=false;soundButton()})}}
function unlockAudio(){if(muted)return;audioUnlocked=true;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}syncMusic()}
function clearInput(){keys.clear();touch.jump=false;touch.dragId=null;touch.swipeHold=0;touch.swipeType=null;input.press=input.down=input.hold=false;input.laneDelta=0;document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'))}
function changeLane(direction){input.laneDelta=clamp(input.laneDelta+direction,-2,2)}
function saveRun(){if(!['playing','paused'].includes(mode)||p.dead)return;saved={version:2,seed,q,runBest,runBestScore,player:{...p,seen:[...p.seen],passed:[...p.passed]}};write(RUN_KEY,saved)}
function clearSaved(){saved=null;write(RUN_KEY,null)}
function updateMenu(){$('menuBestScore').textContent=fmt(bestScore);$('menuBestDistance').textContent=fmt(best);$('resumeMenu').disabled=!saved;$('resumeDetail').textContent=saved?fmt(saved.player.distance)+' m · '+fmt(scoreOf(saved.player))+' pts':'No saved run';$('playLabel').textContent=saved?'New run':'Play'}
function updateBest(){let d=Math.floor(p.distance),score=scoreOf(p);if(d>best){best=d;write('bounce-rush-best',best)}if(score>bestScore){bestScore=score;write(SCORE_KEY,bestScore)}$('best').textContent=fmt(best)}
function refreshHistory(){$('historyBest').textContent=fmt(bestScore);$('historyDistance').textContent=fmt(best)+' m';const list=$('historyList');list.replaceChildren();if(!history.length){const e=document.createElement('p');e.className='empty-history';e.textContent='Your finished runs will appear here.';list.append(e)}for(const run of history.slice(0,20)){const row=document.createElement('div');row.className='history-row';for(const [i,n] of [run.score,run.distance,run.gems].entries()){const item=document.createElement(i===0?'strong':'span');item.textContent=fmt(n);row.append(item)}list.append(row)}}
function sound(type){if(muted||!audioUnlocked)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});const now=audio.currentTime,settings={stage:[380,920,.35,'triangle'],lane:[255,400,.075,'sine'],gem:[740,1040,.13,'sine'],jump:[290,480,.14,'triangle'],land:[100,52,.1,'sine'],bounce:[160,570,.27,'triangle'],shield:[460,940,.35,'sine'],break:[180,80,.22,'sawtooth'],blink:[590,250,.18,'triangle'],lowpass:[510,1010,.21,'sine'],dead:[210,54,.45,'triangle']};let [f1,f2,d,shape]=settings[type]||settings.jump;let o=audio.createOscillator(),g=audio.createGain();o.type=shape;o.frequency.setValueAtTime(f1,now);o.frequency.exponentialRampToValueAtTime(f2,now+d);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(type==='land'?.035:type==='lane'?.045:.11,now+.012);g.gain.exponentialRampToValueAtTime(.0001,now+d);o.connect(g);g.connect(audio.destination);o.start(now);o.stop(now+d+.01)}catch{}}
$('sound').onclick=()=>{if(muted||!audioUnlocked){muted=false;write('bounce-rush-muted',false);unlockAudio();sound('gem')}else{muted=true;write('bounce-rush-muted',true);syncMusic()}};
soundButton();
function showToast(text){if(!feedback||coach.active)return;$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),1050)}
function popParticles(kind,count=12){let colors=kind==='gem'?['#ffdc75','#fff2b4','#ffc043']:kind==='bounce'?['#83f6de','#f6ffd6','#54dbc8']:kind==='blink'?['#d6f9ff','#61cfff','#fff6ba']:['#e8ce96','#ffdd8b','#a8df6d'];for(let i=0;i<count;i++){let a=Math.random()*Math.PI*2,v=.7+Math.random()*3.2;particles.push({x:p.x,y:p.y,z:p.z,vx:Math.cos(a)*v,vy:1+Math.random()*3,vz:Math.sin(a)*v,life:.35+Math.random()*.45,max:.8,size:.05+Math.random()*.09,color:colors[i%colors.length]})}}
function emit(type,value){
 if(['lane','jump','blink'].includes(type)){coach.respond(type,p,currentSegments());refreshCue()}
 sound(type);
 if(type==='stage'){showToast('LEVEL '+value+' · '+stageOf(value).name.toUpperCase());popParticles('bounce',28)}
 if(type==='gem'){popParticles('gem',7);if(value>0&&value%5===0)showToast(value+' GEM STREAK!')}
 if(type==='jump'){popParticles('dust',9)}
 if(type==='land'){if(value>5){popParticles('dust',10);shake=Math.min(.09,value*.007)}}
 if(type==='bounce'){showToast('SUPER BOUNCE!');popParticles('bounce',24);shake=.18}
 if(type==='shield'){showToast('SHIELD ACQUIRED');popParticles('bounce',20)}
 if(type==='break'){showToast('SHIELD SAVED YOU');popParticles('dust',24);shake=.17}
 if(type==='blink'){popParticles('blink',25);showToast('BLINK!');shake=.11}
 if(type==='lowpass'){showToast('LOW PASS +100');popParticles('blink',14)}
 if(type==='dead'){popParticles('dust',30);shake=.25;endRun(value)}
}
function currentSegments(){let n=Math.floor(p.z/LEN),list=[];for(let i=n-2;i<=n+7;i++){if(!segments.has(i))segments.set(i,generate(i,seed));list.push(segments.get(i))}for(let id of segments.keys())if(id<n-3)segments.delete(id);return list}
function showMode(next){mode=next;game.classList.toggle('menu',next==='menu');game.classList.toggle('stopped',next!=='playing');for(const id of ['intro','over','paused','scoreScreen','confirm','helpScreen','optionsScreen','feedbackScreen'])$(id).hidden=true;$('pause').disabled=next!=='playing'&&next!=='paused';$('pause').textContent=next==='paused'?'▶':'Ⅱ';if(next==='menu'){$('intro').hidden=false;updateMenu()}if(next==='paused'){$('paused').hidden=false;$('pauseScore').textContent=fmt(scoreOf(p));$('pauseDistance').textContent=fmt(p.distance)+' m';$('pauseStage').textContent='Level '+p.level+' · '+stageOf(p.level).name}$('toast').classList.remove('show');clearCue();clearInput();acc=0;saveTimer=0;if(next==='playing')refreshCue();hud();syncMusic()}
function reset(menu=false){p=newPlayer();seed=menu?4242:Math.floor(Math.random()*1e8);segments.clear();particles=[];q=[0,0,0,1];camX=0;camY=6.25;shake=0;runBest=best;runBestScore=bestScore;showMode(menu?'menu':'playing');if(!menu){saveRun();refreshCue()}}
function startNew(){clearSaved();reset();unlockAudio();sound('jump')}
function askNew(){if(!saved&&mode!=='paused'){startNew();return}confirmFrom=mode;$('intro').hidden=true;$('paused').hidden=true;$('confirm').hidden=false}
function resumeSaved(){if(!saved)return;const data=saved;p=Object.assign(newPlayer(),data.player,{seen:new Set(data.player.seen),passed:new Set(data.player.passed)});if(!Number.isInteger(data.player.lane)){p.lane=clamp(Math.round(p.x/2.8)+1,0,2);p.x=p.laneFrom=LANES[p.lane];p.laneTime=LANE_CHANGE_TIME;p.vx=0}p.level=levelAt(p.z);seed=data.seed;runBest=data.runBest??best;runBestScore=data.runBestScore??bestScore;q=data.q||[0,0,0,1];segments.clear();if(!Number.isInteger(data.player.level)){for(const seg of currentSegments())for(const o of seg.obstacles){if(o.kind!=='low'&&Math.abs(p.x-o.x)<o.w/2+R*.73&&Math.abs(p.z-o.z)<o.d/2+R)p.passed.add(o.id)}}particles=[];camX=p.x*.22;camY=6.25;shake=0;showMode('playing');unlockAudio();showToast('LET’S ROLL!')}
function endRun(reason){const score=scoreOf(p),distance=Math.floor(p.distance),record=score>runBestScore;updateBest();history.unshift({score,distance,gems:p.gems,at:Date.now()});history=history.slice(0,20);write(HISTORY_KEY,history);clearSaved();showMode('over');$('finalScore').textContent=fmt(score);$('finalDistance').textContent=fmt(distance);$('finalGems').textContent=fmt(p.gems);$('overReason').textContent=reason;$('finalStage').textContent='Level '+p.level+' · '+stageOf(p.level).name;$('recordMsg').textContent=record?'New personal best!':'Best score: '+fmt(bestScore)+' · Keep rolling!';setTimeout(()=>{if(mode==='over')$('over').hidden=false},420)}
function hud(){
 const score=scoreOf(p),level=levelAt(p.z),stage=stageOf(level),progress=p.distance%STAGE_SPAN;
 $('score').textContent=fmt(score);$('distance').textContent=fmt(p.distance);$('gems').textContent=p.gems;$('shield').hidden=!p.shield;$('combo').hidden=mode!=='playing'||p.combo<3||!feedback;$('comboText').textContent='×'+p.combo;
 $('speed').textContent=Math.round(p.speed*simScale*3.6)+' km/h';$('speedFill').style.width=clamp(p.speed*simScale/23*100,0,100)+'%';$('best').textContent=fmt(best);$('blink').classList.toggle('cooldown',p.blinkCooldown>0);
 $('levelNumber').textContent='LEVEL '+level;$('stageName').textContent=stage.name;$('stageProgress').style.width=clamp(progress/STAGE_SPAN*100,0,100)+'%';$('stageNext').textContent=Math.ceil(STAGE_SPAN-progress)+' m to next';game.dataset.stage=stage.id;
 if(mode==='playing')updateBest();
}
function pause(){if(!$('helpScreen').hidden||!$('optionsScreen').hidden||!$('feedbackScreen').hidden)return;if(mode==='playing'){saveRun();showMode('paused')}else if(mode==='paused'&&$('confirm').hidden){showMode('playing');unlockAudio()}}
$('play').onclick=askNew;$('resumeMenu').onclick=resumeSaved;$('again').onclick=startNew;$('pause').onclick=pause;$('resume').onclick=pause;$('restartPause').onclick=askNew;$('homePause').onclick=()=>{saveRun();reset(true)};$('homeOver').onclick=()=>reset(true);
$('scores').onclick=()=>{refreshHistory();$('intro').hidden=true;$('scoreScreen').hidden=false};$('backScores').onclick=()=>{updateMenu();$('scoreScreen').hidden=true;$('intro').hidden=false};
$('confirmNew').onclick=startNew;$('cancelNew').onclick=()=>{$('confirm').hidden=true;$(confirmFrom==='paused'?'paused':'intro').hidden=false};
function openPanel(id,from){settingsFrom=from;$(from).hidden=true;$(id).hidden=false;$('tutorialToggle').checked=tutorial;$('feedbackToggle').checked=feedback}
function closePanel(id){$(id).hidden=true;$(settingsFrom).hidden=false}
$('howTo').onclick=()=>openPanel('helpScreen','intro');$('options').onclick=()=>openPanel('optionsScreen','intro');$('pauseHelp').onclick=()=>openPanel('helpScreen','paused');$('pauseOptions').onclick=()=>openPanel('optionsScreen','paused');
$('openFeedback').onclick=()=>openPanel('feedbackScreen','intro');$('pauseFeedback').onclick=()=>openPanel('feedbackScreen','paused');$('feedbackBack').onclick=()=>closePanel('feedbackScreen');
$('helpBack').onclick=()=>closePanel('helpScreen');$('optionsBack').onclick=()=>closePanel('optionsScreen');
$('tutorialToggle').onchange=e=>{tutorial=e.target.checked;write('bounce-rush-tutorial',tutorial);if(!tutorial)clearCue();$('tutorialSettingsStatus').textContent=tutorial?'Learned gestures are remembered on this device.':'Visual tutorials are turned off.'};
$('resetTutorial').onclick=()=>{coach.reset();clearCue();tutorial=true;$('tutorialToggle').checked=true;write('bounce-rush-tutorial',true);$('tutorialSettingsStatus').textContent='Tutorials will replay when you return to your run.'};
$('feedbackToggle').onchange=e=>{feedback=e.target.checked;write('bounce-rush-feedback',feedback);if(!feedback){$('toast').classList.remove('show');$('combo').hidden=true}};
const gameKeys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyA','KeyD','KeyW','KeyS','KeyP','Escape'];
document.addEventListener('keydown',e=>{if(gameKeys.includes(e.code)&&mode==='playing')e.preventDefault();if(e.code==='Escape'&&!$('feedbackScreen').hidden){closePanel('feedbackScreen');return}if(!$('feedbackScreen').hidden)return;if(e.repeat)return;if(e.code==='Escape'&&!$('helpScreen').hidden){closePanel('helpScreen');return}if(e.code==='Escape'&&!$('optionsScreen').hidden){closePanel('optionsScreen');return}if(e.code==='Escape'&&!$('confirm').hidden){$('cancelNew').click();return}if(e.code==='Escape'&&!$('scoreScreen').hidden){$('backScores').click();return}if(e.code==='Escape'||e.code==='KeyP'){pause();return}if(mode!=='playing')return;if(!audioUnlocked&&!muted)unlockAudio();if(['ArrowLeft','KeyA'].includes(e.code))changeLane(-1);if(['ArrowRight','KeyD'].includes(e.code))changeLane(1);if(['Space','ArrowUp','KeyW'].includes(e.code))input.press=true;if(['ArrowDown','KeyS'].includes(e.code))input.down=true;keys.add(e.code)});
document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{if(mode==='playing')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')pause();else syncMusic()});window.addEventListener('pagehide',saveRun);
function bindControl(id,action){const el=$(id);let ids=new Set();el.addEventListener('pointerdown',e=>{if(mode!=='playing')return;e.preventDefault();el.setPointerCapture(e.pointerId);ids.add(e.pointerId);if(!audioUnlocked&&!muted)unlockAudio();el.classList.add('held');if(action==='jump'){touch.jump=true;input.press=true}else if(action==='blink')input.down=true;else changeLane(action)});function up(e){ids.delete(e.pointerId);if(!ids.size){if(action==='jump')touch.jump=false;el.classList.remove('held')}}for(let type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,up);el.addEventListener('click',e=>{if(e.detail!==0||mode!=='playing')return;if(action==='jump')input.press=true;else if(action==='blink')input.down=true;else changeLane(action)})}
bindControl('left',-1);bindControl('right',1);bindControl('jump','jump');bindControl('blink','blink');
let dragX=0,dragY=0;
canvas.addEventListener('pointerdown',e=>{if(mode!=='playing'||touch.dragId!==null)return;if(!audioUnlocked&&!muted)unlockAudio();touch.dragId=e.pointerId;dragX=e.clientX;dragY=e.clientY;touch.swipeType=null;canvas.setPointerCapture(e.pointerId)});
function recognizeSwipe(e){if(e.pointerId!==touch.dragId||touch.swipeType||mode!=='playing')return;const dx=e.clientX-dragX,dy=e.clientY-dragY;if(Math.max(Math.abs(dx),Math.abs(dy))<Math.max(12,Math.min(20,canvas.clientWidth*.038)))return;
 if(Math.abs(dy)>Math.abs(dx)*1.10){touch.swipeType='vertical';if(dy<0){input.press=true;touch.swipeHold=.22}else input.down=true}else{touch.swipeType='horizontal';changeLane(dx>0?1:-1)}}
canvas.addEventListener('pointermove',recognizeSwipe);
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(e.pointerId===touch.dragId){if(type==='pointerup')recognizeSwipe(e);touch.dragId=null;touch.swipeType=null}});
function collectInput(){input.hold=keys.has('Space')||keys.has('ArrowUp')||keys.has('KeyW')||touch.jump||touch.swipeHold>0}
function add(type,x,y,z,sx,sy,sz,col,mat=0,rot=0){renderer.add(type,x,y,-(z-origin),sx,sy,sz,col,mat,rot)}
const stone=['#d9bd8c','#cead79','#e8cea3','#c8a776','#e5c99a'],cliff=['#95603c','#785031','#a96f42','#805437'],leaf=['#279a47','#49b949','#6cbd42','#1c873e','#9bcf48'];
function box(x,y,z,sx,sy,sz,c,mat=0,rot=0){add('cube',x,y,z,sx,sy,sz,c,mat,rot)}
function tree(x,y,z,size,r){const h=size*(2.7+r*.6),turn=r*6.3;add('column',x,y+h*.42,z,.18*size,h*.83,.18*size,'#754326',0,turn);add('column',x,y+h*.65,z,.12*size,h*.42,.12*size,'#9c6638',0,quat([0,0,1],.26));
 for(let i=0;i<6;i++){let a=turn+i*Math.PI/3;add('orb',x+Math.sin(a)*size*.6,y+h+Math.cos(i)*.24*size,z+Math.cos(a)*size*.55,size*.80,size*.70,size*.75,leaf[(i+Math.floor(r*4))%leaf.length],3,a)}
 add('orb',x,y+h+.3*size,z,size*.7,size*.45,size*.67,'#79d24b',3);
}
function bushes(x,y,z,r,scale=1){for(let i=0;i<4;i++){let a=r*6.28+i*1.58;add('leaf',x+Math.cos(a)*.35*scale,y+.25*scale,z+Math.sin(a)*.35*scale,.32*scale,.5*scale,.25*scale,leaf[(i+Math.floor(r*5))%5],3,quat([0,0,1],(i-1.5)*.45));if(i%2===0)add('orb',x+Math.cos(a)*.31*scale,y+.36*scale,z+Math.sin(a)*.31*scale,.09,.09,.09,r>.6?'#ffe082':'#ffbf66',2)}}
function pillar(x,z,h,r){box(x,.2,z,1.1,.4,1.12,'#a7906d',5);box(x,.52,z,.91,.25,.9,'#f3d9ad',5);add('column',x,h*.52+.45,z,.34,h,.34,'#c4ac80',5,r*6.28);for(let i=0;i<4;i++){let a=r*6.28+i*1.57;box(x+Math.sin(a)*.31,h*.5+.36,z+Math.cos(a)*.31,.09,h*.78,.09,'#95805e',5,a)}
 box(x,h+.44,z,.88,.28,.89,'#b8a07a',5);box(x,h+.66,z,1.14,.2,1.16,'#f0d9b0',5);if(r>.4)box(x,h+.79,z,.85,.10,.85,'#53ad45');
}
function island(x,z,y,size,r,far=false){
 add('rock',x,y-2.2*size,z,size*1.5,4.5*size,size*1.3,cliff[Math.floor(r*cliff.length)],5,r*6.28);
 add('rock',x+.42*size,y-4.8*size,z,size*.75,2.6*size,size*.69,'#8a5534',5,r*2.4);
 add('column',x,y-.2*size,z,size*1.56,.5*size,size*1.32,'#53ac43',0,r*6.28);
 if(!far){tree(x-.52*size,y,z-.28*size,size*.55,r);tree(x+.61*size,y,z+.51*size,size*.46,1-r);if(r>.37){box(x,y+.32*size,z,.7*size,.6*size,1.0*size,'#b77948',5);box(x,y+.9*size,z,.43*size,.65*size,.63*size,'#d9b287',5);box(x,y+1.3*size,z,.8*size,.18*size,.94*size,'#80522f',5)}}
 else{add('orb',x,y+1.2*size,z,size*.8,1.45*size,size*.7,'#4aaf49',3,r*2);add('orb',x-.7*size,y+.8*size,z,size*.59,1.1*size,size*.5,'#76ba42',3,r*4)}
 if(r>.45){for(let i=0;i<4;i++){let a=i*.9+r*2,xx=x+Math.sin(a)*size*1.15,zz=z+Math.cos(a)*size;for(let j=0;j<4;j++)add('leaf',xx+.13*Math.sin(j),y-size*(.33+j*.46),zz,.12*size,.4*size,.15*size,'#338345',3,r)}}
}
function pipePlatform(seg,a,b){
 const len=b-a,z=(a+b)/2;if(len<.1)return;
 const rotation=quat([1,0,0],Math.PI/2);
 for(let lane=0;lane<3;lane++){const x=LANES[lane],base=lane===1?'#a65e34':'#356e70',deck=lane===1?'#bc8757':'#6ca5a0';
  add('column',x,-1.17,z,1.27,len,1.16,base,5,rotation);
  box(x,-.11,z,2.72,.22,len,deck,5);
  for(let side of [-1,1])box(x+side*1.28,-.045,z,.095,.10,len,'#debd65',5);
  const n=Math.ceil(len/5);for(let j=0;j<n;j++){let zz=a+(j+.5)*len/n;
   add('column',x,-1.18,zz,1.34,.33,1.22,'#39565a',5,rotation);
   box(x,-.16,zz,2.7,.11,.22,'#466a67',5);
   for(let side of [-1,1])box(x+side*1.13,.012,zz,.12,.025,.12,'#e9c775',5);
  }
 }
 box(0,-2.4,z,8.5,.24,len,'#395056',5);
 if(len<LEN-.5)for(let edge of [a,b])box(0,.025,edge+(edge===a?.12:-.12),WIDTH,.065,.23,'#ffc65d',2);
}
function platform(seg,a,b){
 if(seg.stage==='pipeworks'){pipePlatform(seg,a,b);return}
 let len=b-a,z=(a+b)/2,r=n=>rand(seed+seg.index*897+n*732+Math.floor(a*11));if(len<.1)return;
 box(0,-.42,z,WIDTH+.23,.67,len,'#b47a4d',5);box(0,-.78,z,WIDTH+.05,.22,len,'#875d3a',5);box(0,-.95,z,WIDTH-.3,.23,len,'#734b30',5);
 // Slab tile grid, aged moss trim and seams.
 let rows=Math.max(1,Math.ceil(len/2.55)),step=len/rows;
 for(let j=0;j<rows;j++){let zz=a+step*(j+.5);for(let k=0;k<3;k++){let tx=(k-1)*2.8,cc=seg.stage==='wildroot'?['#938864','#a4966d','#b7a376','#a79868'][Math.floor(r(j*3+k+1)*4)]:stone[Math.floor(r(j*3+k+1)*stone.length)];box(tx,-.105,zz,2.74,.21,step-.045,cc,5);if(r(j*8+k+15)>.76)box(tx+(r(j+k+30)-.5)*1.3,.008,zz+.33,.51,.016,.045,'#9c8c56',5,r(j+k+9)*.8)}}
 for(let side of [-1,1]){box(side*4.26,-.16,z,.20,.36,len,'#53b742',5);box(side*4.42,-.44,z,.17,.38,len,'#368c36',5);
   for(let i=0;i<Math.ceil(len/5.1);i++){let zz=a+Math.min(len-.4,i*5.1+1),v=r(i*24+side+60);if(v>.24){box(side*4.07,.09,zz,.35,.19,.75,'#81bd50',0);bushes(side*4.18,.1,zz,v,.72)}}
 }
 let pieces=Math.ceil(len/6.5);for(let j=0;j<pieces;j++){let zz=a+(j+.5)*len/pieces,rv=r(j+95);add('rock',(rv-.5)*.5,-2.44,zz,3.55,3.03,len/pieces*.59,cliff[Math.floor(rv*4)],5,rv*.32);add('rock',(rv-.5)*2,-4.3,zz,1.9,1.8+rv,Math.min(2.6,len/pieces*.42),'#845436',5,rv*2.8)}
 if(len<LEN-.5){for(let edge of [a,b]){box(0,.025,edge+(edge===a?.12:-.12),WIDTH,.065,.23,'#ffc65d',2)}}
}
function decor(seg){
 let i=seg.index,z=seg.start,r=n=>rand(seed+i*21211+n*3457);
 if(seg.stage==='pipeworks'){
  for(let side of [-1,1]){let rr=r(side+19),xx=side*(6.2+rr*2),zz=z+6+rr*8;
   box(xx,-2.8,zz,3.1,.55,3.3,'#4e6262',5);
   add('column',xx,-.25,zz,.83,5,.83,'#476f71',5);
   add('column',xx,2.23,zz,.97,.3,.97,'#dbad5e',5);
   add('column',xx,2.53,zz,.56,.48,.56,'#92613c',5);
   add('column',xx+side*.75,1.05,zz,.46,1.6,.46,'#af7244',5,quat([0,0,1],Math.PI/2));
   box(xx+side*1.42,1.05,zz,.16,1.12,1.12,'#dfac57',5);
   island(side*(15+rr*9),z+12,-5,1.7+rr,rr,true);
  }
  if(i%6===0){for(let side of [-1,1]){box(side*4.64,2.15,z+1.2,.38,4.4,.58,'#367176',5)}box(0,4.45,z+1.2,9.65,.36,.61,'#c99750',5)}
  return;
 }

 if(i>=-1){for(let side of [-1,1]){
   let rr=r(side+4),zz=z+4.2+rr*2.3;
   if(seg.ground.some(([a,b])=>zz>a+1&&zz<b-1)){
     box(side*4.02,-.25,zz,1.4,.55,2.7,'#b9814d',5);
     if((i+(side+1))%3===0){pillar(side*4.45,zz,2.25+rr*1.1,rr);bushes(side*4.3,.1,zz+1.2,rr,1)}
     else tree(side*4.65,-.05,zz,(.68+rr*.23)*(seg.stage==='wildroot'?1.38:1),rr)
   }
 }
 if(i%3===0&&i!==0){let zz=z+2.25;if(seg.ground.some(([a,b])=>zz>a+1&&zz<b-1)){pillar(-4.55,zz,4.2,r(49));pillar(4.55,zz,4.2,r(51));box(0,4.96,zz,10.1,.5,.81,'#b48958',5);box(0,5.35,zz,8.8,.21,1.05,'#9b754c',5);box(0,5.25,zz,.91,1.13,1.07,'#e8cc96',5);add('gem',0,5.26,zz+.62,.25,.37,.1,'#52c8ff',4,0)}}
 if(i===0){pillar(-4.4,z+11,2.4,.32);pillar(4.4,z+11,3.2,.75);for(let side of [-1,1])box(side*4.42,2.82,z+11,.7,.11,.8,'#60ad44',5)}
 }
 // Large floating islands, distant silhouettes and soft cloud clusters.
 for(let side of [-1,1]){
 let rr=r(side+80),xx=side*(12.4+rr*9),zz=z+6+r(side+96)*9,yy=-3.0-r(side+99)*5.5;island(xx,zz,yy,1.3+rr*1.4,rr,i%2===0);
 if(i%2===0){let rr2=r(side+118);island(side*(31+rr2*13),z+16,-9+rr2*8,2.4+rr2,rr2,true)}
 for(let j=0;j<3;j++){let cloudX=side*(8+j*3.8+r(j+side+170)*6),cloudY=-7-r(j+190)*3,cloudZ=z+3+j*4;for(let k=0;k<3;k++)add('orb',cloudX+k*1.7,cloudY+Math.sin(k)*.8,cloudZ+Math.sin(k)*2,2.9,1.14,2.5,'#f7faff',0)}
 }
}
function snaproot(o){
 const x=o.x,z=o.z;const bite=(1+Math.sin(time*4.4+z*.9))*.5;
 // A bronze planter, forked stem and toothy amber flower, with its own silhouette.
 add('column',x,.16,z,.69,.32,.60,'#8d633b',5);
 add('column',x,.34,z,.76,.14,.67,'#bd9954',5);
 add('column',x,.60,z,.15,.66,.14,'#347944',0);
 for(let side of [-1,1])add('leaf',x+side*.38,.62,z,.40,.24,.18,'#379a4c',3,quat([0,0,1],side*.78));
 add('orb',x,1.34+bite*.04,z,.80,.28,.59,'#e1ad37',3);
 add('orb',x,1.02-bite*.10,z,.68,.21,.52,'#ba7434',3);
 add('orb',x,1.17-bite*.02,z-.43,.59,.12+bite*.10,.22,'#2d3c31',0);
 for(let tooth=-2;tooth<=2;tooth++){
  add('cone',x+tooth*.19,1.25+bite*.06,z-.61,.065,.15,.065,'#fff3d4',2,quat([0,0,1],Math.PI));
  add('cone',x+tooth*.19,1.075-bite*.06,z-.61,.057,.115,.057,'#fff3d4',2);
 }
 for(let side of [-1,1]){add('orb',x+side*.29,1.49,z-.36,.11,.11,.1,'#244239',0);add('orb',x+side*.31,1.52,z-.42,.028,.028,.024,'#fff3d1',2)}
}
function obstacle(o){if(o.kind==='plant'){snaproot(o);return}
 if(o.kind==='pipe'){const {x,z,w,h,d}=o;add('column',x,h*.47,z,w*.4,h*.94,d*.43,'#88513a',5);add('column',x,h*.87,z,w*.48,h*.25,d*.50,'#ce9958',5);add('column',x,h-.035,z,w*.36,.08,d*.37,'#385858',5);box(x,h*.47,z-d*.43,w*.48,h*.17,.08,'#d5a55e',5);return}
 if(o.kind==='low'){const z=o.z,y=(o.clearance+o.h)/2,h=o.h-o.clearance;for(let side of [-1,1]){box(side*4.49,o.h/2,z,.42,o.h,.98,'#344c55',5);box(side*4.49,.15,z,.68,.3,1.22,'#b3c3c2',5);box(side*4.49,o.h,z,.75,.24,1.23,'#fff2ce',2)}box(0,y,z,o.w,h,o.d,'#d75829',5);box(0,o.h-.18,z,o.w+.02,.24,o.d+.10,'#ffdb91',5);box(0,o.clearance+.13,z,o.w+.03,.26,o.d+.12,'#ffde91',5);for(let i=-3;i<=3;i++){box(i*1.18,y,z-o.d/2-.025,.27,h*.66,.045,'#ffd77a',2,quat([0,0,1],-.55))}box(0,y,z-o.d/2-.085,1.02,.88,.10,'#415160',5);for(let side of [-1,1])box(side*.16,y-.035,z-o.d/2-.15,.14,.55,.07,'#fff9e5',2,quat([0,0,1],side*-.78));return}const w=o.w,d=o.d,h=o.h,x=o.x,z=o.z;box(x,h/2,z,w,h,d,'#bb6336',5);box(x,h*.52,z,w-.2,h*.58,d+.035,'#dd8850',5);box(x,.12,z,w+.12,.22,d+.16,'#78492e',5);box(x,h-.10,z,w+.08,.20,d+.1,'#ffe7b0',5);
 for(let side of [-1,1]){box(x+side*(w/2-.18),h*.51,z,.28,h,d+.14,'#b46c3c',5);box(x+side*(w/2-.18),h+.07,z,.36,.13,d+.25,'#efc594',5)}
 box(x,h*.43,z-d/2-.02,w*.4,.12,.04,'#9c472b',0);add('gem',x,h*.57,z-d/2-.07,.14,.20,.08,'#f3a83f',4,0);
}
function pad(g){box(g.x,.04,g.z,2.14,.08,1.6,'#235a8a',5);box(g.x,.10,g.z,1.83,.10,1.3,'#5dddfa',4);for(let j=-1;j<=1;j++)box(g.x+j*.52,.165,g.z,.18,.04,1.04,'#f9fff1',4,-.33);for(let side of [-1,1])box(g.x+side*.99,.16,g.z,.10,.16,1.45,'#eecb6b',2)}
function item(g,shield=false){if(p.seen.has(g.id))return;let yy=g.y+Math.sin(time*3.5+g.z*.3)*.12;add('gem',g.x,yy,g.z,shield?.38:.25,shield?.45:.34,shield?.38:.25,shield?'#4bdbd3':'#ffbe4c',2,time*1.9+g.z*.1);if(shield)add('gem',g.x,yy,g.z,.16,.56,.16,'#eafbc4',4,-time*2)}
function drawPlayer(segs){
 const menu=mode==='menu',sliding=!menu&&p.slide>0,height=menu?R+Math.sin(time*2.1)*.07:sliding?p.y-R+SLIDE_HALF:p.y,roll=menu?quat([.55,1,.2],time*.5):sliding?quat([0,1,0],time*8):q;
 let impact=menu?.03:p.impact,stretch=menu?0:Math.min(.13,Math.max(0,p.vy*.016)),squash=impact*.20;
 if(groundAt(segs,p.x,p.z)&&height>-.2){let scale=clamp(1-height*.1,.35,.95);add('disc',p.x,.023,p.z,.78*scale,1,.68*scale,'#705d40',6)}
 add('ball',p.x,height-(p.grounded&&!sliding?squash*.18:0),p.z,sliding?R*1.13:R*(1+squash*.5-stretch*.5),sliding?SLIDE_HALF:R*(1-squash+stretch),sliding?R*1.13:R*(1+squash*.5-stretch*.5),'#f83e55',1,roll);if(p.blinkFlash>0){for(let i=1;i<=5;i++)add('orb',p.x,height,p.z-i*.36,.37*(1-i*.14),.19*(1-i*.13),.29,'#b4eefd',4)}
 if(p.shield){for(let i=0;i<12;i++){let a=time*1.1+i*Math.PI/6;add('gem',p.x+Math.cos(a)*.94,height+.13*Math.sin(a*2),p.z+Math.sin(a)*.94,.055,.12,.055,'#92f6db',4,a)}}
}
function drawScene(segs,dt){
 renderer.begin();origin=Math.floor(p.z/LEN)*LEN;
 for(let seg of segs){
  const near=Math.floor(p.z/LEN),far=renderer.software?4:canvas.clientWidth<800?5:7;if(seg.index<near-1||seg.index>near+far)continue;
  for(const [a,b] of seg.ground)platform(seg,a,b);decor(seg);
  for(let o of seg.obstacles)if(!p.passed.has(o.id))obstacle(o);
  seg.pads.forEach(pad);seg.gems.forEach(g=>item(g));seg.power.forEach(g=>item(g,true));
 }
 // Dust and spark effects use tiny glowing 3D primitives instead of sprites.
 for(let pt of particles){let scale=pt.size*Math.max(.1,pt.life/pt.max);add('gem',pt.x,pt.y,pt.z,scale,scale*1.5,scale,pt.color,2,time*3)}
 drawPlayer(segs);
 const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight),portrait=aspect<.8,menu=mode==='menu',factor=1-Math.exp(-dt*7),follow=menu?(portrait?-.2:-3.0):p.x*.22;
 camX=lerp(camX,follow,factor);camY=lerp(camY,(portrait?7.7:5.8)+Math.max(0,p.y-R)*.27,factor);
 let behind=portrait?Math.max(12,5.76/Math.max(aspect,.28)):10.4,lookAhead=portrait?5.8:7.1;let eye=[camX+(shake*Math.sin(time*48)),camY+shake*Math.cos(time*36),-(p.z-origin)+behind];let target=[menu?(portrait?0:-3.3):p.x*.12,menu?(portrait?-2.7:1.65):1.20+Math.max(0,p.y-R)*.16,-(p.z-origin)-lookAhead];
 renderer.render(eye,target,portrait?clamp(2*Math.atan(.355/Math.max(.28,aspect)),Math.PI/2.84,1.5):Math.PI/3.45);
}
let hudTimer=0;
function tick(ms){
 let dt=last?Math.min(.11,(ms-last)/1000):.016;last=ms;
 let segs=currentSegments();
 if(mode==='playing'){
  refreshCue(segs);collectInput();acc+=dt*simScale;
  // A frozen tutorial still processes a key, touch or swipe immediately.
  const tick=1/100;if((input.laneDelta||input.press||input.down)&&acc<tick)acc=tick;
  let count=0;while(acc>=tick&&count++<12&&mode==='playing'){let oldX=p.x,oldZ=p.z;step(p,input,segs,tick,emit);input.press=false;input.down=false;input.laneDelta=0;touch.swipeHold=Math.max(0,touch.swipeHold-tick);acc-=tick;let dx=p.x-oldX,dz=p.z-oldZ;let angle=Math.hypot(dx,dz)/R;if(angle>0){q=qmul(quat([-dz,0,-dx],angle*(p.grounded?1:.76)),q);let l=Math.hypot(...q);q=q.map(v=>v/l)}}
  hudTimer+=dt;if(hudTimer>.075){hud();hudTimer=0}saveTimer+=dt;if(saveTimer>1){saveRun();saveTimer=0}
 }
 if(mode!=='paused'){let visualDt=mode==='playing'?dt*simScale:dt;time+=visualDt;shake*=Math.exp(-visualDt*8);for(let a of particles){a.x+=a.vx*visualDt;a.y+=a.vy*visualDt;a.z+=a.vz*visualDt;a.vy-=9*visualDt;a.life-=visualDt}particles=particles.filter(a=>a.life>0)}
 const interval=renderer.software?(mode==='paused'?140:32):0;if(ms-renderAt>=interval){drawScene(segs,Math.min(.12,Math.max(dt,(ms-renderAt)/1000)));renderAt=ms}requestAnimationFrame(tick);
}
reset(true);requestAnimationFrame(tick);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();mode='paused';syncMusic();$('unsupported').hidden=false});
