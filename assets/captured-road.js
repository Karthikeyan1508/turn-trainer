// Check the actual route, then resolve individual captured 3D Tiles scenes on entry.
const CapturedRoad=(()=>{
 function inside(b,{lng,lat}){return lng>=b[0]&&lng<=b[2]&&lat>=b[1]&&lat<=b[3]}
 function track(connection,line,change){
   const signal=new AbortController(),failed=new Set();
   let list=[],selected=null,layer=null,visible=false,enabled=true;
   let west=180,east=-180,south=90,north=-90;
   for(const [x,y] of line){
     west=Math.min(west,x);east=Math.max(east,x);
     south=Math.min(south,y);north=Math.max(north,y);
   }
   const box=[Math.max(-180,west-.001),Math.max(-90,south-.001),Math.min(180,east+.001),Math.min(90,north+.001)];
   const opts=()=>({signal:AbortSignal.any([signal.signal,AbortSignal.timeout(8500)])});
   const ui=document.createElement('button');
   ui.id='captureSwitch';ui.hidden=true;
   $('#jrStatus').after(ui);
   const status=msg=>{if(!signal.signal.aborted){$('#jrStatus').title=msg;ui.title=msg}};
   status('Checking captured scenes along this route');
   connection.client.immersive.coverage({bbox:box.join(',')},opts()).then(result=>{
     if(signal.signal.aborted)return;
     list=(result.items||[]).filter(item=>item.id&&item.bounds?.length===4&&item.bounds.every(Number.isFinite));
     status(list.length?'Captured scenes found in this region':result.reason==='no_data'?'No photogrammetry published here':'No captured scenes returned');
     change();
   }).catch(()=>status('Could not check photogrammetry coverage'));
   function show(on){
     if(layer)layer.canvas.hidden=!on;
     if(visible!==on){visible=on;queueMicrotask(change)}
   }
   function clear(){
     show(false);layer?.dispose();layer=null;selected=null;ui.hidden=true;
   }
   function fail(item){
     if(item!==selected)return;
     failed.add(item.id);clear();status('Captured tiles unavailable · Mappls World remains on');
   }
   async function load(item,point){
     selected=item;
     try{
       const r=await connection.client.immersive.scene(item.id,opts());
       if(selected!==item)return;
       const scene=r.scene??r.data;
       if(!scene?.tilesetUrl||!inside(scene.bounds||item.bounds,point))throw Error();
       const url=new URL(scene.tilesetUrl,'https://api.mappls.world');
       if(url.protocol!=='https:'||url.username||url.password)throw Error();
       const lib=await import('./photogrammetry.js');
       if(selected!==item)return;
       layer=lib.open(url,point,connection.key,()=>fail(item),change);
       status((scene.name||'Captured scene')+(scene.capturedAt?' · '+scene.capturedAt.slice(0,10):''));
       ui.hidden=false;ui.textContent='Captured 3D';ui.setAttribute('aria-pressed',String(enabled));
     }catch{fail(item)}
   }
   ui.onclick=()=>{enabled=!enabled;ui.setAttribute('aria-pressed',String(enabled));if(!enabled)show(false);change()};
   function draw(car,ghost,camera,driver){
     const item=list.find(m=>!failed.has(m.id)&&inside(m.bounds,car.position));
     if(item!==selected){if(selected)clear();if(item)load(item,car.position)}
     if(!layer||!enabled)return;
     try{show(layer.draw(car,ghost,camera,driver))}catch{fail(item)}
   }
   return {draw,get visible(){return visible},dispose(){signal.abort();clear();ui.remove();$('#jrStatus').title=''}};
 }
 return {track};
})();
