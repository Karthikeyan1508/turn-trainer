// Record the station along a route, never a list of GPS fixes or street names.
// A changed path or a different set of quiz options gets a separate recording.
const TripGhost=(()=>{
 const storage='turn-trainer.route-ghosts.v1', keys=new WeakMap();
 let history=[];
 try{
   const items=JSON.parse(localStorage.getItem(storage));
   if(Array.isArray(items))history=items.slice(0,12).filter(r=>r&&typeof r.id==='string'&&
     Array.isArray(r.picks)&&Array.isArray(r.track)&&r.track.length>0&&r.track.length<=4096&&
     r.track.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))&&
     r.picks.every(p=>p&&Number.isFinite(p.ms)&&Number.isInteger(p.answer)));
 }catch{}
 function key(trip){
   if(keys.has(trip.line))return keys.get(trip.line);
   let a=2166136261,b=5381;
   function feed(x){a=Math.imul(a^x,16777619);b=(Math.imul(b,33)^x)>>>0}
   for(const [x,y] of trip.line){feed(Math.round(x*1e6));feed(Math.round(y*1e6))}
   for(const t of trip.turns){
     feed(t.idx);feed(t.correct);
     for(const c of t.choices.join('|'))feed(c.charCodeAt(0));
   }
   const id=[trip.line.length,a>>>0,b].join('-');
   keys.set(trip.line,id);return id;
 }
 function save(id,data){
   history=history.filter(r=>r.id!==id);
   if(data)history.unshift(data);
   history=history.slice(0,12);
   try{localStorage.setItem(storage,JSON.stringify(history));return true}catch{return false}
 }
 function get(trip){return history.find(r=>r.id===key(trip)&&r.picks.length===trip.turns.length)}
 const precision=ms=>Math.round(ms/10)*10;
 const fmt=ms=>(precision(ms)/1000).toFixed(2)+' s';
 const average=r=>r.picks.reduce((n,p)=>n+p.ms,0)/r.picks.length;
 const score=r=>r.picks.filter(p=>p.ok).length;
 const change=dt=>Math.abs(dt)<5?'Same time':fmt(Math.abs(dt))+(dt<0?' faster':' slower');
 function begin(trip,course,start,focus){
   const id=key(trip),prior=get(trip),picks=[],track=[[0,start,1]];
   let ms=0,period=260,delay=0,tick=null,open=false,advance=0,offset=0,anchor=0,finished=false;
   const rec={id,picks,track,focus};
   const points=prior?.track;
   // Re-align the two runs on jumps. Gaps in the prior recording are never
   // interpolated as high-speed driving through a skipped stretch of road.
   function align(at){
     if(!points)return;
     let i=points.findIndex(p=>p[1]>=at);
     if(i===-1)i=points.length-1;
     const p=points[i],q=points[i-1];
     const f=q&&!p[2]&&p[1]>q[1]?(at-q[1])/(p[1]-q[1]):1;
     offset=p[0]-(1-f)*(p[0]-(q?.[0]??0))-ms;
     anchor=i;advance=0;
   }
   align(start);
   function sample(at,jump=false){
     const last=track.at(-1);
     if(jump||last[1]!==at)track.push([Math.round(ms),Math.round(at*100)/100,Number(jump)]);
     if(track.length>3072){
       period*=2;
       const keep=track.filter((p,i)=>i%2===0||p[2]||track[i+1]?.[2]||i===track.length-1);
       track.splice(0,track.length,...keep);
     }
   }
   function move(at){sample(at,true);align(at)}
   function step(at,dt){
     ms+=dt;
     if(ms-track.at(-1)[0]>=period)sample(at);
     if(!prior||!dt)return;
     const clock=ms+offset;
     while(anchor<points.length-1&&points[anchor][0]<clock)anchor++;
     const p=points[anchor],q=points[anchor-1];
     let lead=0;
     if(q&&!p[2]&&p[0]>q[0]&&clock<=p[0]){
       const t=Math.max(0,(clock-q[0])/(p[0]-q[0]));
       lead=q[1]+(p[1]-q[1])*t-at;
     }else if(clock>p[0]&&p[1]>=course.length-.2)lead=p[1]-at;
     if(picks.length){
       const diff=picks.reduce((v,p,i)=>v+p.ms-prior.picks[i].ms,0);
       lead+=Math.tanh(diff/1600)*3;
     }
     advance+=(Math.max(-2,Math.min(4.8,lead))-advance)*(1-Math.exp(-dt/400));
   }
   function timing(on){
     const now=performance.now();
     if(tick!==null)delay+=now-tick;
     tick=on&&open?now:null;
   }
   function ask(at){sample(at);open=true;delay=0;timing(!document.hidden)}
   function answer(t,i){
     timing(false);open=false;
     const p={answer:i,ms:Math.round(delay),ok:i===t.correct};picks.push(p);
     const old=prior?.picks[t.i];
     return old?(old.ok?'Previously correct':'Previous miss')+' · '+t.choices[old.answer]+' · '+change(precision(p.ms)-precision(old.ms)):
       'Recorded · '+fmt(p.ms)+' · '+(p.ok?'Correct':'Missed');
   }
   function ghost(at,last){
     if(!prior)return null;
     let previous=null;
     if(last){
       const t=last[0],old=prior.picks[t.i];
       if(old&&!old.ok&&at<=t.s+25)previous={turn:t,choice:t.choices[old.answer]};
     }
     return {s:Math.max(0,Math.min(course.length,at+advance)),previous};
   }
   function end(at){
     if(finished)return;
     finished=true;sample(at);rec.ms=Math.round(ms);
     const complete=picks.length===trip.turns.length;
     const saved=complete&&save(id,rec);
     const root=$('#tripComparison');root.replaceChildren();
     function row(label,before,now){
       const item=document.createElement('div');
       for(const text of [label,before,now]){const el=document.createElement('span');el.textContent=text;item.append(el)}
       root.append(item);
     }
     row(!complete?'Incomplete run':!saved?'Tab only':prior?'Ghost updated':'First run saved','Ghost','You');
     if(picks.length){
       row('Correct',prior?score(prior)+' / '+prior.picks.length:'—',score(rec)+' / '+picks.length);
       row('Avg. decision',prior?fmt(average(prior)):'—',fmt(average(rec)));
       if(prior)row('Misses corrected','',picks.filter((p,i)=>p.ok&&!prior.picks[i].ok).length);
     }else row('Playback time',prior?fmt(prior.ms):'—',fmt(rec.ms));
     if(prior&&complete){
       const note=document.createElement('b');
       const diff=picks.length?precision(average(rec))-precision(average(prior)):precision(rec.ms)-precision(prior.ms);
       note.textContent=change(diff)+(picks.length?' per decision':' in playback');
       if(diff>0)note.classList.add('slower');
       root.append(note);
     }
     if(picks.length){
       const detail=document.createElement('details'),label=document.createElement('summary');
       label.textContent='Review each turn';detail.append(label);
       for(const [i,p] of picks.entries()){
         const line=document.createElement('div'),t=trip.turns[i];
         const road=document.createElement('span');
         road.textContent=(i+1)+'. '+t.road;road.title=t.road;
         line.append(road);
         for(const result of [prior?.picks[i],p]){
           const cell=document.createElement('span');
           if(result){
             cell.textContent=(result.ok?'✓ ':'× ')+fmt(result.ms);
             cell.className=result.ok?'won':'missed';
             cell.title=t.choices[result.answer];
           }else cell.textContent='—';
           line.append(cell);
         }
         detail.append(line);
       }
       root.append(detail);
     }
   }
   return {prior,step,move,ask,timing,answer,ghost,end,
     get clock(){return delay+(tick===null?0:performance.now()-tick)},
     get count(){return picks.length}};
 }
 return {begin,key,get,fmt,score,remove:trip=>save(key(trip),null)};
})();
