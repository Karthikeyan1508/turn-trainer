// Mappls owns the road surface, player sedan, illumination and scenery.
// Rehearsal time and distance stay in Journey, including jumps and quizzes.
const WorldDrive=(()=>{
 const rad=Math.PI/180;
 // Compile the SDK once while the user is choosing a route. The drive takes
 // over this same view, with its terrain, programs and uploaded scene tiles.
 let warming=0,request=0,lightweight;
 function settings(){
   if(lightweight==null){
     lightweight=!!(navigator.deviceMemory&&navigator.deviceMemory<=4);
     try{
       const gl=document.createElement('canvas').getContext('webgl2');
       const ext=gl?.getExtension('WEBGL_debug_renderer_info');
       if(ext&&/swiftshader|software|llvmpipe|basic render|Intel|Iris|UHD/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)))lightweight=true;
       gl?.getExtension('WEBGL_lose_context')?.loseContext();
     }catch{}
   }
   return lightweight?{quality:'low',memoryCapMB:310,maxPixelRatio:1}:{quality:'auto',maxPixelRatio:1.25};
 }
 function initial(course,s=0){
   const a=course.ahead(s,7);
   return {lookAt:course.geo(s+16),distanceM:26,heading:(Math.atan2(a.x,-a.z)/rad+360)%360,pitch:-14};
 }
 function stopWarm(){
   request++;cancelAnimationFrame(warming);warming=0;
 }
 async function acquire(course,s,connection,valid){
   if(world)return world;
   const engine=await import('./immersive/mappls-immersive.js');
   if(!valid()||api!==connection||!engine.isSupported())throw Error('World startup cancelled');
   if(world)return world;
   // Manual frames can start immediately. Waiting for the aerial load event
   // first would request a second camera's tile set and hold back the car.
   const view=new engine.ImmersiveView('world',{apiKey:connection.key,baseUrl:'https://api.mappls.world',
     camera:initial(course,s),...settings(),labels:false,interactive:false,weather:'fair',lighting:'day',restFps:4});
   view.setPaused(true);world=view;
   function lost(){
     queueMicrotask(()=>{
       if(world!==view)return;
       stopWarm();
       if(['journey','live'].includes(app.dataset.stage))failLive();
       else {world=null;view.destroy()}
     });
   }
   view.on('contextlost',lost);
   view.on('error',e=>{if(/unauthorized|forbidden|401|403|webgl|context lost/i.test(e.message))lost()});
   return view;
 }
 async function prime(trip){
   stopWarm();
   if(loadingMap||!api||navigator.connection?.saveData||document.hidden)return;
   const id=request,connection=api;
   const valid=()=>id===request&&$('#studio').open&&api===connection&&!loadingMap;
   try{
     const course=RouteRoad.course(trip);
     const view=await acquire(course,0,connection,valid);
     if(!valid())return;
     view.setCamera(initial(course));
     view.setEnhancedLook(true);
     view.setWeather(({fog:'fog',monsoon:'rain',nightmare:'storm'})[Conditions.key]||'fair');
     const until=performance.now()+18000;
     let last=0;
     function tick(now){
       if(!valid()||view!==world||now>until||document.querySelector('.pcPair'))return;
       if(now-last>70){
         try{
           view.step(90);last=now;
           if(view.hasFirstPicture&&view.getStats().tilesScene>0&&view.isSettled())return;
         }catch{return}
       }
       warming=requestAnimationFrame(tick);
     }
     warming=requestAnimationFrame(tick);
   }catch{} // The drive retries normally if speculative loading was cancelled.
 }
 function usable(view,roadReady){
   // A terrain-only frame may already report detailed scene tiles while
   // road shaders are compiling. Never reveal that incomplete street.
   return roadReady&&view.hasFirstPicture&&view.isSettled();
 }
 function offset(at,east,north){
   return {lng:((at.lng+east/(111195*Math.max(.001,Math.cos(at.lat*rad)))+540)%360)-180,lat:at.lat+north/111195};
 }
 // Draw the comparison car in the same east/up/south frame as the chase camera.
 // Some devices report a native ghost pose but omit the translucent pass.
 function replayLayer(){
   const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
   const canvas=renderer.domElement,scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(57,1,.1,400);
   const model=TurnDrive.replayModel();scene.add(model);
   canvas.className='capturedScene';canvas.hidden=true;
   document.querySelector('#world').append(canvas);
   function paint(ghost,camera){
     canvas.hidden=!ghost;
     if(!ghost)return;
     if(renderer.getContext().isContextLost())throw Error('Overlay unavailable');
     if(canvas.width!==innerWidth||canvas.height!==innerHeight)renderer.setSize(innerWidth,innerHeight,false);
     const p=ghost.position,c=camera.position;
     const east=((p.lng-c.lng+540)%360-180)*111195*Math.cos(p.lat*rad);
     model.position.set(east,ghost.altitude-c.altitudeM+.06,(c.lat-p.lat)*111195);
     model.rotation.set((ghost.pitch||0)*rad,-ghost.heading*rad,0,'YXZ');
     eye.rotation.set(camera.pitch*rad,-camera.heading*rad,0,'YXZ');
     eye.aspect=innerWidth/innerHeight;eye.fov=camera.fovDeg;eye.updateProjectionMatrix();
     renderer.render(scene,eye);
   }
   return {paint,dispose(){model.userData.shader.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove()}};
 }
 function create(view,course,trip,connection,onChange){
   let replay=null,solid=false,previous=-1,weather='',lost=0,cameraHeight=null,heading,look=null;
   let grade=0,lean=0,frameMs=22,samples=0,scale=1;
   const captures=connection?CapturedRoad.track(connection,trip.line,onChange):{draw(){},dispose(){}};
   for(const layer of ['traffic','transitVehicles'])view.setLayerVisible(layer,false);
   view.setPaused(true);view.setLayerVisible("life",false);view.setEnhancedLook(true);
   view.removeLine('exit');view.removeLine('journey');
   view.addLine('journey',trip.line,{color:'#baff58',widthPx:3,widthM:.24,casing:'#344d24',seeThrough:false,onTop:false,opacity:.84});
   function pose(at,side=0){
     const aim=course.ahead(at,3.4),a=Math.atan2(aim.x,-aim.z);
     const centre=course.smoothGeo(at);
     const point=side?offset(centre,Math.cos(a)*side,-Math.sin(a)*side):centre;
     const bearing=(a/rad+360)%360,level=course.current(at)?.elevated?1:0;
     const road=view.roadHeightAt(point.lng,point.lat,{heading:bearing,level});
     const altitude=road??view.groundDrawnAt(point.lng,point.lat)??view.groundHeightAt(point.lng,point.lat);
     const front=offset(point,Math.sin(a)*3,Math.cos(a)*3);
     const rise=road==null?null:view.roadHeightAt(front.lng,front.lat,{heading:bearing,level});
     // Discard height discontinuities where two levels cross at a flyover.
     const pitch=rise!=null&&Math.abs(rise-road)<.51?Math.atan2(rise-road,3)/rad:0;
     return {position:point,heading:bearing,kind:'vehicle.sedan',altitude,road,pitch};
   }
   function environment(){
     const key=Conditions.key;
     if(weather===key)return;
     weather=key;
     view.setLighting(key==='nightmare'?'night':key==='rush'?'sunset':'day',{easeMs:0});
     view.setWeather(({fog:'fog',monsoon:'rain',nightmare:'storm'})[key]||'fair');
   }
   function draw(s,driver,dt,rival,loading=false){
     const jump=previous<0||Math.abs(previous-s)>24||look!==driver;
     if(jump){cameraHeight=null;lost=0;heading=null}
     look=driver;previous=s;environment();
     const car=pose(s),ghost=rival?pose(rival.s,2.85):null;
     const aim=course.ahead(s+(driver?2:-1.5),driver?6:9);
     const target=Math.atan2(aim.x,-aim.z);
     const diff=target-(heading??target);
     const turn=Math.atan2(Math.sin(diff),Math.cos(diff));
     heading=heading==null||loading?target:heading+turn*(1-Math.exp(-dt/(driver?115:175)));
     const damping=jump||loading?1:1-Math.exp(-dt/220);
     grade+=(car.pitch-grade)*damping;
     lean+=(Math.max(-1.4,Math.min(1.4,-turn*7))-lean)*damping;
     car.pitch=grade;car.roll=lean;
     const bearing=(heading/rad+360)%360;
     const side=driver?0:ghost?1.2:0;
     const behind=driver?-1.7:ghost?10.9:8.9;
     const eye=offset(car.position,side*Math.cos(heading)-behind*Math.sin(heading),-side*Math.sin(heading)-behind*Math.cos(heading));
     const roadBehind=view.roadHeightAt(eye.lng,eye.lat,{heading:bearing,level:course.current(s)?.elevated?1:0});
     const ground=view.groundDrawnAt(eye.lng,eye.lat);
     const base=Math.max(ground,roadBehind??car.altitude,car.altitude-1.1);
     cameraHeight=cameraHeight==null||loading||Math.abs(base-cameraHeight)>3?base:cameraHeight+(base-cameraHeight)*(1-Math.exp(-dt/185));
     const h=driver?1.74:ghost?4.35:3.55;
     const camera={position:{...eye,altitudeM:cameraHeight+h,altitudeRef:'sea'},heading:bearing,pitch:(driver?-4.4:ghost?-14:-12.5)+grade*.72,roll:0,fovDeg:driver?66:57};
     view.setCamera(camera);
     if(driver)view.removeGameVehicle('trainer');
     else view.setGameVehicle({id:'trainer',...car});
     if(ghost&&solid)view.setGameVehicle({id:'prior',...ghost});
     else view.removeGameVehicle('prior');
     // Only change resolution after sustained slow frames, with headroom
     // before raising it again. Avoid reallocations on ordinary camera moves.
     if(!loading&&dt>0&&!jump){
       frameMs+=.12*(dt-frameMs);
       if(++samples>=24){
         const next=frameMs>43?Math.max(.7,scale-.1):frameMs<23?Math.min(1,scale+.1):scale;
         if(Math.abs(next-scale)>.05){scale=next;view.setRenderScale(scale===1?null:scale)}
         samples=0;
       }
     }
     view.step(loading?90:Math.min(dt,100));
     const stats=view.getStats(),detail=view.getStatus().sceneDetail;
     const ready=stats.tilesScene>0&&(car.road!=null||roadBehind!=null||detail==='detailed'||detail==='partial');
     if(!loading){
       if(!ready){lost+=dt;if(lost>4500)throw Error('Road unavailable')}
       else lost=0;
       if(ghost){
         const xy=view.worldToScreen({...ghost.position,altitudeM:ghost.altitude+2.35});
         if(xy.visible&&xy.x>65&&xy.x<innerWidth-65&&xy.y>100&&xy.y<innerHeight*.78)rival.pin=[100*xy.x/innerWidth,100*xy.y/innerHeight];
       }
       captures.draw(car,ghost,camera,driver);
       try{
         if(ghost&&!captures.visible&&!solid)replay??=replayLayer();
         replay?.paint(captures.visible?null:ghost,camera);
       }catch{
         replay?.dispose();replay=null;solid=true;
         if(ghost)view.setGameVehicle({id:'prior',...ghost});
       }
     }
     return ready;
   }
   // Fetch only the next distant practice approach at idle priority. The SDK
   // defers these requests behind the street the driver can currently see.
   let upcoming,preload;
   function prepareTurn(turn,s){
     if(turn==null||upcoming===turn||turn-s<400||navigator.connection?.saveData||!view.prefetch)return;
     upcoming=turn;preload?.abort();
     preload=new AbortController();
     view.prefetch(initial(course,turn-100),{layers:['terrain','scene'],budgetBytes:2200000,
       signal:preload.signal}).catch(()=>{});
   }
   function dispose(){
     preload?.abort();
     replay?.dispose();captures.dispose();
     try{if(scale!==1)view.setRenderScale(null);view.setGameVehicle(null);view.removeLine('journey');view.setWeather('fair');view.setLighting('day',{easeMs:0});view.setEnhancedLook(false)}catch{}
   }
   return {draw,dispose,captures,prepareTurn};
 }
 return {create,acquire,prime,stopWarm,settings,usable,initial};
})();








