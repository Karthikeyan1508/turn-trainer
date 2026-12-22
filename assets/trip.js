// Place search, route geometry and maneuver instructions come from the host's Mappls session.
(()=>{
 const dialog=$('#studio'),ui=$('#tripUI');
 const near={lat:12.9716,lng:77.5946};
 const venue={name:'Mappls Builder Night',lat:12.9694136,lng:77.6416165};
 const presets=[
   [{name:'MG Road',lat:12.9756,lng:77.6066},venue],
   [{name:'Majestic',lat:12.9765,lng:77.5713},{name:'Bengaluru Airport',lat:13.1986,lng:77.7066}]
 ];
 let places=[null,null],version=0,trip,queue,answers,step,delayed,looking=0,options=[],prefs={};
 const stamp='<div class="stamp"><i></i> Train my route</div>';
 const arrow='<svg><path d="M3 11h16m-7-7 7 7-7 7"/></svg>';
 const label=(sel,text)=>$(sel).textContent=text;
 const dist=m=>m>=1000?(m/1000).toFixed(1)+' km':Math.round(m)+' m';
 const field=i=>$('#pt'+i);
 let stopPosition,activeIndex=-1;
 function closeList(){
   looking++;clearTimeout(delayed);delayed=null;activeIndex=-1;
   stopPosition?.();stopPosition=null;
   const list=$('#suggest');
   if(!list)return;
   list.hidden=true;list.replaceChildren();
   label('#searchStatus','');
   for(const el of [field(0),field(1)]){
     el.setAttribute('aria-expanded','false');
     el.removeAttribute('aria-activedescendant');
   }
 }
 function highlight(input,index,scroll){
   const items=$('#suggest').querySelectorAll('[role=option]');
   if(!items.length)return;
   activeIndex=(index+items.length)%items.length;
   items.forEach((el,i)=>el.setAttribute('aria-selected',String(i===activeIndex)));
   const option=items[activeIndex];
   input.setAttribute('aria-activedescendant',option.id);
   if(scroll)option.scrollIntoView({block:'nearest'});
 }
 function searchNotice(text,busy=false){
   const list=$('#suggest'),notice=document.createElement('div');
   notice.className='searchNotice'+(busy?' busy':'');
   notice.setAttribute('role','presentation');notice.textContent=text;
   label('#searchStatus',text);list.replaceChildren(notice);
 }
 function page(html){
   closeList();Coach.stop();TurnUI.clear();version++;ui.innerHTML=html;dialog.scrollTop=0;
 }
 function coords(s){
   const m=s.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
   if(m&&Math.abs(+m[1])<=90&&Math.abs(+m[2])<=180)return {name:s,lat:+m[1],lng:+m[2]};
 }
 function message(text,connect=false){
   label('#tripError',text);
   if(connect){
     const link=document.createElement('button');link.textContent='Connect Mappls';
     link.onclick=()=>{dialog.close();$('#connect').click()};$('#tripError').append(link);
   }
 }
 async function search(i){
   closeList();
   const input=field(i),q=input.value.trim(),seq=looking;
   if(!q||!api||places[i])return;
   const list=$('#suggest');
   list.style.visibility='hidden';list.hidden=false;list.scrollTop=0;
   input.setAttribute('aria-expanded','true');
   searchNotice('Searching Mappls…',true);
   stopPosition=TurnUI.positionResults(input,list);
   const service=api.client.search;
   const opts={q,near:i&&places[0]?{lat:places[0].lat,lng:places[0].lng}:near,limit:6};
   const usable=p=>p?.name&&Number.isFinite(p.location?.lat)&&Number.isFinite(p.location?.lng);
   try{
     const suggestions=await service.autosuggest(opts,{signal:AbortSignal.timeout(6500)}).catch(()=>({items:[]}));
     if(seq!==looking)return;
     let results=suggestions.items.map(x=>x.place).filter(usable);
     if(!results.length)results=(await service.text(opts,{signal:AbortSignal.timeout(7500)})).items.filter(usable);
     if(seq!==looking)return;
     if(!results.length)return searchNotice('No matches. Try a landmark or coordinates.');
     list.replaceChildren();
     label('#searchStatus',results.length+' places found');
     results.forEach((p,index)=>{
       const btn=document.createElement('button');
       btn.type='button';btn.tabIndex=-1;btn.id='place-'+index;
       btn.setAttribute('role','option');btn.setAttribute('aria-selected','false');
       btn.innerHTML='<span class="menuIcon"><svg aria-hidden="true"><use href="#pin"/></svg></span><span class="menuCopy"></span>';
       const copy=btn.lastElementChild,detail=p.address?.formatted||p.address?.where;
       copy.textContent=p.name;
       if(detail&&detail!==p.name){
         const sub=document.createElement('small');sub.textContent=detail;copy.append(sub);
       }
       list.append(btn);
       btn.onpointermove=e=>{if(e.pointerType==='mouse'&&activeIndex!==index)highlight(input,index,false)};
       btn.onclick=()=>{
         input.value=p.name;places[i]={name:p.name,lat:p.location.lat,lng:p.location.lng};closeList();message('');
         if(!i&&!places[1])field(1).focus();else $('#plan').focus();
       };
     });
   }catch{if(seq===looking)searchNotice('Search unavailable. Check your connection or try coordinates.')}
 }
 function form(){
   page('');
   TurnUI.plan(presets);
   const list=$('#suggest');
   for(let i=0;i<2;i++){
     const input=field(i);input.value=places[i]?.name||'';
     input.oninput=()=>{
       closeList();message('');places[i]=coords(input.value.trim())||null;
       if(input.value.trim().length>=2&&!places[i])delayed=setTimeout(()=>search(i),300);
     };
     input.onfocus=()=>{closeList();if(!places[i]&&input.value)search(i)};
     input.onkeydown=e=>{
       if(e.isComposing)return;
       if(e.key==='ArrowDown'||e.key==='ArrowUp'){
         if(list.hidden){
           if(!places[i]&&input.value.trim().length>=2){e.preventDefault();search(i)}
           return;
         }
         e.preventDefault();
         highlight(input,e.key==='ArrowDown'?activeIndex+1:activeIndex<0?-1:activeIndex-1,true);
       }else if(e.key==='Enter'){
         e.preventDefault();
         if(list.hidden)plan();
         else (list.querySelector('[aria-selected=true]')||list.querySelector('[role=option]'))?.click();
       }else if(e.key==='Escape'&&(!list.hidden||delayed!=null)){
         e.preventDefault();e.stopPropagation();closeList()
       }else if(e.key==='Tab')closeList();
     };
   }
   list.onmousedown=e=>e.preventDefault();
   $('#swap').onclick=()=>{
     closeList();places.reverse();const a=field(0).value;field(0).value=field(1).value;field(1).value=a;
   };
   $('#plan').onclick=plan;
   for(const btn of ui.querySelectorAll('[data-example]'))btn.onclick=()=>{
     places=presets[btn.dataset.example].slice();places.forEach((p,i)=>field(i).value=p.name);plan();
   };
   if(!api&&!connecting)message('Use a connected Mappls account to plan a drive. ',true);
 }
 dialog.addEventListener('pointerdown',e=>{if(!e.target.closest('#suggest,.routeFields label'))closeList()});
 async function plan(){
   if($('#plan').disabled)return;
   closeList();message('');
   if(!api)return message(connecting?'Connecting to Mappls. Try again in a moment.':'Connect first to search and route. ',!connecting);
   for(let i=0;i<2;i++){
     if(!places[i]){
       field(i).focus();message(field(i).value?'Pick a result from the list or enter latitude, longitude.':i?'Enter your destination.':'Enter your starting point.');
       if(field(i).value)search(i);return;
     }
   }
   const [origin,destination]=places.map(({lat,lng})=>({lat,lng}));
   if(api.sdk.distanceM(origin,destination)<30)return message('Choose two different places, at least 30 m apart.');
   const id=++version;
   const disable=b=>ui.querySelectorAll('input,button').forEach(el=>el.disabled=b);
   disable(true);label('#plan','Scanning driving decisions…');
   try{
     const request=extra=>api.client.routes.directions({origin,destination,profile:'car',detail:'navigation',alternatives:3,...extra},{signal:AbortSignal.timeout(16000)});
     const {routes}=await request({});
     if(id!==version)return;
     if(routes.length===1&&routes[0].distanceM>1000){
       const more=await request({avoid:['narrow','uturns'],prefer:['main_roads']}).catch(()=>null);
       if(id!==version)return;
       if(more)routes.push(...more.routes);
     }
     options=[];
     const seen=new Set();
     for(const route of routes){
       if(seen.has(route.geometry)||!route.distanceM||!Number.isFinite(route.durationS))continue;
       seen.add(route.geometry);
       const line=api.sdk.decodePolylineToLngLat(route.geometry);
       if(line.length<2)continue;
       const scan=Coach.scan(extract(route,line),route.distanceM);
       const steps=route.legs.flatMap(l=>l.steps);
       const guidance={...route,id:'path-'+options.length};
       options.push({guidance,line,km:dist(route.distanceM),metres:route.distanceM,seconds:route.durationS,min:Math.max(1,Math.round(route.durationS/60)),scan,turns:scan.turns,steps,from:places[0].name,to:places[1].name});
     }
     if(!options.length)throw Error();
     options.sort((a,b)=>a.seconds-b.seconds);
     compareRoutes();WorldDrive.prime(options[0]);
   }catch{
     if(id===version){disable(false);label('#plan','Scan route →');message('Couldn’t load a driving route. Check your connection or choose nearby road access points.')}
   }
 }
 function extract(route,line){
   const steps=route.legs.flatMap(l=>l.steps);
   const turns=[];let metres=0;
   const offsets=[0];
   for(let i=1;i<line.length;i++){
     const [a,b]=line[i-1],[x,y]=line[i];
     offsets.push(offsets[i-1]+111195*Math.hypot((x-a)*Math.cos(y*Math.PI/180),y-b));
   }
   let nearest=0;
   steps.forEach((s,i)=>{
     const m=s.maneuver,at=metres;metres+=s.distanceM||0;
     if(!m||!i||['depart','arrive','waypoint','name_change','ferry'].includes(m.type))return;
     let dir=(m.modifier||'').replaceAll('-','_');
     let choices,correct;
     const bridge=m.structure;
     const angle=((m.bearingAfter-m.bearingBefore+540)%360)-180;
     if(bridge&&!bridge.quiet&&typeof bridge.take==='boolean'&&['flyover','tunnel','underpass','bridge'].includes(bridge.kind)){
       choices=['Bypass '+bridge.kind,'Take '+bridge.kind];correct=Number(bridge.take);
     }else if(m.type==='roundabout'&&Number.isInteger(m.exit)&&m.exit>0){
       const base=Math.max(1,m.exit-1);choices=[0,1,2].map(n=>'Exit '+(base+n));correct=m.exit-base;
     }else if(m.type==='uturn'||/u_?turn/.test(dir)){
       choices=['Left','Straight','U-turn'];correct=2;
     }else{
       if(!dir&&Math.abs(angle)>22)dir=angle<0?'left':'right';
       if(!/left|right|straight/.test(dir)||dir==='straight'&&!['fork','ramp','turn'].includes(m.type))return;
       const prefix=dir.includes('slight')?'Bear ':dir.includes('sharp')?'Sharp ':['merge','fork','ramp'].includes(m.type)?'Keep ':'Turn ';
       choices=[prefix+'left','Straight',prefix+'right'];correct=dir.includes('left')?0:dir.includes('right')?2:1;
     }
     const point=at*offsets.at(-1)/route.distanceM;
     while(nearest<line.length-1&&offsets[nearest]+offsets[nearest+1]<2*point)nearest++;
     const idx=Math.min(line.length-1,Math.max(0,s.geometryIndex?.[0]??nearest));
     const incoming=steps[i-1].name||'the approach';
     const road=s.name||bridge?.name||'Next junction';
     turns.push({choices,correct,idx,incoming,road,at:Math.round(at),instruction:m.instruction||choices[correct],angle,
       structure:choices.length===2?bridge.kind:null,type:m.type,narrow:s.flags?.includes('narrow')});
   });
   return turns;
 }
 function graph(w=440,h=440){
   const [lng,lat]=trip.line[0],cos=Math.cos(lat*Math.PI/180);
   const pts=trip.line.map(([x,y])=>[(x-lng)*cos,lat-y]);
   let l=0,r=0,t=0,b=0;
   for(const [x,y] of pts){l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b)}
   const k=Math.min((w-110)/Math.max(r-l,1e-8),(h-Math.min(110,h*.4))/Math.max(b-t,1e-8));
   const xy=pts.map(([x,y])=>[+(w/2+(x-(l+r)/2)*k).toFixed(2),+(h/2+(y-(b+t)/2)*k).toFixed(2)]);
   const path='M'+xy.join(' L');
   const marks=[],leaders=[];
   function pin(idx,n,end=false){
     const [x,y]=xy[idx];let a=x,c=y;
     for(let j=0;j<180&&marks.some(([u,v])=>Math.hypot(a-u,c-v)<39);j++){
       const rad=44+Math.floor(j/12)*10,theta=-Math.PI/2+j*2.4;
       a=Math.min(w-24,Math.max(24,x+rad*Math.cos(theta)));c=Math.min(h-24,Math.max(24,y+rad*Math.sin(theta)));
     }
     marks.push([a,c]);
     leaders.push('<path d="M'+x+' '+y+'L'+a+' '+c+'" stroke="#eefbe3" stroke-dasharray="3 2"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="white"/>');
     return '<g '+(end?'':'data-pin="'+n+'" ')+'transform="translate('+a+' '+c+')"><circle r="16" stroke="#152026" stroke-width="3" fill="'+(end?'white':'#c0ff59')+'"/><text y="5" font-size="14" font-weight="800" fill="#111a1c" text-anchor="middle">'+n+'</text></g>';
   }
   const pins=pin(0,'A',true)+pin(xy.length-1,'B',true)+trip.turns.map((s,i)=>pin(s.idx,i+1)).join('');
   const marksSvg=leaders.join('')+pins;
   return '<div class="chart"><div class="chartHead">Route overview <span>N ↑</span></div><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Route and practice turns from Mappls"><g stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+path+'" stroke="#070e14" stroke-width="13"/><path class="trace" d="'+path+'" pathLength="1" stroke="#c0ff59" stroke-width="6"/></g>'+marksSvg+'</svg><small>Mappls World · Driving route</small></div>';
 }
 const summary=()=>'<div class="tripNames"><span></span><span></span></div>';
 function names(){ui.querySelectorAll('.tripNames span').forEach((el,i)=>{el.textContent=places[i].name;el.title=el.textContent})}
 function compareRoutes(keep=false){
   page('');
   TurnUI.comfort({options,prefs,initial:keep?options.indexOf(trip):-1,edit:form,
    choose:(i,go)=>{trip=options[i];if(go)drive(-1,null,typeof go==='string'?go:null);else overview()}});
 }
 function overview(){
   page('');
   TurnUI.scanner({trip,graph,drive,start,edit:form,compare:()=>compareRoutes(true)});
 }
 function drive(i,focus,ghost=null){
   Coach.stop();TurnUI.clear();dialog.close();
   const data=ghost?{...trip,ghost,focus:ghost==='turns'}:focus?{...trip,turns:focus,focus:true}:trip;
   Journey.start(data,i,()=>{overview();dialog.showModal()});
 }
 function start(list){queue=list;step=0;answers=[];ask()}
 function ask(){
   const turn=queue[step];
   page('<div class="pane">'+stamp+'<div id="tripProgress">'+queue.map((t,i)=>'<i class="'+(i===step?'now':i<step?answers[i]?'ok':'miss':'')+'"></i>').join('')+'</div>'+
    '<div class="turnMeta">Turn '+(step+1)+' of '+queue.length+' · '+dist(turn.at)+' into your trip</div><h2>Which way?</h2>'+
    '<p id="roadPrompt"></p><div id="turnOptions"></div><div id="quizCoach" hidden></div><div id="verdict" role="status"></div><button class="primary" hidden id="nextTurn"></button><button id="backTrip" class="textLink">Route overview</button></div>'+
    '<div class="chart">'+
    '<div class="chartHead" id="fromRoad"></div><svg viewBox="0 0 440 400" id="drill" role="img" aria-label="Practice diagram"></svg><small>Practice diagram · Illustrative choices</small></div>');
   label('#fromRoad','From '+turn.incoming);label('#roadPrompt',turn.incoming+' → '+turn.road);
   turn.choices.forEach((choice,i)=>{
     const btn=document.createElement('button');btn.innerHTML='<b>'+('ABC'[i])+'</b><span></span>';
     btn.querySelector('span').textContent=choice;btn.onclick=()=>answer(i);$('#turnOptions').append(btn);
   });
   draw(turn);$('#backTrip').onclick=overview;
   if(Coach.mode!=='off'){
     const hint=Coach.intro(turn);$('#quizCoach').hidden=false;label('#quizCoach',hint);
     Coach.speak(hint);
   }
 }
 function draw(turn,pick){
   const branches=turn.choices.map((choice,i)=>{
     if(choice==='U-turn')return ['M220 224 Q220 98 289 98 T358 224 L358 253',358,260];
     if(turn.choices.length===2)return i?['M220 224V64',220,64]:['M220 224Q220 166 80 82',80,82];
     const x=[65,220,375][i],y=i===1?52:/Bear|Keep/.test(choice)?100:choice.includes('Sharp')?280:201;
     return ['M220 224 Q220 '+(i===1?142:y)+' '+x+' '+y,x,y];
   });
   const paths=[...branches.map(b=>b[0]),'M220 400V224'];
   let svg='';
   for(const [w,color,dash] of [[77,'#080d13',''],[68,'#66757e',''],[64,'#2a3842',''],[2,'#cfdfed99','10 10']]){
     svg+=paths.map(p=>'<path d="'+p+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-dasharray="'+(dash||'none')+'" stroke-linecap="round"/>').join('');
   }
   svg+='<path d="M220 406V224" stroke="#c0ff59" stroke-width="6" stroke-linecap="round"/>';
   if(pick!=null)svg+='<path class="trace" d="'+branches[turn.correct][0]+'" fill="none" pathLength="1" stroke-width="6" stroke="#c0ff59"/>';
   svg+=branches.map(([p,x,y],i)=>{
     const fill=pick==null?'white':i===turn.correct?'#c0ff59':i===pick?'#ff986f':'#819298';
     return '<g data-turn="'+i+'" transform="translate('+x+' '+y+')"><circle r="24" fill="#111b22" stroke="'+fill+'" stroke-width="3"/><text y="7" text-anchor="middle" font-size="21" font-weight="740" fill="'+fill+'">'+'ABC'[i]+'</text></g>';
   }).join('');
   $('#drill').innerHTML=svg+'<g transform="translate(220 314)"><circle r="39" fill="#c0ff5925"/><circle r="29" fill="#132314"/><path d="M0-20 15 15 0 8 -15 15Z" fill="#c0ff59"/></g>';
   if(pick==null)ui.querySelectorAll('[data-turn]').forEach((g,i)=>{
     const btn=$('#turnOptions').children[i];
     g.style.cursor='pointer';g.onclick=()=>btn.click();
     const highlight=on=>{g.style.color=on?'#c0ff59':'white';btn.classList.toggle('pointed',on)};
     g.querySelector('circle').setAttribute('stroke','currentColor');
     g.querySelector('text').setAttribute('fill','currentColor');
     for(const el of [btn,g]){el.onpointerenter=()=>highlight(true);el.onpointerleave=()=>highlight(false)}
   });
 }
 function answer(i){
   const t=queue[step],ok=t.correct===i;answers.push(ok);
   [...$('#turnOptions').children].forEach((btn,j)=>{btn.disabled=true;btn.className=j===t.correct?'ok':j===i?'miss':''});
   draw(t,i);chime(ok?[523,659,784]:[392,294]);
   $('#verdict').className=ok?'':'miss';
   $('#quizCoach').hidden=true;
   Coach.record(t,ok);
   const feedback=Coach.mode==='off'?(ok?'Correct · ':'Remember · ')+t.instruction:Coach.feedback(t,i);
   label('#verdict',feedback);Coach.speak(feedback);
   const next=$('#nextTurn');next.hidden=false;
   next.textContent=step+1===queue.length?'See score':'Next turn →';
   next.onclick=()=>{if(++step<queue.length)ask();else finish()};
   next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});
 }
 function finish(){
   const missed=queue.filter((t,i)=>!answers[i]);
   page('<div class="pane">'+stamp+'<h2>'+answers.filter(Boolean).length+' of '+queue.length+' correct</h2>'+
     '<p>'+(missed.length?'Give the missed turns another go.':'You got every turn in this run.')+'</p>'+summary()+
     '<button class="primary" id="retryTurns">'+(missed.length?'Retry missed turns':'Practise again')+'</button><button class="secondary" id="againTrip">Route overview</button><button class="textLink" id="newTrip">New route</button></div>'+graph());
   names();
   const review=Coach.debrief(queue,missed);
   if(review){
     const note=document.createElement('div');note.id='quizCoach';note.textContent=review;
     $('#retryTurns').before(note);
   }
   Coach.speak(Coach.summary(answers.filter(Boolean).length,answers.length));
   $('#retryTurns').onclick=()=>start(missed.length?missed:trip.turns);
   $('#againTrip').onclick=overview;
   $('#newTrip').onclick=()=>{places=[null,null];form()};
 }
 $('#train').onclick=()=>{form();dialog.showModal()};
 dialog.addEventListener('close',()=>{WorldDrive.stopWarm();version++;closeList();if(!dialog.open)TurnUI.clear();if(app.dataset.stage!=='journey')Coach.stop()});
 dialog.addEventListener('keydown',e=>{
   if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||!$('#turnOptions'))return;
   const i='abc'.indexOf(e.key.toLowerCase());if(i>=0)$('#turnOptions').children[i]?.click();
 });
})();

