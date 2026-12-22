// The comparison has two independent SDK views and one playback clock.
// A matching Mappls street map stays visible until each 3D scene is ready.
const MapplsCompare=(()=>{
 // If both priorities are at the same junction, prefer a practice turn
 // away from the shared road. Check segments, including long straight ones.
 function nearPath([lng,lat],line){
   const scale=111195*Math.cos(lat*Math.PI/180);
   let x=(line[0][0]-lng)*scale,y=(line[0][1]-lat)*111195;
   for(let i=1;i<line.length;i++){
     const a=(line[i][0]-lng)*scale,b=(line[i][1]-lat)*111195;
     const dx=a-x,dy=b-y;
     const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
     if((x+t*dx)**2+(y+t*dy)**2<35**2)return true;
     x=a;y=b;
   }
   return false;
 }
 function pickTurns(pair){
   const ranked=pair.map(r=>Coach.rank(r.turns).map(i=>r.turns[i]));
   const top=ranked.map(list=>list[0]);
   if(top.some(t=>!t))return top;
   const [a,b]=top.map((t,i)=>pair[i].line[t.idx]);
   if(!nearPath(a,[b,b]))return top;
   return ranked.map((list,i)=>list.find(t=>!nearPath(pair[i].line[t.idx],pair[1-i].line))||top[i]);
 }
 function scene(host,trip,cue,index,notify){
   const connection=api;
   const course=RouteRoad.course(trip);
   const turn=course.turns.find(t=>t.idx===cue?.idx)?.s??Math.min(90,course.length);
   const start=Math.max(0,turn-95),end=Math.min(course.length,turn+35);
   const aim=course.ahead(start,8);
   const bearing=(Math.atan2(aim.x,-aim.z)*180/Math.PI+360)%360;
   let disposed=false,map=null,view=null,drive=null,started=false,ready=false,frames=0;
   let failed=false,base='loading',timer,lastMap=-Infinity;
   function status(){
     if(!disposed)notify(index,ready?'world':failed?(base==='loading'?'loading':base):base==='map'?'warming':'loading');
   }
   function releaseMap(){
     clearTimeout(timer);
     const old=map;map=null;old?.destroy();
   }
   function releaseView(){
     drive?.dispose();drive=null;
     const old=view;view=null;old?.destroy();
   }
   function dropMap(){
     if(disposed||ready)return;
     base='unavailable';releaseMap();status();
   }
   async function street(){
     if(map||disposed||ready)return;
     base='loading';
     timer=setTimeout(dropMap,25000);
     try{
       const {MapplsMap}=await import('./maps/mappls-maps-gl.js');
       if(disposed||ready||base!=='loading')return;
       const local=new MapplsMap(host.querySelector('.pcStreet'),{
         apiKey:connection.key,apiBase:'https://api.mappls.world',style:'nav-night',
         center:course.geo(turn),bearing,pitch:31,zoom:16.65,interactive:false
       });
       map=local;
       local.on('error',e=>{
         if(['unauthorized','forbidden','style_unavailable','webgl_unavailable'].includes(e.code))
           queueMicrotask(()=>{if(local===map)dropMap()});
       });
       await local.ready();
       if(disposed||local!==map)return;
       clearTimeout(timer);
       map.showRoutes([trip.guidance],{fit:false,animate:false,endpoints:false});
       map.setUserLocationStyle('arrow');
       map.addMarker({id:'turn',kind:'dot',location:course.geo(turn),colour:'#bcff5d'});
       base='map';status();
     }catch{dropMap()}
   }
   function fail(){
     if(disposed||failed)return;
     const restart=ready;
     failed=true;ready=false;releaseView();
     if(restart)street();
     status();
   }
   async function world(){
     try{
       const sdk=await import('./immersive/mappls-immersive.js');
       if(disposed||failed)return;
       if(!sdk.isSupported())return fail();
       const camera=WorldDrive.initial(course,start);
       view=new sdk.ImmersiveView(host.querySelector('.pcWorld'),{
         apiKey:connection.key,baseUrl:'https://api.mappls.world',camera,
         ...WorldDrive.settings(),maxPixelRatio:1,labels:false,interactive:false,weather:'fair',lighting:'day',restFps:4
       });
       const begin=()=>{
         if(started||disposed||failed)return;
         started=true;
         try{drive=WorldDrive.create(view,course,trip,null)}catch{fail()}
       };
       begin();

       view.on('contextlost',()=>queueMicrotask(fail));
       view.on('error',e=>{if(/unauthorized|forbidden|401|403|webgl|context lost/i.test(e.message))queueMicrotask(fail)});
     }catch{fail()}
   }
   let loadingTime=0;
   function draw(fraction,dt,elapsed,dirty){
     const pos=start+(end-start)*fraction;
     if(!ready&&!failed){
       loadingTime+=elapsed;
       if(loadingTime>45000)fail();
     }
     if(drive){
       try{
         if(!ready){
           const detailed=drive.draw(start,false,0,null,true);
           if(++frames>=3&&WorldDrive.usable(view,detailed)){
             ready=true;dirty=true;releaseMap();status();
           }
         }
         if(ready&&(dirty||dt||!view.isSettled()))drive.draw(pos,false,dt,null);
       }catch{fail()}
     }
     if(!ready&&map&&base==='map'&&(dirty||Math.abs(pos-lastMap)>.65)){
       try{
         const dir=course.ahead(pos,4);
         map.showUserLocation({location:course.geo(pos),heading:(Math.atan2(dir.x,-dir.z)*180/Math.PI+360)%360});
         lastMap=pos;
       }catch{dropMap()}
     }
   }
   const observer=new ResizeObserver(()=>{view?.resize();map?.resize()});
   observer.observe(host);
   street();world();
   return {draw,destroy(){
     disposed=true;observer.disconnect();releaseMap();releaseView();
   }};
 }
 function start(container,pair,cues,running,notify){
   const scenes=[];
   let frame,previous=0,clock=0;
   function stop(){cancelAnimationFrame(frame);for(const s of scenes)s.destroy();scenes.length=0}
   try{
     const hosts=container.querySelectorAll('.pcScene');
     pair.forEach((r,i)=>scenes.push(scene(hosts[i],r,cues[i],i,notify)));
   }catch{stop();throw Error('Cannot prepare Mappls routes')}
   function tick(now){
     const elapsed=previous&&!document.hidden?Math.min(now-previous,2000):0;
     const dt=running.current?Math.min(elapsed,275):0;
     const dirty=!previous;previous=now;
     clock=(clock+dt)%12400;
     const phase=Math.min(1,clock/11200);
     for(const s of scenes)s.draw(phase,dt,elapsed,dirty);
     container.style.setProperty('--progress',phase*100+'%');
     frame=requestAnimationFrame(tick);
   }
   frame=requestAnimationFrame(tick);
   return stop;
 }
 return {start,pickTurns};
})();



