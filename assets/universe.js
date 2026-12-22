// Two chase cameras for the decision, then both full Mappls polylines on one clock.
const Universe=(()=>{
 const root=$('#dual'),map=$('#dualMap'),scrub=$('#dualScrub'),toggle=$('#dualPause');
 const sides=[$('#dualA'),$('#dualB')];
 const shot=7200,flight=6500;
 let opts,clock,paused,paths,totals,maxSec,total,previous=-1;
 const time=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 const km=m=>(m/1000).toFixed(2)+' km';
 function start(config){
   opts=config;clock=0;previous=-1;paths=null;total=shot;totals=null;
   root.hidden=false;map.hidden=true;root.classList.remove('mapping');pause(false);
   sides.forEach((el,i)=>{
     const b=i?'b':'a',mine=b===opts.chosen;
     el.classList.toggle('direct',b===opts.answer);
     el.querySelector('small').textContent=mine?'Your pick':'Other road';
     el.querySelector('strong').textContent=opts.name(b);
     el.querySelector('.dualData').textContent='';
   });
   routes(config.comparison);
   $('#dualCaption').textContent='Mappls estimates · '+opts.end;
 }
 function routes(data){
   if(root.hidden||!data?.a||totals)return;
   totals=opts.answer==='a'?[data.a,data.b]:[data.b,data.a];
   total=shot+flight;previous=-1;
   maxSec=Math.max(...totals.map(r=>r.seconds),1);
   const [x,y]=data.a.line[0],scale=Math.cos(y*Math.PI/180);
   const lines=totals.map(r=>r.line.map(([u,v])=>[(u-x)*scale,y-v]));
   const all=lines.flat(),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
   const left=Math.min(...xs),top=Math.min(...ys),width=Math.max(...xs)-left,height=Math.max(...ys)-top;
   const k=Math.min(680/(width||1e-7),410/(height||1e-7));
   const point=([u,v])=>[400+(u-left-width*.5)*k,250+(v-top-height*.5)*k];
   const d=lines.map(line=>'M'+line.map(p=>point(p).map(n=>n.toFixed(2)).join(',')).join('L'));
   const base=d.map(path=>'<path d="'+path+'" stroke="#070c10" stroke-width="17"/><path d="'+path+'" stroke="#414e55" stroke-width="9"/>').join('');
   const traces=d.map((path,i)=>'<path d="'+path+'" class="tripTrace" pathLength="1" stroke="'+(sides[i].classList.contains('direct')?'#c0ff59':'#ff986f')+'" stroke-width="'+(i?5:9)+'" stroke-dasharray="1"/>');
   const pins=[lines[0][0],lines[0].at(-1)].map((p,i)=>{
     const [u,v]=point(p);return '<g transform="translate('+u+' '+v+')"><circle r="12" fill="white" stroke="#111a1f" stroke-width="5"/><text y="'+(v<250?-21:36)+'" text-anchor="middle">'+(i?'Finish':'Start')+'</text></g>';
   });
   $('#dualTrack').innerHTML='<svg viewBox="0 0 800 500" role="img" aria-label="Two Mappls routes, north up" stroke-linecap="round" stroke-linejoin="round" fill="none">'+base+traces.join('')+pins.join('')+
     sides.map((el,i)=>'<g class="tripDot"><circle r="26" opacity=".16" fill="'+(el.classList.contains('direct')?'#c0ff59':'#ff986f')+'"/><circle r="15" fill="'+(el.classList.contains('direct')?'#c0ff59':'#ff986f')+'" stroke="#111a1f" stroke-width="3"/><text text-anchor="middle" y="6">'+(i?'B':'A')+'</text></g>').join('')+'</svg>';
   paths=[...map.querySelectorAll('.tripTrace')].map((line,i)=>({line,dot:map.querySelectorAll('.tripDot')[i],length:line.getTotalLength()}));
 }
 function render(delta){
   if(root.hidden)return;
   if(!paused)clock=Math.min(total,clock+delta);
   const mapping=clock>=shot&&!!totals;
   if(mapping===map.hidden){map.hidden=!mapping;root.classList.toggle('mapping',mapping)}
   if(!mapping){
     const f=Math.min(1,clock/shot),s=opts.start+(opts.split+107-opts.start)*f;
     const lift=Math.min(1,Math.max(0,(f-.84)/.16));
     for(let panel=0;panel<2;panel++){
       const alt=(panel?'b':'a')!==opts.answer;
       TurnDrive.draw(s,false,paused?0:delta,{start:opts.start,other:alt,panel,fly:lift*lift*(3-2*lift)});
     }
   }
   const sim=mapping?maxSec*Math.min(1,(clock-shot)/(flight-660)):0;
   if(mapping)paths.forEach(({line,dot,length},i)=>{
     const progress=Math.min(1,sim/Math.max(1,totals[i].seconds));
     line.style.strokeDashoffset=1-progress;
     const p=line.getPointAtLength(length*progress);
     dot.setAttribute('transform','translate('+(p.x+(i?17:-17))+' '+p.y+')');
   });
   const stamp=mapping?Math.floor(sim): -2;
   if(stamp!==previous){
     previous=stamp;
     sides.forEach((el,i)=>{
       const data=el.querySelector('.dualData'),r=totals?.[i];
       data.textContent=!r?'Simulated drive':!mapping?km(r.distance)+' · '+time(Math.round(r.seconds))+' est.':
        sim>=r.seconds?'Arrived · '+time(Math.round(r.seconds)):time(Math.ceil(r.seconds-sim))+' left';
     });
   }
   $('#dualStep').textContent=mapping?'Route comparison':'Parallel Universe';
   $('#dualTime').textContent=mapping?time(Math.floor(sim))+' elapsed':'3D simulation';
   scrub.value=1000*clock/total;
   return clock>=total&&!paused;
 }
 function pause(value){
   paused=value;toggle.ariaLabel=value?'Resume comparison':'Pause comparison';
   toggle.querySelector('use').setAttribute('href',value?'#play':'#hold');
 }
 toggle.onclick=()=>{pause(!paused);opts.refresh()};
 scrub.oninput=()=>{pause(true);clock=total*Number(scrub.value)/1000;render(0)};
 $('#dualSkip').onclick=()=>opts.done();
 function close(){root.hidden=true;map.hidden=true;paths=totals=opts=null;$('#dualTrack').replaceChildren()}
 return {start,routes,render,close,get paused(){return paused}};
})();
