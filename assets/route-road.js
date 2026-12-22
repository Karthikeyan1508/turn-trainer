// Construct only the neighbourhood currently visible around the car.
// All station values are metres along the decoded route, including on loops.
const RouteRoad=(()=>{
 const T=THREE,V=T.Vector3,up=new V(0,1,0),rad=Math.PI/180;
 const {clamp}=T.MathUtils;
 function indexAt(list,s,get=x=>x){
   let lo=0,hi=list.length;
   while(lo<hi){const mid=(lo+hi)>>1;if(get(list[mid])<=s)lo=mid+1;else hi=mid}
   return Math.max(0,lo-1);
 }
 function course(trip){
   const line=trip.line,xy=[new V()],lengths=[0],indices=[0],stations=[0];
   let length=0;
   for(let i=1;i<line.length;i++){
     const [a,b]=line[indices.at(-1)],[x,y]=line[i];
     if(![x,y,a,b].every(Number.isFinite))throw Error('Invalid route geometry');
     const dx=((x-a+540)%360-180)*111195*Math.cos((y+b)*rad/2),dz=(b-y)*111195;
     if(Math.hypot(dx,dz)>.04){
       xy.push(xy.at(-1).clone().add(new V(dx,0,dz)));indices.push(i);
       length+=Math.hypot(dx,dz);lengths.push(length);
     }
     stations.push(length);
   }
   if(length<1)throw Error('No drivable length');
   const at=(idx,fallback)=>stations[idx]??clamp(fallback*length/trip.metres,0,length);
   let progress=0;
   const steps=trip.steps.map((step,i)=>{
     const m=step.maneuver||{},s=at(step.geometryIndex?.[0],progress);
     progress+=step.distanceM||0;
     const end=at(step.geometryIndex?.[1],progress);
     const elevated=m.structure?.take===true&&/bridge|flyover|elevated/.test(m.structure.kind)||
       step.flags?.some(f=>/^(bridge|flyover|elevated)$/.test(f))&&m.structure?.take!==false;
     const dir=m.modifier||m.type;
     return {s,end,elevated,dir,type:m.type,instruction:m.instruction||step.name,name:step.name||'',i};
   }).sort((a,b)=>a.s-b.s);
   const turns=trip.turns.map((t,i)=>({...t,i,s:at(t.idx,t.at)}));
   const decisions=(trip.scan?.all||trip.turns).map(t=>({...t,s:at(t.idx,t.at)}));
   const actions=steps.filter(t=>t.i&&t.type!=='arrive'&&t.type!=='name_change'&&t.instruction);
   const junctions=actions.filter(t=>['turn','fork','uturn','roundabout','ramp','merge','exit_roundabout'].includes(t.type));
   const spans=[];
   for(const t of steps.filter(t=>t.elevated)){
     const last=spans.at(-1);
     if(last&&t.s<=last.end+12)last.end=Math.max(t.end,last.end);
     else spans.push({s:t.s,end:t.end});
   }
   function height(s){
     if(!spans.length)return 0;
     const span=spans[indexAt(spans,s,t=>t.s)];
     if(s<span.s||s>span.end)return 0;
     const d=Math.min(108,(span.end-span.s)/2);
     if(d<2)return 0;
     return d*.063*T.MathUtils.smoothstep(Math.min(s-span.s,span.end-s),0,d);
   }
   function segment(s){
     const i=Math.min(xy.length-2,indexAt(lengths,s));
     return [i,(s-lengths[i])/(lengths[i+1]-lengths[i])];
   }
   const origin=new V();
   function raw(s){
     const [i,f]=segment(s);
     return xy[i].clone().lerp(xy[i+1],f).sub(origin);
   }
   function geo(s){
     const [i,f]=segment(clamp(s,0,length)),[x,y]=line[indices[i]],[a,b]=line[indices[i+1]];
     return {lat:y+(b-y)*f,lng:x+(a-x)*f};
   }
   // Soften map vertex corners with a short symmetric filter. The position
   // stays within 75 cm of the route and both endpoints are exact.
   function smoothGeo(s){
     const here=geo(s),radius=Math.min(2.7,s,length-s);
     if(radius<.05)return here;
     const a=geo(s-radius),b=geo(s+radius);
     const dx=(a.lng+b.lng-2*here.lng)*.24,dy=(a.lat+b.lat-2*here.lat)*.24;
     const k=Math.min(1,.75/Math.max(.001,111195*Math.hypot(dx*Math.cos(here.lat*rad),dy)));
     return {lng:here.lng+dx*k,lat:here.lat+dy*k};
   }
   // Round graph vertices for wheelbase and yaw, without smoothing the navigation data.
   const cache=new Map();
   function centre(s){
     if(cache.has(s))return cache.get(s);
     const p=raw(s).multiplyScalar(4);
     for(const d of [-1,1])for(let i=1;i<5;i++)p.addScaledVector(raw(s+d*i*2.25),5-i);
     p.multiplyScalar(1/24);p.y=height(s);
     cache.set(s,p);return p;
   }
   function axis(s){
     const n=Math.floor(s);
     return centre(n).clone().lerp(centre(n+1),s-n);
   }
   function ahead(s,d=3){
     const v=axis(s+d).sub(axis(s-d));
     if(v.lengthSq()<.0001)v.copy(axis(s+d)).sub(axis(s));
     if(v.lengthSq()<.0001)v.set(0,0,-1);
     return v.normalize();
   }
   function point(s,x=0,y=0){
     const p=axis(s);
     if(x)p.addScaledVector(ahead(s).cross(up).normalize(),x);
     p.y+=y;return p;
   }
   const leads=[0,23,51,86,139,173,211,248,277,306,335,364];
   function traffic(s){
     const cars=[];
     for(const [i,lead] of leads.entries()){
       const t=s+lead*Conditions.current.flow+(i?Math.sin(lead+s/33)*2:0),lane=i%2?1.82:-1.82;
       const pos=point(t,lane),dir=point(t+1.4,lane).sub(point(t-1.4,lane)).normalize();
       if(dir.dot(ahead(t))<.35)dir.copy(ahead(t));
       const visible=(i<8||Conditions.current.flow<.9)&&cars.every(c=>!c.visible||c.pos.distanceToSquared(pos)>81);
       cars.push({pos,dir,visible});
     }
     return cars;
   }
   // Use the same cross streets for the replay and the meshes below. A wrong
   // choice may have no corresponding road (e.g. a numbered roundabout exit).
   function roadsAt(s){
     const f=ahead(s-10,4).setY(0).normalize(),g=ahead(s+10,4).setY(0).normalize();
     const cross=f.clone().cross(up);
     return [cross,cross.clone().negate(),f].map(v=>v.dot(g)<.74?v:null);
   }
   function ghostPose(ghost,s){
     const sample=d=>point(d,1.82);
     let at=ghost.s,opacity=1,path=sample;
     const miss=ghost.previous;
     if(miss){
       const {turn,choice}=miss,j=turn.s;
       const arm=/right/i.test(choice)?0:/left/i.test(choice)?1:choice==='Straight'?2:-1;
       const joint=junctions.find(v=>Math.abs(v.s-j)<.5);
       if(joint&&arm>=0&&height(joint.s)<.1&&s>j-30&&s<j+25){
         const v=roadsAt(joint.s)[arm];
         if(v){
           const smooth=T.MathUtils.smoothstep;
           // Give the ghost a head start to clear a crossing before the player.
           at=THREE.MathUtils.lerp(at,s+6.5,smooth(s,j-30,j-10));
           const out=raw(joint.s).addScaledVector(v.clone().cross(up),1.82);
           const bend=new T.CubicBezierCurve3(sample(j-9),sample(j-3),out.clone().addScaledVector(v,3),out.clone().addScaledVector(v,9));
           path=d=>d<j-9?sample(d):d>j+9?out.clone().addScaledVector(v,d-j):bend.getPoint((d-j+9)/18);
           opacity=1-smooth(s,j+3,j+10);
           if(s>j+10){path=sample;at=ghost.s;opacity=smooth(s,j+13,j+24)}
         }
       }
     }
     return {pos:path(at),dir:path(at+1).sub(path(at-1)).normalize(),opacity};
   }
   function camera(cam,s,driver,car,rival){
     const yaw=ahead(s,5),fwd=car.dir.clone().lerp(yaw,.28).normalize();
     const back=point(s-9.6,-1.82),eye=car.pos.clone().addScaledVector(fwd,-9.6);
     // Pull in around tight turns so the camera stays over the carriageway.
     const tight=clamp(1-ahead(s-6).dot(fwd),0,1);
     eye.lerp(back,.38+tight*.5);
     if(eye.distanceTo(car.pos)<6)eye.copy(car.pos).addScaledVector(fwd,-6);
     eye.y=Math.max(car.pos.y,eye.y)+3.5+tight*1.6;
     if(driver){
       cam.position.copy(car.pos).addScaledVector(up,1.66);
       const sight=point(s+10,-1.82).sub(car.pos).normalize();
       cam.lookAt(cam.position.clone().addScaledVector(fwd.lerp(sight,.52).normalize(),14).addScaledVector(up,-1.16));
     }else{
       const target=car.pos.clone().addScaledVector(fwd,4.8).addScaledVector(up,1.13);
       if(rival){
         const delta=rival.pos.clone().sub(car.pos).clampLength(0,11);
         const side=ahead(s).cross(up).normalize().multiplyScalar(1.82);
         const gap=delta.lerp(side.clone().multiplyScalar(2),1-rival.opacity);
         const rise=Math.max(0,gap.length()-3.64);
         eye.addScaledVector(gap,.42).addScaledVector(fwd,-2.3-rise*.4).addScaledVector(up,1.55+rise*.53);
         target.addScaledVector(gap,.44).addScaledVector(up,-1.42);
       }
       cam.position.copy(eye);
       cam.lookAt(target);
     }
   }
   const model={tour:true,point,ahead,geo,smoothGeo,raw,origin,length,stations,steps,turns,decisions,actions,junctions,offset:-1,split:-500,
     traffic,camera,ghostPose,roadsAt,
     current:s=>steps[indexAt(steps,s,t=>t.s)],
     next:s=>actions.length?actions[indexAt(actions,s,t=>t.s)+(actions[0].s<=s?1:0)]:null,
     scenery:params=>landscape(model,params),
     clear:(from,to)=>{for(const v of cache.keys())if(v<from||v>to)cache.delete(v)}
   };
   return model;
 }
 function landscape(m,{scene,assets,facade,shopmap,roadMat,curb,concrete,paint,flat,ribbon,texture}){
   const P=m.point;
   const paving=texture(256,512,c=>{
     c.fillStyle='#625c54';c.fillRect(0,0,256,512);
     for(let x=0;x<256;x+=64)for(let y=0;y<512;y+=64){
       const tone=117+(x*13+y*7)%17;
       c.fillStyle='rgb('+tone+','+(tone-5)+','+(tone-11)+')';c.fillRect(x+1,y+1,62,62);
       c.fillStyle='#ebdbc74b';c.fillRect(x+2,y+1,61,1);
     }
     for(let i=0;i<21000;i++){
       c.fillStyle=i%2?'#ffffff16':'#00000025';c.fillRect(Math.random()*256,Math.random()*512,1.6,1.6);
     }
   });
   paving.anisotropy=4;
   const mats={
     paving:paint(0xeeeeee,{map:paving,side:T.DoubleSide}),
     road:roadMat,curb,concrete,
     tree:new T.MeshBasicMaterial({map:assets.tree,side:T.DoubleSide,alphaTest:.47}),
     shop:new T.MeshBasicMaterial({map:shopmap}),
     building:new T.MeshBasicMaterial({map:facade}),
     solid:paint(0xffffff),light:flat(0xffffff),
     
   };
   m.weatherMats=['tree','shop','building'].map(kind=>[mats[kind],kind,mats[kind].color.clone()]);
   const floor=new T.Mesh(new T.PlaneGeometry(2100,2100),paint(0x999c78,{map:assets.road}));
   const uv=floor.geometry.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*145,uv.getY(i)*145);
   floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
   const tiles=new Map(),tileSize=128,box=new T.BoxGeometry(),leaf=new T.PlaneGeometry();
   function remove(key){
     const tile=tiles.get(key);scene.remove(tile);
     tile.traverse(o=>{
       if(o.isInstancedMesh)o.dispose();
       else o.geometry?.dispose();
       if(o.userData.sign){o.material.map.dispose();o.material.dispose()}
     });
     tiles.delete(key);
   }
   m.dispose=()=>{
     for(const key of tiles.keys())remove(key);
     box.dispose();leaf.dispose();
     for(const mat of Object.values(mats))mat.dispose();
     for(const t of [facade,shopmap,curb.map,paving])t.dispose();
   };
   const arrows=new T.BufferGeometry();
   arrows.setAttribute('position',new T.Float32BufferAttribute([
     -.69,0,.24, 0,0,-.67, .69,0,.24, .69,0,.65, 0,0,-.18, -.69,0,.65
   ],3));
   arrows.setIndex([0,1,4,0,4,5,1,2,3,1,3,4]);
   const guidance=new T.InstancedMesh(arrows,new T.MeshBasicMaterial({side:T.DoubleSide,color:0xc0ff59,transparent:true,opacity:.87,depthWrite:false}),6);
   guidance.frustumCulled=false;scene.add(guidance);
   const mark=new T.Object3D();
   function guide(s){
     guidance.visible=!!m.guide;
     if(!m.guide)return;
     let count=0;
     for(let j=0;j<6;j++){
       const t=Math.ceil((s+5)/6)*6+j*6;
       if(t>m.length)break;
       const d=m.ahead(t);
       mark.position.copy(P(t,-1.82,.052));
       mark.rotation.set(Math.asin(d.y),Math.atan2(-d.x,-d.z),0,'YXZ');
       mark.updateMatrix();guidance.setMatrixAt(count++,mark.matrix);
     }
     guidance.count=count;guidance.instanceMatrix.needsUpdate=true;
   }
   let previous,anchor;
   m.update=(s,renderer)=>{
     const here=Math.floor(s/tileSize);
     if(here===previous){guide(s);return}
     if(anchor==null||Math.abs(here-anchor)>=16){
       for(const key of tiles.keys())remove(key);
       m.clear(Infinity,-Infinity);
       const delta=m.raw(s);m.origin.add(delta);anchor=here;
     }
     previous=here;
     guide(s);
     for(const key of tiles.keys())if(key<here-2||key>here+3)remove(key);
     for(let key=here-2;key<=here+3;key++)if(!tiles.has(key))build(key);
     m.clear((here-3)*tileSize,(here+5)*tileSize);
     const p=P(here*tileSize+64);
     floor.position.copy(p).setY(-.52);
     m.sun.target.position.copy(p);m.sun.position.copy(p).add(new V(180,184.5,-180));
     renderer.shadowMap.needsUpdate=true;
   };
   function build(key){
     const start=key*tileSize,end=start+tileSize,tile=new T.Group();
     scene.add(tile);tiles.set(key,tile);
     let seed=((key+41891)*1033+Math.round(m.length*13)>>>0)%2147483646+1;
     const rand=()=>((seed=seed*16807%2147483647)/2147483647);
     const sets={},dummy=new T.Object3D();
     function add(type,p,w,h,d,angle,color){
       dummy.position.copy(p);dummy.scale.set(w,h,d);dummy.rotation.set(0,angle,0);dummy.updateMatrix();
       (sets[type]??=[]).push([dummy.matrix.clone(),new T.Color(color)]);
     }
     const yaw=s=>{const dir=m.ahead(s);return Math.atan2(-dir.x,-dir.z)};
     const dirAt=(s,side)=>yaw(s)-side*Math.PI/2;
     const joints=m.junctions.filter(t=>t.s>=start-250&&t.s<=end+250);
     const close=(s,d)=>joints.some(t=>Math.abs(s-t.s)<d);
     const streets=[];
     
     // Spatial grid keeps shops, lamps and greenery out of hairpins and cross streets.
     const cells=new Map(),keyOf=(x,z)=>x*1000000+z;
     function occupy(p){
       const k=keyOf(Math.floor(p.x/10),Math.floor(p.z/10));
       if(!cells.has(k))cells.set(k,[]);
       cells.get(k).push(p);
     }
     for(let s=start-360;s<=end+410;s+=3)occupy(P(s));
     function safe(p,d){
       const cx=Math.floor(p.x/10),cz=Math.floor(p.z/10),n=Math.ceil(d/10);
       for(let a=cx-n;a<=cx+n;a++)for(let b=cz-n;b<=cz+n;b++){
         const list=cells.get(keyOf(a,b));
         if(list&&list.some(q=>(p.x-q.x)**2+(p.z-q.z)**2<d*d))return false;
       }
       return true;
     }
     for(const t of joints){
       const s=t.s,p=m.raw(s);
       if(P(s).y>.4)continue;
       const arms=m.roadsAt(s).filter(Boolean);
       for(const [i,v] of arms.entries()){
         const normal=v.clone().cross(up);
         const arm=[];
         for(let j=-2;j<=210;j+=4){
           const q=p.clone().addScaledVector(v,j).setY(-.055-i*.032-(t.i%6)*.004);
           arm.push([q.clone().addScaledVector(normal,-4.3),q.clone().addScaledVector(normal,4.3),-4,4,j+10]);
           occupy(q);
         }
         if(s>=start&&s<end)streets.push({arm,v,p,normal});
       }
     }
     for(const {arm,p,v,normal} of streets){
       ribbon(arm,roadMat,tile);
       const a=Math.atan2(-v.x,-v.z);
       for(const side of [-1,1]){
         for(let k=14;k<180;k+=10){
           const local=x=>p.clone().addScaledVector(v,k).addScaledVector(normal,x*side);
           const verge=local(5.1);
           if(safe(verge,4.85)){
             add('solid',verge.setY(-.27),1.55,.64,9.99,a,0x887d70);
             if(k%30===14){
               add('solid',local(5.2).setY(3.68),.14,7.5,.14,a,0x3c494f);
               add('solid',local(4.1).setY(7.4),2.4,.13,.21,a,0x455253);
             }
           }
           const tree=local(12+rand()*4),h=11+rand()*11;
           if(safe(tree,11)){
             add('tree',tree.setY(h*.44),h*1.25,h,1,a+side*.4,0xc7cabb);
             add('tree',local(10).setY(1.1),12,5.1,1,a+side*.68,0x869c72);
           }
           if(k%20===14){
             const building=local(33+rand()*18),height=16+rand()**2*41;
             if(safe(building,21))add('building',building.setY(height*.5-1),21,height,17,a,0xaaa79c);
           }
         }
       }
     }
     const deck=[];
     for(let s=start;s<=end;s++)deck.push([P(s,-4.22),P(s,4.22),-4.22,4.22,0]);
     // Keep UVs continuous within a tile, even across the trip origin.
     for(let j=0;j<deck.length;j++)deck[j][4]=((start%8000+8000)%8000)+j;
     ribbon(deck,roadMat,tile);
     for(const side of [-1,1]){
       let edge=[],walk=[],base=[];
       function finish(){
         if(edge.length>1){
           const attr=ribbon(edge,curb,tile).geometry.attributes.uv;
           for(let j=0;j<attr.count;j++)attr.setXY(j,attr.getY(j),attr.getX(j));
           ribbon(walk,mats.paving,tile);ribbon(base,concrete,tile);
           for(const j of [0,edge.length-1]){
             const [a,b]=edge[j],c=walk[j][1];
             if(a.y<.1)ribbon([[a.clone().setY(-.55),b,0,1,0],[c.clone().setY(-.55),c,0,1,1]],concrete,tile);
           }
         }
         edge=[];walk=[];base=[];
       }
       for(let s=start;s<=end;s++){
         const ground=P(s),rise=clamp(ground.y/1.4,0,1);
         if(!rise&&(close(s,10)||!safe(P(s,side*4.2),3.6))){finish();continue}
         const h=.19+rise*.73;
         const a=P(s,side*4.17),b=P(s,side*4.17,h),c=P(s,side*(6.3-1.83*rise),h);
         edge.push([a,b,0,1,s/2]);walk.push([b,c,0,1,s/4.25]);
         base.push([c,P(s,side*(6.3-1.83*rise),-1.1),0,1,s]);
         if(s<end&&s%8===0)add('light',P(s,side*4.14,h-.05),.08,.05,.18,yaw(s),0xffba51);
       }
       finish();
       for(let s=start+8;s<end;s+=32){
         const angle=yaw(s),x=P(s).y>.15?4.33:5.08;
         if(!safe(P(s,side*x),4.15)||close(s,11))continue;
         const part=(offset,y,w,h,d,c,type='solid')=>add(type,P(s,side*offset,y),w,h,d,angle,c);
         part(x,4,.13,8,.14,0x4a5251);
         part(x,.44,.28,.88,.28,0x252c30);
         part(x-1.13,8,2.33,.09,.112,0x454e4d);
         part(x-2,8,1.23,.16,.4,0x414444);
         part(x-2,7.91,1.12,.052,.31,0xffdfab,'light');
       }
       for(let s=start+4;s<end;s+=8){
         const size=9+rand()*9,x=side*(12+rand()*6),offset=rand()*3;
         const p=P(s+offset,x).setY(size*.43-.48);
         if(safe(p,6+size*.38)&&!(side===-1&&joints.some(t=>s<t.s-19&&s>t.s-41))){
           add('tree',p,size*1.23,size,1,yaw(s)+side*(rand()*.65-.12),new T.Color().setScalar(.57+rand()*.36));
           add('tree',p,size,size,1,yaw(s)+1.56,new T.Color().setScalar(.45+rand()*.35));
         }
         const h=2+rand()*3,q=P(s,side*(8.5+rand()*1.5)).setY(h*.38);
         if(safe(q,7.4)&&!close(s,15))add('tree',q,8.2,h,1,yaw(s)+side*.3,0x839867);
       }
       for(let s=start+(side<0?16:48);s<end;s+=64){
         const p=P(s,side*14).setY(3.13);
         if(safe(p,12)&&!close(s,20)){
           const a=dirAt(s,side);
           add('shop',p,19,7.15,5,a,0xffffff);
           add('solid',p.clone().setY(6.86),19.6,.32,5.45,a,0x977d62);
         }
       }
       for(let s=start+12;s<end;s+=24){
         const p=P(s,side*(31+rand()*47)),h=11+rand()**2*54;
         p.y=h/2-1;
         const a=yaw(s)+rand()*.28,w=14+rand()*10;
         if(safe(p,22)){
           add('building',p,w,h,19,a,new T.Color().setScalar(.55+rand()*.45));
           add('solid',p.clone().setY(h-1),w+.4,.74,19.5,a,0x9c9487);
           add('solid',p.clone().setY(h),w*.48,3,8,a,0x89877d);
         }
       }
     }
     for(let s=start+8;s<end;s+=16){
       const p=P(s),h=p.y;
       if(h>1.25)add('solid',p.setY(h*.5-.5),2.7,h,2.4,yaw(s),0x968e86);
     }
     for(const t of joints){
       if(t.s>=start&&t.s<end&&P(t.s).y<.15){
         const s=t.s-13,a=yaw(s);
         if(m.ahead(s-2).dot(m.ahead(s+2))>.99){
           for(let i=-5;i<=5;i++)add('solid',P(s,i*.69,.026),.34,.018,2.25,a,0xc4c1b1);
         }
       }
       // Road names are taken directly from the outgoing Mappls step.
       const s=t.s-22;
       if(s<start||s>=end||!t.name||!safe(P(s,-5.35),4.6))continue;
       const a=yaw(s);
       add('solid',P(s,-5.35,2.32),.135,4.64,.135,a,0x555f5d);
       const map=texture(768,192,c=>{
         c.fillStyle='#074c42';c.fillRect(0,0,768,192);
         c.strokeStyle='#d2f4de';c.lineWidth=6;c.strokeRect(9,9,750,174);
         c.textAlign='center';c.fillStyle='#f9fffb';c.font='bold 58px Arial';c.fillText(t.name,384,94,697);
         c.font='bold 31px Arial';c.fillStyle='#d2f4de';c.fillText('JUNCTION  AHEAD',384,147);
       });
       const sign=new T.Mesh(new T.BoxGeometry(5,1.25,.116),new T.MeshBasicMaterial({map}));
       sign.position.copy(P(s,-4.46,5.15));sign.rotation.y=a;sign.userData.sign=true;tile.add(sign);
     }
     for(const [type,list] of Object.entries(sets)){
       const inst=new T.InstancedMesh(type==='tree'?leaf:box,mats[type],list.length);
       list.forEach(([matrix,color],i)=>{inst.setMatrixAt(i,matrix);inst.setColorAt(i,color)});
       inst.castShadow=['tree','solid','shop'].includes(type);
       tile.add(inst);
     }
   }
 }
 return {course};
})();

