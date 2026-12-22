const Journey=(()=>{
 const panel=$('#journey'),quiz=$('#jrQuiz'),seek=$('#jrSeek'),end=$('#jrEnd'),bar=$('#jrBar');
 let loadStart=0,lastStreet=0,streamPausedAt=null;
 const say=(key,value)=>{const el=$('#jr'+key);if(el.textContent!==value)el.textContent=value};
 const dist=m=>m>=1000?(m/1000).toFixed(1)+' km':Math.max(0,Math.round(m))+' m';
 const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
 const speeds=[1,2,4,8];
 let active=false,driver,paused,native,waiting,practice,rate,last,ticket,version=0;
 let course,trip,s,nextQuiz,asked,results,back,reportUntil,toast,toastTimer,miniAt,refineUntil;
 let fullSet,focusMode,settingsOpen=false,spokenKey='',currentTip='',lastPick=null;
 const chip=$('#tripRace'),badge=$('#tripRival'),clock=$('#turnClock'),comparison=$('#tripComparison');
 let drive=null,guidance=null;
 const mini=$('#jrMini');
 let expanded=false;
 function expandMap(on){
   if(on&&(!active||asked||!end.hidden||settingsOpen))return;
   expanded=on;mini.classList.toggle('expanded',on);
   const button=$('#jrExpand');
   button.setAttribute('aria-expanded',String(on));
   button.ariaLabel=on?'Return to drive':'Expand navigation map';
   button.title=button.ariaLabel+' (M)';
   last=null;
   guidance?.mode(!on);
   if(active){sync();frame()}
 }
 $('#jrExpand').onclick=()=>expandMap(!expanded);
 mini.addEventListener('click',e=>{if(!expanded&&!e.target.closest('button,a'))expandMap(true)});
 let race=null,drill=false,clockTick,feedback='';
 function racing(){return !!trip.ghost&&!drill}
 function resetRace(){
   clearInterval(clockTick);
   race=racing()?TripGhost.begin(trip,course,s,focusMode):null;
   feedback='';course.rival=null;badge.hidden=clock.hidden=comparison.hidden=true;
   chip.hidden=!race;panel.classList.toggle('routeRace',!!race);
   $('#jrMap').hidden=false;
   say('Restart',race?'Race this run':'Drive again');
   if(!race)return;
   chip.querySelector('strong').textContent=race.prior?'Ghost Drive':'Recording';
   for(const [i,mark] of [...$('#jrTimeline div').children].entries()){
     mark.classList.toggle('oldMiss',race.prior?.picks[i]?.ok===false);
   }
 }
 function ghostHud(){
   badge.hidden=true;
   if(!race)return;
   chip.hidden=!end.hidden;
   const n=course.turns.length;
   const base=n?race.count+' / '+n+' turns':'Pace run';
   const info=feedback&&s<=reportUntil?feedback:base+(race.prior?(n?' · Ghost '+TripGhost.score(race.prior)+'/'+n:' · '+TripGhost.fmt(race.prior.ms)):' · First run');
   if(chip.lastChild.textContent!==info)chip.lastChild.textContent=info;
   const pin=course.rival?.pin;
   if(pin&&!asked&&end.hidden){
     badge.hidden=false;badge.style.left=pin[0]+'%';badge.style.top=pin[1]+'%';
     const miss=!!course.rival.previous;
     badge.classList.toggle('oldMiss',miss);
     const text=miss?'Previous miss':'Previous run';
     if(badge.textContent!==text)badge.textContent=text;
   }
 }
 function clockFrame(){
   if(!race||!asked)return;
   const previous=race.prior?.picks[asked.i];
   clock.textContent=(previous?'Ghost '+TripGhost.fmt(previous.ms)+'   /   ':'')+'You '+TripGhost.fmt(race.clock);
 }
 function caption(key,text,voice=true){
   if(key===spokenKey)return;
   spokenKey=key;
   currentTip=Coach.mode==='off'?'':text;
   $('#coachStrip').dataset.note=key.startsWith('feedback')&&lastPick?(lastPick[0].correct===lastPick[1]?'correct':'miss'):'';
   document.dispatchEvent(new CustomEvent('coach-caption',{detail:currentTip}));
   if(voice&&currentTip)Coach.speak(currentTip);
 }
 function clearTip(){
   Coach.stop();caption('','',false);
 }
 function coachFrame(){
   if(settingsOpen||!end.hidden||Coach.mode==='off'||s<=reportUntil)return;
   const next=practice?course.turns[nextQuiz]:course.decisions.find(t=>t.s>s+1);
   if(!next){
     if(!course.turns.length)caption('easy',Coach.tip(null),!paused);
     else if(currentTip)clearTip();
     return;
   }
   const metres=next.s-s;
   if(metres<=155){
     const text=practice?Coach.preview(next):Coach.instruction(next)+'. '+Coach.tip(next);
     caption((practice?'quiz':'guide')+next.idx,text,!paused);
   }else if(spokenKey!=='intro')clearTip();
   else if(s>60)clearTip();
 }
 document.addEventListener('coach-open',()=>{
   if(!active)return;
   settingsOpen=true;race?.timing(false);last=null;cancelAnimationFrame(ticket);
   if(waiting)streamPausedAt??=performance.now();
 });
 document.addEventListener('coach-close',()=>{
   if(!active)return;
   settingsOpen=false;race?.timing(!document.hidden);last=null;clearTip();
   if(s<=reportUntil&&lastPick){
     const [t,i]=lastPick;
     if(Coach.mode!=='off')caption('feedback'+t.idx,Coach.feedback(t,i));
     $('#jrFeedback').hidden=Coach.mode!=='off';
   }
   frame();
 });
 function setList(turns,focus){
   focusMode=focus;course.turns=turns.map((t,i)=>({...t,i}));
   $('#jrPractice').hidden=!turns.length||focus||racing();
   seek.disabled=focus||racing();
   $('#jrTimeline').classList.toggle('focusTrack',focus);
   const markers=$('#jrTimeline div');markers.replaceChildren();
   for(const t of course.turns){
     const mark=document.createElement('i');mark.style.left=t.s/course.length*100+'%';markers.append(mark);
   }
 }
 function start(data,idx,returnTo){
   stopPlayback();version++;trip=data;back=returnTo;
   try{
     course=RouteRoad.course(data);
     TurnDrive.start({id:'trip',course},data.line);
   }catch{
     TurnDrive.release();returnTo();$('#studio h2').textContent='3D unavailable · Try WebGL';return;
   }
   panel.hidden=false;setStage('journey');app.classList.add('cinema');
   active=true;driver=native=waiting=false;practice=true;rate=0;toast='';
   $('#jrView').ariaLabel='Driver view';$('#jrView').title='Driver view (V)';
   seek.max=course.length;
   fullSet=course.turns;settingsOpen=false;drill=false;
   setList(fullSet,!!trip.focus);
   say('Time',data.to);document.dispatchEvent(new Event('drive-start'));
   if(api&&trip.guidance)guidance=RouteNavigator.guide(trip,course,()=>{if(active){status();hud()}});
   resetTrip(idx,true);if(api)toggleMap();else frame();chime([440,659]);
 }
 function resetTrip(idx,starting=false){
   const old=s;
   clearTip();lastPick=null;
   if(focusMode)idx=0;
   results=new Map();paused=false;asked=null;last=null;miniAt=null;
   $('#jrFeedback').hidden=quiz.hidden=end.hidden=true;bar.hidden=false;
   reportUntil=-1;s=idx<0?0:Math.max(0,course.turns[idx].s-(focusMode?100:115));
   nextQuiz=idx<0?0:idx;
   resetRace();
   if(idx<0&&course.turns[0]?.s>155&&Coach.mode!=='off')caption('intro',Coach.brief(trip.scan.n));
   sync();if(!starting)resumeAt(old);
 }
 function close(){
   if(!active)return;
   clearInterval(clockTick);race=null;
   active=false;version++;cancelAnimationFrame(ticket);clearTimeout(toastTimer);clearTip();fullSet=lastPick=null;
   guidance?.destroy();guidance=null;
   if(expanded)expandMap(false);
   leaveWorld();panel.hidden=true;panel.classList.remove('frozen');
   TurnDrive.release();reset();course=trip=null;
   back();
 }
 $('#jrExit').onclick=$('#jrDone').onclick=close;
 $('#jrRestart').onclick=()=>{

   drill=false;setList(fullSet,!!trip.focus);resetTrip(-1);
 };
 $('#jrRetry').onclick=()=>{
   const misses=course.turns.filter(t=>results.get(t.i)===false);
   if(!misses.length)return;
   drill=true;practice=true;setList(misses,true);resetTrip(0);
 };
 function status(){
   const camera=driver?'Driver':'Chase';
   let text=native?'Mappls World · '+camera:'Simulated '+camera.toLowerCase()+' view · Mappls route';
   if(focusMode&&!race)text+=' · Turn '+Math.min(s<=reportUntil?nextQuiz:nextQuiz+1,course.turns.length)+' of '+course.turns.length;
   if(native&&drive?.captures.visible)text='Photogrammetry · '+camera;
   if(toast)text=toast;
   if(waiting)text=mini.dataset.guidance==='ready'?'Mappls navigation · Streaming 3D':'Mappls · Starting 3D';
   say('Status',text);
 }
 function message(text){
   toast=text;status();clearTimeout(toastTimer);
   toastTimer=setTimeout(()=>{toast='';if(active)status()},3700);
 }
 function sync(){
   refineUntil=performance.now()+18000;
   const label=paused?'Play':'Pause';
   $('#jrPlay').ariaLabel=label;$('#jrPlay').title=label+' (Space)';
   $('#jrPlay use').setAttribute('href',paused?'#play':'#hold');
   $('#jrPractice').setAttribute('aria-pressed',practice);
   say('Practice',practice?'Quiz on':'Quiz off');
   $('#jrSkip').hidden=race?!course.turns.length:!course.actions.length;
   say('Map span',waiting?'Use simulation':native?'Mappls 3D':'Use Mappls 3D');
   $('#jrMap').title=$('#jrMap').ariaLabel=native?'Switch to simulated streets':waiting?'Continue in simulation':'Drive on Mappls World';
   panel.dataset.surface=waiting?'loading':native?'world':'simulation';
   $('#jrMap').setAttribute('aria-pressed',native||waiting);
   const view=driver?'Chase':'Driver';
   $('#jrView').ariaLabel=view+' view';$('#jrView').title=view+' view (V)';
   $('#jrFull use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand');
   app.classList.toggle('cinema',!native);
   status();
 }
 function play(){
   if(asked||!end.hidden)return;
   paused=!paused;if(paused)Coach.stop();last=null;sync();frame();
 }
 $('#jrPlay').onclick=play;
 $('#jrFull').onclick=()=>$('#screen').click();
 $('#jrView').onclick=()=>{driver=!driver;sync();frame()};
 document.addEventListener('drive-speed',e=>{if(active&&speeds.includes(e.detail))rate=speeds.indexOf(e.detail)});
 $('#jrPractice').onclick=()=>{
   if(focusMode||race)return;
   clearTip();
   practice=!practice;
   if(practice)nextQuiz=course.turns.filter(t=>t.s<=s).length;
   sync();frame();
 };
 function move(to,idx=null){
   clearTip();lastPick=null;
   const old=s;
   s=clip(to,0,course.length);last=null;miniAt=null;refineUntil=performance.now()+18000;
   race?.move(s);
   asked=null;quiz.hidden=end.hidden=$('#jrFeedback').hidden=true;reportUntil=-1;bar.hidden=false;
   nextQuiz=idx??course.turns.filter(t=>t.s<=s).length;
   resumeAt(old);
 }
 function resumeAt(old){
   if(waiting){lastStreet=s;loadStart=performance.now()}
   if(native&&Math.abs(old-s)>150)toggleMap(true);
   else frame();
 }
 seek.oninput=()=>{if(!seek.disabled)move(+seek.value)};
 function skip(){
   if(asked||!end.hidden||race&&!course.turns.length)return;
   const turns=practice&&course.turns.length?course.turns:course.actions;
   const next=turns===course.turns?turns[nextQuiz]:turns.find(t=>t.s>s+2);
   paused=false;sync();
   if(!next&&(focusMode||race)){finish();return}
   if(!next){move(Math.min(course.length,Math.max(s+25,course.length-65)));return}
   // If already on the approach, jump to the decision itself.
   const at=next.s-s>118?next.s-100:practice&&turns===course.turns?Math.max(s,next.s-28):next.s+1;
   move(at,turns===course.turns?next.i:null);
 }
 $('#jrSkip').onclick=skip;
 function question(t){
   asked=t;quiz.hidden=false;bar.hidden=true;$('#jrFeedback').hidden=true;last=null;
   if(race){
     race.ask(s);clock.hidden=false;clockFrame();clearInterval(clockTick);clockTick=setInterval(clockFrame,70);
   }
   say('Quiz small','Turn '+(t.i+1)+' of '+course.turns.length+'  ·  '+dist(t.s-s)+' ahead');
   say('Quiz h2',t.road==='Next junction'?'Which way now?':'Which way to '+t.road+'?');
   const options=$('#jrQuiz div');options.replaceChildren();
   t.choices.forEach((choice,i)=>{
     const b=document.createElement('button'),k=document.createElement('kbd');
     k.textContent='ABC'[i];b.append(k,choice);b.onclick=()=>answer(i);options.append(b);
   });
   chime([523,659]);
 }
 function answer(i){
   if(!asked||i>=asked.choices.length)return;
   const ok=i===asked.correct;
   if(race){
     feedback=race.answer(asked,i);clearInterval(clockTick);clock.hidden=true;
   }
   results.set(asked.i,ok);
   Coach.record(asked,ok);lastPick=[asked,i];
   say('Feedback',(ok?'Correct':'Remember')+' · '+asked.instruction);
   if(Coach.mode!=='off')caption('feedback'+asked.idx,Coach.feedback(asked,i));
   $('#jrFeedback').classList.toggle('miss',!ok);
   reportUntil=asked.s+19;$('#jrFeedback').hidden=Coach.mode!=='off';
   chime(ok?[523,659,784]:[392,294]);
   nextQuiz=asked.i+1;asked=null;quiz.hidden=true;bar.hidden=false;paused=false;last=null;sync();frame();
 }
 function finish(){
   paused=true;end.hidden=false;bar.hidden=quiz.hidden=$('#jrFeedback').hidden=true;
   if(race){race.end(s);comparison.hidden=false;chip.hidden=badge.hidden=$('#jrMini').hidden=true}
   clearTip();
   say('End small',focusMode?'Practice complete':'Destination reached');
   say('End h2',focusMode?'Key turns reviewed':trip.to);
   if(drill&&trip.ghost)say('Restart','Back to Ghost Drive');
   if(race){
     say('End small','Ghost Drive · '+(focusMode?'Key turns':'Full route'));
     say('End h2',race.prior?'Run comparison':'Baseline recorded');
   }
   const missed=course.turns.filter(t=>results.get(t.i)===false);
   $('#jrRetry').hidden=!missed.length;
   $('#jrRestart').classList.toggle('secondary',!!missed.length);
   $('#jrRestart').classList.toggle('primary',!missed.length);
   say('Review',Coach.debrief(course.turns.filter(t=>results.has(t.i)),missed));
   const score=[...results.values()].filter(Boolean).length;
   say('End p',trip.km+' route'+(results.size?'  ·  '+score+' of '+results.size+' answered correctly':''));
   if(results.size)Coach.speak(Coach.summary(score,results.size));
   chime([523,659,784,1047]);sync();
 }
 function minimap(){
   if(miniAt!=null&&Math.abs(miniAt-s)<.28)return;
   miniAt=s;
   const c=$('#jrSketch').getContext('2d');
   c.clearRect(0,0,440,320);c.save();
   c.translate(219,218);const forward=course.ahead(s,9);
   c.rotate(-Math.atan2(forward.x,-forward.z));
   const here=course.point(s),point=d=>{const p=course.point(d).sub(here);return [p.x*1.38,p.z*1.38]};
   c.lineCap='round';c.lineJoin='round';
   for(const [a,b,color] of [[Math.max(0,s-205),s,'#70818b'],[s,Math.min(course.length,s+260),'#c0ff59']]){
     c.beginPath();c.moveTo(...point(a));
     for(let i=a+3;i<b;i+=3)c.lineTo(...point(i));
     c.lineTo(...point(b));c.strokeStyle='#081016';c.lineWidth=25;c.stroke();
     c.lineWidth=13;c.strokeStyle=color;c.stroke();
   }
   if(course.length-s<240){
     c.beginPath();c.arc(...point(course.length),13,0,Math.PI*2);c.fillStyle='white';c.fill();
   }
   c.restore();c.translate(219,218);c.beginPath();c.moveTo(0,-29);c.lineTo(21,21);c.lineTo(0,12);c.lineTo(-21,21);c.closePath();
   c.strokeStyle='#0e1a22';c.lineWidth=10;c.stroke();c.fillStyle='white';c.fill();c.resetTransform();
 }
 let lastArrow='';
 function hud(){
   const g=guidance?.update(s,paused||!!asked||s>=course.length);
   const current=course.current(s),next=course.next(s+1);
   const step=g?.upcomingStep,m=step?.maneuver;
   const finalApproach=g&&(!step||m?.type==='arrive');
   const distance=g?.distanceToManeuverM??(next?.s??course.length)-s;
   const test=practice&&course.turns[nextQuiz];
   const hide=asked||test&&(Math.abs(test.s-(next?.s??-1000))<1||test.idx===step?.geometryIndex?.[0]||Math.abs(test.s-s-distance)<6);
   const dir=hide?'quiz':finalApproach?'end':m?.modifier||m?.type||(next?next.dir||'straight':'end');
   if(dir!==lastArrow){
     const right=/right/.test(dir);
     const path=dir==='quiz'?'M12 14A8 8 0 1 1 23 21Q20 22 20 26M20 32v.1':dir==='end'?'M9 22l8 8 15-20':
       /u_?turn/.test(dir)?'M29 33V16a9 9 0 1 0-18 0v10m-6-6 6 6 6-6':
       /left|right/.test(dir)?(/slight/.test(dir)?'M30 33V24L10 6M10 18V6h12':'M29 33V20q0-7-8-7H7m7-7-7 7 7 7'):
       'M20 33V6M9 17 20 6l11 11';
     $('#jrArrow path').setAttribute('d',path);$('#jrArrow path').setAttribute('transform',right?'translate(40 0) scale(-1 1)':'');
     lastArrow=dir;
   }
   const cue=hide?'Decision ahead':dir==='end'?'Destination':dir.replaceAll('_',' ').replace('uturn','U-turn');
   say('Distance',dist(Math.max(0,distance))+'  ·  '+cue);
   say('Road',hide?(asked||test).road:finalApproach?trip.to:m?.shortInstruction||m?.instruction||step?.name||next?.name||next?.instruction||trip.to);
   say('Bar .jrReadout b',focusMode?results.size+' / '+course.turns.length+' done':dist(g?.distanceRemainingM??course.length-s)+' left');
   say('Bar .jrReadout small',g?.currentStep?.name||current?.name||trip.from);
   const minutes=Math.ceil((g?.durationRemainingS||0)/60);
   say('Time',g?(minutes>59?Math.floor(minutes/60)+' h '+minutes%60+' min':minutes+' min')+(expanded?' · '+trip.to:' left'):'Route map');
   seek.value=s;$('#jrTimeline').style.setProperty('--done',(100*s/course.length)+'%');
   mini.hidden=!waiting&&(!!asked||!end.hidden);
   const nextList=practice&&course.turns.length?course.turns:course.actions;
   const canSkip=nextList===course.turns?nextQuiz<nextList.length:nextList.some(t=>t.s>s+2);
   const caption=canSkip?'Next turn ':'Finish ';
   if($('#jrSkip').firstChild.nodeValue!==caption)$('#jrSkip').firstChild.nodeValue=caption;
   if(!g)minimap();
 }
 function leaveWorld(){
   if(active&&waiting&&s!==lastStreet)race?.move(s);
   drive?.dispose();drive=null;
   native=waiting=false;last=null;Conditions.roadGlass(false,0);
   race?.timing(active&&!settingsOpen&&!document.hidden);
 }
 function fallback(text){
   version++;leaveWorld();sync();message(text);
 }
 document.addEventListener('world-interrupted',()=>{
   if(active&&(native||waiting)){fallback('Mappls interrupted · Simulation');frame()}
 });
 function toggleMap(reposition=false){
   if(!reposition&&(waiting||native)){
     version++;leaveWorld();sync();frame();return;
   }
   if(loadingMap||!api){message('Mappls is still starting. Try again shortly.');return}
   WorldDrive.stopWarm();
   const id=reposition?version:++version,connection=api;
   native=false;waiting=true;toast='';last=null;
   loadStart=performance.now();lastStreet=s;streamPausedAt=null;
   sync();
   if(!reposition){
     WorldDrive.acquire(course,s,connection,()=>id===version&&active).then(view=>{
       if(id!==version||!active||view!==world)return;
       drive=WorldDrive.create(view,course,trip,connection,()=>{
         if(active&&id===version){status();if(!waiting&&(paused||asked))frame()}
       });
     }).catch(()=>{if(active&&id===version){fallback('3D street unavailable · Simulation');frame()}});
   }
   frame();
 }
 // The Mappls navigation map is playable throughout startup and long seeks.
 // Keep the SDK on the same clock so a late scene cannot rewind the drive.
 function stream(){
   if(!waiting)return;
   // Count only the time the SDK gets to render the street.
   if(document.hidden||expanded){streamPausedAt??=performance.now();return}
   if(streamPausedAt!==null){
     loadStart+=performance.now()-Math.max(streamPausedAt,loadStart);
     streamPausedAt=null;
   }
   if(Math.abs(lastStreet-s)>65){lastStreet=s;loadStart=performance.now()}
   if(drive&&world){
     const painted=drive.draw(lastStreet,driver,0,course.rival,true);

     if(WorldDrive.usable(world,painted)){
       if(s!==lastStreet)race?.move(s);
       waiting=false;native=true;last=null;sync();
       return;
     }
   }
   if(performance.now()-loadStart>38000)throw Error('3D timeout');
 }
 $('#jrMap').onclick=()=>toggleMap();
 function frame(now){
   cancelAnimationFrame(ticket);
   if(!active||settingsOpen)return;
   const running=!paused&&!asked&&!expanded&&!document.hidden&&(!waiting||mini.dataset.guidance==='ready');
   const dt=running&&last!=null&&now!=null?clip(now-last,0,native||waiting?100:160):0;
   last=running?now:null;
   if(dt){
     const bend=1-course.ahead(s-4).dot(course.ahead(s+12));
     const nearTurn=Math.abs((course.next(s)?.s??course.length)-s);
     const v=clip(15-16*bend,5,15)*clip(.64+nearTurn/110,.64,1);
     const rateNow=s<=reportUntil&&(race||Coach.mode!=='off')?1:speeds[rate];
     const nextTest=practice?course.turns[nextQuiz]:null;
     const approach=Math.max(s,Math.min(lastStreet+50,(nextTest?.s??course.length)-58));
     // Ease along the approach without racing through the first question
     // on a cold connection. An explicit Next turn still jumps immediately.
     const speed=waiting?Math.min(v*rateNow,6,Math.max(0,(approach-s)*.38)):v*rateNow;
     s=Math.min(course.length,s+dt*.001*speed);
   }
   const q=course.turns[nextQuiz];
   if(race&&dt&&!waiting)race.step(s,dt);
   if(focusMode&&running&&reportUntil>=0&&(s>reportUntil||s>=course.length)){
     if(q){move(Math.max(s,q.s-100),nextQuiz);return}
     finish();
   }
   if(running&&practice&&q&&s>=q.s-32&&s<=q.s+2){
     s=Math.min(s,Math.max(0,q.s-4));
     question(q);
   }
   if(!asked&&s>=course.length&&end.hidden)finish();
   if(s>reportUntil)$('#jrFeedback').hidden=true;
   course.rival=race?.ghost(s,lastPick);
   if(waiting){
     try{stream()}catch{fallback('Mappls street unavailable · Simulation')}
   }
   if(native){
     try{
       drive.draw(s,driver,dt,course.rival);
       Conditions.roadGlass(driver,dt);
       if(practice&&!asked&&end.hidden)drive.prepareTurn(q?.s,s);
     }
     catch{fallback('Mappls street unavailable · Simulation')}
   }
   if(!native&&!waiting){
     course.guide=!asked&&(!practice||s<=reportUntil);
     TurnDrive.draw(s,driver,paused||asked?0:dt);
   }
   hud();ghostHud();coachFrame();
   // Pausing the SDK also stops tile uploads. Let pending meshes finish
   // rendering without advancing the car while a driver studies the view.
   const refine=native&&performance.now()<refineUntil&&world&&!world.isSettled();
   if((!paused&&!asked||refine||waiting&&end.hidden)&&!expanded&&!document.hidden)ticket=requestAnimationFrame(frame);
 }
 document.addEventListener('conditions',()=>{if(active){last=null;frame()}});
 document.addEventListener('keydown',e=>{
   if(!active||settingsOpen||e.ctrlKey||e.metaKey||e.altKey||$('[role="menu"]')||e.target.closest('#jrSpeed')&&['Enter',' ','ArrowDown','ArrowUp'].includes(e.key))return;
   const key=e.key.toLowerCase();
   e.stopImmediatePropagation();
   if(key==='tab'||key==='enter'||key===' '&&e.target.matches('button:focus-visible'))return;
   e.preventDefault();if(e.repeat)return;
   if(key==='m'||expanded&&key==='escape')expandMap(!expanded);
   else if(expanded)return;
   else if(key==='escape')close();
   else if(key==='f')$('#jrFull').click();
   else if(key==='v')$('#jrView').click();
   else if(key===' ')play();
   else if(asked&&['a','b','c'].includes(key))answer('abc'.indexOf(key));
   else if(key==='n')skip();
   else if(key==='r')$('#jrRestart').click();
   else if(!asked&&!seek.disabled&&key==='arrowleft')move(s-50);
   else if(!asked&&!seek.disabled&&key==='arrowright')move(s+50);
 },true);
 document.addEventListener('visibilitychange',()=>{if(active){race?.timing(!document.hidden&&!settingsOpen);last=null;frame()}});
 window.addEventListener('resize',()=>{if(active){sync();frame()}});
 return {start};
})();




