// Local copy of the Mappls Maps GL SDK. Only request it when a trip needs a map.
const RouteNavigator=(()=>{
 const location=([lng,lat])=>({lat,lng});
 function mount(host,trip,drive,init,fail){
   let map,release,disposed=false;
   const container=document.createElement('div');
   container.className='mapViewport';host.append(container);
   function destroy(){
     if(disposed)return;
     disposed=true;clearTimeout(timer);
     try{release?.()}finally{map?.destroy();container.remove()}
   }
   function abort(){if(!disposed){destroy();fail()}}
   const timer=setTimeout(abort,18000);
   async function load(){
     const sdk=await import('./maps/mappls-maps-gl.js');
     if(disposed)return;
     map=new sdk.MapplsMap(container,{apiKey:api.key,apiBase:'https://api.mappls.world',
       style:drive?'nav-night':'night',theme:'dark',center:location(trip.line[0]),zoom:drive?16:13,interactive:true});
     map.on('error',e=>{
       if(['unauthorized','forbidden','style_unavailable','webgl_unavailable'].includes(e.code))queueMicrotask(abort)
     });
     await map.ready();
     if(disposed)return;
     clearTimeout(timer);
     map.resize();
     release=init(map,sdk);
   }
   load().catch(abort);
   return {destroy,abort};
 }
 function fitRoute(map,routes,padding,duration=0){
   const bounds=[180,90,-180,-90];
   for(const r of routes)for(const [x,y] of r.line){
     bounds[0]=Math.min(x,bounds[0]);bounds[1]=Math.min(y,bounds[1]);
     bounds[2]=Math.max(x,bounds[2]);bounds[3]=Math.max(y,bounds[3]);
   }
   map.fitBounds(bounds,{padding,maxZoom:17.8,bearing:0,pitch:0,duration});
 }
 function preview(host,routes,read,setState){
   let map,selected=-1,turn=-1;
   const source=routes.map(r=>r.guidance);
   const fit=(ms=350)=>fitRoute(map,routes,{left:36,right:62,top:49,bottom:37},ms);
   // Keep neighbouring decision points distinguishable in the fit view.
   // Offset only the badge and connect it to the exact coordinate with a leader.
   function pins(){
     if(!map||!read().onTurn||turn<0)return;
     const r=routes[0],w=host.clientWidth,h=host.clientHeight;
     const occupied=[map.project(location(r.line[0])),map.project(location(r.line.at(-1)))];
     r.turns.forEach((t,i)=>{
       const id='turn-'+i,point=location(r.line[t.idx]),p=map.project(point);
       map.removeMarker(id);map.removeShape(id);
       if(p.x<0||p.x>w||p.y<0||p.y>h)return;
       let anchor=point;
       for(let j=0;j<=48;j++){
         const distance=j?38*Math.ceil(j/16):0;
         const angle=j*Math.PI/8-Math.PI/2;
         const x=p.x+distance*Math.cos(angle),y=p.y+distance*Math.sin(angle);
         if(x<19||x>w-19||y<19||y>h-20||x>w-67&&y<142||x<123&&y<58||x<96&&y>h-34)continue;
         if(occupied.some(a=>Math.hypot(a.x-x,a.y-y)<34))continue;
         occupied.push({x,y});
         if(j){
           anchor=map.unproject({x,y});
           map.drawLine(id,[point,anchor],{width:1.8,colour:'#e6f2ff',casing:'#182634',above:true});
         }
         break;
       }
       map.addMarker({id,location:anchor,kind:'numbered',label:String(i+1),
         title:'Turn '+(i+1)+' · '+t.road,colour:i===turn?'#baff51':'#92a9c5',selected:i===turn});
     });
   }
   function refresh(){
     if(!map)return;
     const state=read();
     if(state.selected!==selected){
       selected=state.selected;
       map.selectRoute(source[selected].id);
       if(routes.length>1&&map.setRouteLabels){
         const r=routes[selected];
         map.setRouteLabels([{routeId:r.guidance.id,text:'Route '+(selected+1)+' · '+r.min+' min',
           location:location(r.line[Math.floor(r.line.length*.55)]),tone:'current'}]);
       }
     }
     if(state.onTurn&&turn!==state.turn){
       const initial=turn===-1;
       turn=state.turn;
       pins();
       if(!initial&&turn>=0)focus(turn);
     }
   }
   function focus(i){
     const route=routes[0];
     map.easeTo({center:location(route.line[route.turns[i].idx]),zoom:16.8,duration:470});
   }
   const life=mount(host,routes[0],false,m=>{
     map=m;
     map.showRoutes(source,{selected:source[read().selected].id,fit:false,animate:false});
     map.on('route-click',({routeId})=>{
       const i=source.findIndex(r=>r.id===routeId);
       if(i>=0)read().pick?.(i);
     });
     map.on('marker-click',({id})=>{
       if(!id.startsWith('turn-'))return;
       const i=Number(id.slice(5));
       if(i===turn)focus(i);
       read().onTurn?.(i);
     });
     map.on('moveend',pins);
     fit(0);refresh();setState('ready');
     const resize=new ResizeObserver(()=>{if(map){map.resize();fit(0)}});
     resize.observe(host);
     return ()=>resize.disconnect();
   },()=>{map=null;setState('failed')});
   return {destroy:life.destroy,refresh,fit:()=>fit(),zoomIn:()=>map.zoomIn(),zoomOut:()=>map.zoomOut()};
 }
 function guide(trip,course,redraw){
   const mini=$('#jrMini'),host=$('#jrStreet');
   let map,nav,position=0,prev=-1,stamp=-Infinity,progress=null,follow=true;
   function compact(){
     if(!progress||!follow||mini.classList.contains('expanded'))return;
     // A full-screen chase camera would put the puck below the small inset.
     const full=host.clientWidth>300;
     map.jumpTo({center:progress.location,zoom:full?17.1:16.6,pitch:full?52:30,bearing:progress.bearing,
       padding:{top:Math.round(host.clientHeight*.26),bottom:0,left:0,right:0}});
   }
   function mode(on){
     follow=on;
     $('#jrFollow').setAttribute('aria-pressed',on);
     $('#jrWhole').setAttribute('aria-pressed',!on);
     if(!nav)return;
     const expanded=mini.classList.contains('expanded');
     map.resize();map.setPadding(0);nav.setFollow(on&&expanded);
     if(on){
       if(expanded)nav.recenter();
       nav.seek(position/course.length);compact();
     }
     else fitRoute(map,[trip],{left:48,right:48,top:68,bottom:42},300);
   }
   function update(s,force=false){
     position=s;
     if(!nav)return null;
     const now=performance.now();
     const interval=host.clientWidth>300?46:145;
     if(s===prev||!force&&Math.abs(s-prev)<10&&now-stamp<interval)return progress;
     try{
       // One clock for the sedan, guidance and replay. No second autonomous
       // simulation loop, GPS watch or competing voice during practice questions.
       nav.seek(Math.max(0,Math.min(1,s/course.length)));
       progress=nav.progress;compact();
       prev=s;stamp=now;
       if(progress)mini.dataset.step=String(progress.stepIndex);
     }catch{life.abort()}
     return progress;
   }
   function reset(){
     map=nav=progress=null;
     delete mini.dataset.step;delete mini.dataset.guidance;
     $('#jrFollow').onclick=$('#jrWhole').onclick=null;
   }
   const life=mount(host,trip,true,(m,sdk)=>{
     map=m;
     map.showRoutes([trip.guidance],{fit:false,animate:false});
     nav=new sdk.MapplsNavigation(map,trip.guidance,{simulate:true,useGeolocation:false,voice:false,follow:false});
     nav.start();nav.pause();
     $('#jrFollow').onclick=()=>mode(true);
     $('#jrWhole').onclick=()=>mode(false);
     mini.dataset.guidance='ready';
     update(position,true);mode(follow);
     redraw();
     const resize=new ResizeObserver(()=>{if(nav){map.resize();compact()}});
     resize.observe(host);
     return ()=>{resize.disconnect();nav?.stop()};
   },()=>{reset();redraw()});
   return {update,mode,destroy(){life.destroy();reset()}};
 }
 return {preview,guide};
})();

