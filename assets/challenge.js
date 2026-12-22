// Beat the detour. Navigation results are kept in memory only for this connection.
// Both candidates use the same endpoints. A waypoint selects the other branch.
(()=>{
 const race=$('#race'),order=[1,0,2];
 const venue={lat:12.9694136,lng:77.6416165};
 const scenarios=[
   {via:{lat:13.04350,lng:77.59120},goal:'Toward Nagawara',end:'Outer Ring Road',right:'Stay right',cue:'Stay left of the striped divider.'},
   {via:{lat:12.959642,lng:77.641396},goal:'Mappls Builder Night',end:'100 Feet Road, Indiranagar',right:'Flyover',cue:'Take the ramp over Old Airport Road.'},
   {via:{lat:12.99891,lng:77.67278},goal:'Toward Hoskote',end:'Old Madras Road',right:'Bridge',cue:'Stay on the rising road toward the bridge.'}
 ];
 let active=false,round=0,answers=[],session=0,phase='',index,task,current;
 let approachStart,decision,chosen,elapsed,frameTime,ticket,comparison;
 let parallel=false,driver=false;
 let ghostMode=false,prior,attempt,records=[],started=0,held=0,samples=[];
 const timer=$('#ghostTime'),tag=$('#priorCar'),diff=$('#ghostDiff');
 race.append(timer,tag);
 const seconds=ms=>(ms/1000).toFixed(2)+'\u00a0s';
 function blocked(){
   if(!active)return;
   if(document.hidden){
     if(!held)held=performance.now();
     cancelAnimationFrame(ticket);
   }else if(held){
     started+=performance.now()-held;held=0;refresh();
   }
 }
 document.addEventListener('visibilitychange',blocked);
 const time=()=>Math.max(0,Math.round((held||performance.now())-started));
 function trace(s){
   if(!prior||!ghostMode||!['ask','follow','lift','reveal'].includes(phase))return null;
   // Replay the recorded decision point and lane. Keep the fork reveal together
   // by capping the lead during the branch animation, with raw times in the HUD.
   const start=prior.start;
   let pos=current.split+24;
   if(phase==='ask'){
     const stamp=time(),path=prior.samples;
     const j=path?.findIndex(sample=>sample[0]>=stamp)??-1;
     if(j>0){
       const [t0,p0]=path[j-1],[t1,p1]=path[j];
       pos=mix(p0,p1,(stamp-t0)/Math.max(1,t1-t0));
     }else pos=j===0?approachStart:start;
     pos=Math.min(s+4,Math.max(s-2,pos));
   }else if(phase==='follow'){
     const u=(s-decision)/(current.split+24-decision);
     const lead=Math.max(-.08,Math.min(.08,(attempt.ms-prior.ms)/18000));
     const delta=Math.max(-5,Math.min(5,(attempt.gap||0)*(1-u)+Math.sin(u*Math.PI)*lead*74));
     pos=s+delta;
   }
   return {s:pos,start,other:prior.b!==current.answer};
 }
 function ghostResult(){
   if(!ghostMode||!attempt)return;
   const correct=attempt.b===current.answer,was=prior?.b===current.answer;
   const label=!prior?'First run saved':correct&&!was?'Miss corrected':!correct&&was?'Previously correct':correct?'Correct again':'Missed again';
   const title=document.createElement('strong'),line=document.createElement('span');
   const dt=prior?attempt.ms-prior.ms:0;
   title.textContent=label+(prior?' · '+(dt?seconds(Math.abs(dt))+(dt<0?' quicker':' slower'):'same time'):'');
   line.textContent=(prior?'Ghost '+prior.b.toUpperCase()+' · '+seconds(prior.ms)+'   /   ':'')+'You '+attempt.b.toUpperCase()+' · '+seconds(attempt.ms);
   diff.replaceChildren(title,line);
 }
 const cache=new WeakMap();
 const ease=x=>x*x*(3-2*x);
 const mix=(x,y,f)=>x+(y-x)*f;
 const fmt=s=>s<60?s+'s':Math.floor(s/60)+'m '+String(Math.round(s)%60).padStart(2,'0')+'s';
 const km=m=>(m/1000).toFixed(2)+' km';
 const name=b=>b==='a'?'Left exit':task.right;
 const other=b=>b==='a'?'b':'a';
 function state(p){
   phase=race.dataset.phase=p;
   (p==='ask'?$('#destination'):race).append(timer);
   if(p==='ask'){started=performance.now();held=0;samples=[[0,approachStart]]}
   tag.hidden=true;
   timer.hidden=!ghostMode||!['ask','follow'].includes(p);
   if(p==='reveal')ghostResult();
   elapsed=0;frameTime=null;
 }
 function compare(connection,i){
   if(!cache.has(connection))cache.set(connection,new Map());
   const comparisons=cache.get(connection);
   if(comparisons.has(i))return comparisons.get(i);
   const {sdk,client}=connection, s=sites[i],destination=i===1?venue:s.destination;
   const request=async via=>{
     const {routes:[r]}=await client.routes.directions({
       origin:s.origin,destination,alternatives:false,profile:'car',waypoints:via?[via]:[]
     },{signal:AbortSignal.timeout(12000)});
     return {distance:r.distanceM,seconds:r.durationS,line:sdk.decodePolylineToLngLat(r.geometry)};
   };
   const wait=Promise.all([i===1?request():s.route.stats,request(scenarios[i].via)]).then(([a,b])=>{
     const at=([lng,lat])=>({lat,lng});
     if([a,b].some(path=>!Number.isFinite(path.seconds)||!Number.isFinite(path.distance)||
         path.line.length<3||sdk.distanceM(at(path.line[0]),s.origin)>70||
         sdk.distanceM(at(path.line.at(-1)),destination)>95))throw Error('Different endpoint');
     const via=scenarios[i].via;
     // The alternative must reach the waypoint on the initial approach,
     // not after following the intended route and circling back.
     let d=0,min=Infinity;
     for(let j=1;j<b.line.length;j++){
       d+=sdk.distanceM(at(b.line[j-1]),at(b.line[j]));
       if(d>s.split+470)break;
       min=Math.min(min,sdk.distanceM(at(b.line[j]),via));
     }
     if(min>55||b.distance<=a.distance+30||b.distance>12000)throw Error('No distinct comparison');
     return {a,b};
   }).catch(()=>{comparisons.delete(i);return null});
   comparisons.set(i,wait);return wait;
 }
 function prices(){
   if(!active||!api||!current.route)return;
   const id=session;
   comparison='pending';
   compare(api,index).then(result=>{
     if(!active||id!==session)return;
     comparison=result;
     if(phase==='dual')Universe.routes(result);
     if(phase==='reveal')impact();
   });
 }
 document.addEventListener('routes-ready',prices);
 // Plot the two full route polylines to a common north-up metric extent.
 function graph(a,b){
   const [x,y]=a.line[0];
   const xy=([lng,lat])=>[(lng-x)*Math.cos(y*Math.PI/180),y-lat];
   const paths=[b.line.map(xy),a.line.map(xy)];
   const all=paths.flat(),xs=all.map(v=>v[0]),ys=all.map(v=>v[1]);
   const x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0;
   const k=96/Math.max(w,h,.000001);
   const point=([u,v])=>[60+(u-x0-w/2)*k,60+(v-y0-h/2)*k];
   const points=paths.map(line=>line.map(point));
   const marks=points.map((line,i)=>'<path d="M'+line.map(p=>p.join(',')).join(' L')+'" fill="none" stroke="'+(i?'#c0ff59':'#ff885e')+'" stroke-width="'+(i?2.9:5.5)+'" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>');
   function dot([x,y],fill){return '<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+fill+'" stroke="#111920" stroke-width="2"/>'}
   $('#routeGraph').innerHTML='<svg viewBox="0 0 120 120" role="img" aria-label="Mappls route comparison, north up">'+marks.join('')+dot(points[1][0],'white')+dot(points[1].at(-1),'#c0ff59')+'</svg>';
 }

 function impact(){
   const correct=chosen===current.answer;
   const loaded=comparison&&comparison!=='pending';
   $('#impact').classList.toggle('miss',!correct);
   $('#impact').classList.toggle('no-data',!loaded);
   $('#advance span').textContent=round===2?'See score':'Next junction';
   $('#routeGraph').hidden=!loaded;
   $('#outcome').innerHTML='<svg><use href="#'+(correct?'check':'x')+'"/></svg>'+(correct?'Correct turn':'Detour')+' · '+name(chosen);
   if(!loaded){
     $('#impactValue').textContent=current.title;
     $('#times').textContent=task.cue;
     $('#source').textContent=comparison==='pending'?'Comparing routes with Mappls…':'Practice mode · Estimates unavailable';
     return;
   }
   const {a,b}=comparison;
   graph(a,b);
   const sec=Math.round(b.seconds)-Math.round(a.seconds);
   const distance=Math.round(b.distance-a.distance);
   const value=sec>0?fmt(sec):distance+' m';
   $('#impactValue').innerHTML=value+' <span>'+(correct?(sec>0?'saved':'shorter'):'extra')+'</span>';
   const row=(branch,r)=>{
     const percentage=100*(sec>0?r.seconds/b.seconds:r.distance/b.distance);
     return '<div class="routeLine"><div><b>'+branch.toUpperCase()+'</b><strong>'+name(branch)+'</strong>'+
       '<span>'+km(r.distance)+'</span><time>'+fmt(Math.round(r.seconds))+'</time></div>'+
       '<div class="measure"><i style="width:'+percentage+'%"></i></div></div>';
   };
   $('#times').innerHTML=row(current.answer,a)+row(other(current.answer),b);
   $('#source').textContent='Mappls estimates to '+task.end;
 }
 $('#routeGraph').onclick=()=>{
   if(!comparison||comparison==='pending')return;
   $('#routesTitle').textContent=task.end;
   $('#largeMap').innerHTML=$('#routeGraph').innerHTML;
   const svg=$('#largeMap svg');
   svg.querySelectorAll('circle').forEach((dot,i)=>{
     const label=document.createElementNS(svg.namespaceURI,'text');
     const x=Number(dot.getAttribute('cx')),left=x>60;
     label.setAttribute('text-anchor',left?'end':'start');
     label.setAttribute('x',x+(left?-6:6));
     label.setAttribute('y',Number(dot.getAttribute('cy'))+2);
     label.setAttribute('fill',dot.getAttribute('fill'));
     label.textContent=i?'Finish':'Start';
     svg.append(label);
   });
   $('#routesInfo .legend').innerHTML=$('#times').innerHTML;
   $('#routesInfo').showModal();
 };
 function scoreboard(){
   state('end');
   $('.finishTop p').textContent='Based on your first choices';
   if(ghostMode){
     const matched=records.filter(r=>r?.prior),correct=r=>r.attempt.b===r.answer;
     const before=matched.filter(r=>r.prior.b===r.answer).length;
     const avg=items=>seconds(items.reduce((a,b)=>a+b,0)/items.length);
     $('.finishTop p').textContent=matched.length?
       'Matched turns · '+before+'/'+matched.length+' → '+matched.filter(correct).length+'/'+matched.length+' correct · Avg. '+avg(matched.map(r=>r.prior.ms))+' → '+avg(matched.map(r=>r.attempt.ms)):
       'Baseline saved · Average decision '+avg(records.map(r=>r.attempt.ms))+'. Play again to race your ghost.';
   }
   const count=answers.filter((v,i)=>v===sites[order[i]].answer).length;
   $('#ring').style.setProperty('--score',count*120+'deg');
   $('#fraction').innerHTML=count+'<small> / 3</small>';
   $('#tally').textContent=count===3?'Perfect run!':count+' of 3 correct';
   $('#done').textContent=count===3?'Practice':'Review miss';
   $('#rounds').replaceChildren();
   answers.forEach((a,i)=>{
     const j=order[i],s=sites[j],ok=s.answer===a;
     const el=document.createElement('div');
     const road=k=>k==='a'?'Left exit':scenarios[j].right;
     el.className=ok?'':'miss';
     el.innerHTML='<img alt="" src="assets/'+s.id+'.png"><div><b>'+s.name+'</b><small>'+
       'You chose '+road(a)+(ok?'':' · Try '+road(s.answer))+'</small></div><svg><use href="#'+(ok?'check':'x')+'"/></svg>';
     $('#rounds').append(el);
   });
   chime(count===3?[523,659,784,1047]:[523,659]);
 }
 function pins(markers,alpha){
   ['#you','#fastPin','#slowPin'].forEach((key,i)=>{
     const el=$(key),[x,y]=markers[i];
     if(i)el.style.setProperty('--outward',markers[i][0]<markers[3-i][0]?'-16px':'16px');
     el.style.left=Math.min(90,Math.max(10,x))+'%';
     el.style.top=Math.max(i?17:9,y)+'%';
     el.style.opacity=alpha;
   });
 }
 function render(s,lift,delta){
   const ghost=trace(s);
   const markers=TurnDrive.draw(s,driver&&phase==='ask',delta,{
     start:decision,other:!!chosen&&chosen!==current.answer,lift,ghost
   });
   tag.hidden=!ghost?.pin||lift>.38||phase==='ask'||ghost.pin[0]<6||ghost.pin[0]>94;
   if(!tag.hidden){tag.style.left=ghost.pin[0]+'%';tag.style.top=ghost.pin[1]+'%'}
   if(lift>.5)pins(markers,(lift-.5)*2);
   if(phase==='ask'){
     const half=innerWidth>600?54:36;
     [$('#beaconA'),$('#beaconB')].forEach((el,i)=>{
       const [x,y]=markers[i+3];
       el.style.left=Math.max(half,Math.min(innerWidth-half,innerWidth*x/100))+'px';
       el.style.top=y+'%';
     });
   }
 }
 function tick(t){
   if(!active||held)return;
   const delta=frameTime===null?0:Math.min(330,Math.max(0,t-frameTime));
   frameTime=t;
   if(!document.hidden)elapsed+=delta;
   const S=current.split,stop=S+24;
   let again=true;
   if(phase==='ask'){
     if(ghostMode)timer.textContent=(prior?'Ghost · '+seconds(prior.ms):'Recording first run')+'   /   You · '+seconds(time());
     const u=Math.min(1,elapsed/6200);
     const s=mix(approachStart,S-53,1-(1-u)**1.5);
     decision=s;
     if(time()-samples.at(-1)[0]>=70&&samples.length<200&&samples.at(-1)[1]!==s)samples.push([time(),s]);
     $('#metres').textContent=Math.round(S-s)+' m to fork';
     render(s,0,delta);
     again=u<1||!!Conditions.current.rain||ghostMode;
   }else if(phase==='dual'){
     if(Universe.render(document.hidden?0:delta)){reveal();return}
     again=!Universe.paused;
   }else if(phase==='follow'){
     const f=Math.min(1,elapsed/((stop-decision)*(ghostMode?58:26)));
     render(mix(decision,stop,f),0,delta);
     if(f===1)state('lift');
   }else if(phase==='lift'){
     const u=Math.min(1,elapsed/1490);
     render(stop,ease(u),u===1?0:delta);
     if(u===1){
       state('reveal');impact();
       $('#pips').children[round].className=answers[round]===current.answer?'right':'miss';
       chime(chosen===current.answer?[523,659,784]:[392,294]);
       again=false;
     }
   }else if(phase==='reverse'){
     const u=Math.min(1,elapsed/2210);
     const lift=1-ease(Math.min(1,u*2.1));
     render(mix(stop,approachStart,ease(Math.max(0,(u-.24)/.76))),lift,delta);
     if(u===1){chosen=null;decision=approachStart;state('ask')}
   }else again=false;
   if(again)ticket=requestAnimationFrame(tick);
 }
 function pick(b){
   if(phase!=='ask')return;
   cancelAnimationFrame(ticket);
   chosen=b;
   {
     const gap=prior&&ghostMode?trace(decision).s-decision:0;
     attempt={b,start:decision,ms:time(),samples,gap};
     if(samples.at(-1)[0]!==attempt.ms)samples.push([attempt.ms,decision]);
     Insights.save(index,attempt);
     if(ghostMode){
       records[round]={prior,attempt,answer:current.answer};
       answers[round]=b;
       timer.textContent=(prior?'Ghost '+prior.b.toUpperCase()+' · '+seconds(prior.ms):'First run')+'   /   You '+b.toUpperCase()+' · '+seconds(attempt.ms);
     }
   }
   if(!answers[round])answers[round]=b;
   $('#following use').setAttribute('href',b==='a'?'#exit':'#straight');
   $('#following span').textContent=b.toUpperCase()+' · '+name(b);
   chime([494]);
   if(parallel)return showBoth();
   state('follow');ticket=requestAnimationFrame(tick);
 }
 function refresh(){
   if(!active)return;
   cancelAnimationFrame(ticket);frameTime=null;
   if(phase==='reveal'||phase==='end')render(current.split+24,1,0);
   else tick(performance.now());
 }
 function reveal(){
   cancelAnimationFrame(ticket);Universe.close();
   state('reveal');render(current.split+24,1,0);impact();
   $('#pips').children[round].className=answers[round]===current.answer?'right':'miss';
   $('#watchBoth').lastChild.nodeValue='Replay Parallel Universe';
   chime(chosen===current.answer?[523,659,784]:[392,294]);
 }
 function showBoth(){
   state('dual');
   Universe.start({chosen,answer:current.answer,split:current.split,start:decision,comparison,name,end:task.end,refresh,done:reveal});
   refresh();
 }
 $('#watchBoth').onclick=showBoth;
 function view(){
   driver=!driver;
   $('#raceView').ariaLabel=driver?'Chase view':'Driver view';
   $('#raceView').title=$('#raceView').ariaLabel+' (V)';
   $('#raceView').setAttribute('aria-pressed',String(driver));
   refresh();
 }
 $('#raceView').onclick=view;
 document.addEventListener('conditions',refresh);
 function rewind(){
   if(phase!=='reveal')return;
   if(ghostMode){begin();return}
   $('#following use').setAttribute('href','#backtime');
   $('#following span').textContent='Rewinding to the fork';
   state('reverse');chime([784,587,392]);ticket=requestAnimationFrame(tick);
 }
 function next(){
   if(phase!=='reveal')return;
   if(round===2)return scoreboard();
   round++;begin();
 }
 function begin(){
   session++;cancelAnimationFrame(ticket);
   stopPlayback();
   active=true;index=order[round];current=sites[index];task=scenarios[index];
   prior=ghostMode?Insights.previous(index):null;attempt=null;held=0;
   race.classList.toggle('ghostMode',ghostMode);
   diff.hidden=$('#raceAgain').hidden=!ghostMode;
   $('#rewind').hidden=ghostMode;
   $('#watchBoth').hidden=ghostMode;
   chosen=null;comparison=null;
   $('#watchBoth').lastChild.nodeValue=parallel?'Replay Parallel Universe':'Watch Parallel Universe';
   approachStart=decision=current.split-126;
   try{
     TurnDrive.start(current,current.route?.stats.line||localLine(current));
   }catch{
     close();notify('The 3D challenge needs WebGL. Turn on hardware acceleration and try again.');return;
   }
   race.hidden=false;setStage('race');app.classList.add('cinema');
   $('#leg').textContent='Round '+(round+1)+' of 3';
   Array.from($('#pips').children).forEach((p,i)=>p.classList.toggle('active',i===round));
   syncTools();
   $('#roadName').textContent=current.name+' · From '+current.from;
   $('#goal').textContent=task.goal;$('#origin').textContent=task.end;
   $('#goRight span').textContent=task.right;
   $('#fastPin').textContent=current.answer.toUpperCase()+' · '+name(current.answer);
   $('#slowPin').textContent=other(current.answer).toUpperCase()+' · '+name(other(current.answer));
   state('ask');prices();chime([440,660]);tick(performance.now());
 }
 function play(dual=false){
   ghostMode=dual==='ghost';records=[];
   parallel=dual===true;
   order.splice(0,3,1,0,2);
   if((dual===true||ghostMode)){
     const i=sites.indexOf(site);order.splice(0,3,i,(i+1)%3,(i+2)%3);
   }
   $('#raceName').textContent=ghostMode?'Ghost Drive':parallel?'Parallel Universe':'Beat the detour';
   driver=false;$('#raceView').ariaLabel='Driver view';$('#raceView').title='Driver view (V)';
   $('#raceView').setAttribute('aria-pressed','false');
   round=0;answers=[];
   for(const dot of $('#pips').children)dot.className='';
   begin();
 }
 function close(){
   Universe.close();
   session++;active=false;cancelAnimationFrame(ticket);race.hidden=true;
   select(index);$(ghostMode?'#ghost':parallel?'#parallel':'#rush').focus({preventScroll:true});
 }
 function syncTools(){
   for(const [button,source] of [['#raceSound','#audio'],['#raceScreen','#screen']]){
     $(button).title=$(button).ariaLabel=$(source).title;
     $(button+' use').setAttribute('href',$(source+' use').getAttribute('href'));
   }
 }
 $('#raceSound').onclick=()=>{$('#audio').click();syncTools()};
 $('#raceScreen').onclick=()=>$('#screen').click();
 document.addEventListener('fullscreenchange',()=>queueMicrotask(syncTools));
 $('#beaconA').onclick=()=>pick('a');
 $('#beaconB').onclick=()=>pick('b');
 $('#rush').onclick=()=>play();
 $('#parallel').onclick=()=>play(true);
 $('#ghost').onclick=()=>play('ghost');
 $('#raceAgain').onclick=rewind;
 $('#rematch').onclick=()=>play(ghostMode?'ghost':parallel);
 $('#leave').onclick=close;
 $('#done').onclick=()=>{
   const miss=answers.findIndex((choice,i)=>choice!==sites[order[i]].answer);
   if(miss>=0)index=order[miss];
   close();
 };
 $('#goLeft').onclick=()=>pick('a');$('#goRight').onclick=()=>pick('b');
 $('#rewind').onclick=rewind;$('#advance').onclick=next;
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||$('dialog[open]')||$('[role="menu"]')||e.defaultPrevented)return;
   const key=e.key.toLowerCase();
   if(!active){
     if(key==='c'&&!e.repeat&&app.dataset.stage==='choose')play();
     return;
   }
   if(e.target=== $('#dualScrub')&&e.key.startsWith('Arrow'))return;
   e.stopImmediatePropagation();
   if(e.repeat){e.preventDefault();return}
   if(key==='tab'||key==='enter'||(key===' '&&e.target.matches('button:focus-visible')))return;
   e.preventDefault();
   if(key==='escape')close();
   if(key==='v'&&phase==='ask')view();
   if(phase==='dual'){
     if(key===' ')$('#dualPause').click();
     if(key==='n')reveal();
     if(key==='f')$('#screen').click();
     return;
   }
   if(key==='a'||key==='arrowleft')pick('a');
   if(key==='b'||key==='arrowright')pick('b');
   if(key==='r')rewind();
   if(key===' '||key==='n')next();
   if(key==='f')$('#screen').click();
   if(key==='m')$('#raceSound').click();
 },true);
 window.addEventListener('resize',()=>{
   if(!active)return;
   if(phase==='reveal'||phase==='end')render(current.split+24,1,0);
   if(phase==='ask')render(decision,0,0);
   if(phase==='dual')Universe.render(0);
 });
})();

