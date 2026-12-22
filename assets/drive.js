// Local WebGL rehearsal. Positions are in metres, with -Z along the approach.
function createDrive(surface,Conditions) {
 const T=THREE, V=T.Vector3, up=new V(0,1,0), clamp=T.MathUtils.clamp;
 const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
 let canvas,renderer,scene,cam,sky,model,actors,assets,roadMat,echo;
 const loader=new T.TextureLoader();
 function load(name){
   const t=loader.load(window.offlineTextures?.[name]||'assets/'+name+'.png');
   t.colorSpace=T.SRGBColorSpace;
   t.wrapS=t.wrapT=T.RepeatWrapping;
   return t;
 }
 function prefetch(){
   if(assets)return;
   assets={sky:load('horizon'),tree:load('trees'),road:load('asphalt')};
   assets.road.anisotropy=4;
 }
 // Project a short section of the polyline to its local tangent plane.
 function pathFor(site,line){
   const [x,y]=line[0], scale=111195*Math.cos(y*Math.PI/180);
   const pts=line.map(([a,b])=>new V((a-x)*scale,0,(y-b)*111195));
   const lengths=[0];
   for(let i=1;i<pts.length;i++) lengths.push(lengths[i-1]+pts[i].distanceTo(pts[i-1]));
   const angle=Math.atan2(pts[1].x,-pts[1].z);
   pts.forEach(p=>p.applyAxisAngle(up,angle));
   function raw(s){
     let n=1;
     while(n<pts.length-1 && lengths[n]<s)n++;
     return pts[n-1].clone().lerp(pts[n],(s-lengths[n-1])/(lengths[n]-lengths[n-1]));
   }
   // Filter short steps at road-graph joints, then resample once per metre.
   const split=site.split, high=site.answer==='b', length=Math.min(split+244,Math.floor(lengths.at(-1))-10);
   const offset=high?-1:1;
   const lanes=[[],[]], pad=100;
   for(let s=-pad;s<=length+330;s++){
     const p=new V();
     for(let j=-20;j<=20;j+=4)p.addScaledVector(raw(j+s),1/11);
     const across=raw(s+15).sub(raw(s-15)).cross(up).normalize();
     const other=p.clone().addScaledVector(across,offset*(8.4+32*smooth(split-10,split+149,s)));
     (high?p:other).y=7.8*smooth(split,split+173,s);
     lanes[0].push(p);lanes[1].push(other);
   }
   function axis(s,r=0){
     const a=clamp(pad+s,0,lanes[r].length-1.001),i=Math.floor(a);
     return lanes[r][i].clone().lerp(lanes[r][i+1],a-i);
   }
   function point(s,lateral=0,h=0,r=0){
     const p=axis(s,r);
     if(lateral)p.addScaledVector(axis(s+1,r).sub(axis(s-1,r)).cross(up).normalize(),lateral);
     p.y+=h;
     return p;
   }
   return {point,length,split,offset};
 }
 // There are no merges, overtakes or wraparounds. Every vehicle stays in
 // its own fixed slot. A bounding-circle check guards even malformed bends.
 const fleet=[
   [0,0,0,0xd9e4ed],[22,1,0,0x21604d,'auto'],[54,0,0,0x962822],
   [95,1,0,0xe7e4df],[142,0,0,0x405169],[27,0,1,0xf0ebe2],
   [66,1,1,0x184f66],[114,0,1,0x297458,'auto'],
   [172,1,0,0x517799],[202,0,0,0xffe0ba],[146,1,1,0xbc4931],[186,0,1,0x9baabd]
 ];
 // In a challenge both paths start on the same approach. Complete the
 // simulated lane selection before the concrete splitter begins.
 function player(m,s,choice){
   if(!choice)return m.point(s,m.offset*1.85);
   const d=smooth(choice.start,m.split-9,s);
   const centre=m.point(s,m.offset*4.2);
   return centre.lerp(m.point(s,m.offset*(choice.other?-1:1)*1.85,0,choice.other?1:0),d);
 }
 function positions(m,s,choice){
   if(m.tour)return m.traffic(s);
   const placed=[];
   for(const [lead,lane,branch] of fleet){
     const x=(lane?-1:1)*m.offset*1.85;
     const at=s+lead*Conditions.current.flow+(lead?1.65*Math.sin(lead+s/34):0);
     const sample=t=>lead?m.point(t,x,0,branch):player(m,t,choice);
     const pos=sample(at);
     const dir=sample(at+2).sub(sample(at-2)).normalize();
     const visible=(placed.length<8||Conditions.current.flow<.9)&&placed.every(a=>!a.visible||Math.hypot(pos.x-a.pos.x,pos.z-a.pos.z)>8);
     placed.push({pos,dir,visible});
   }
   return placed;
 }
 function mesh(g,m,parent=scene){
   const obj=new T.Mesh(g,m);parent.add(obj);return obj;
 }
 function flat(color){return new T.MeshBasicMaterial({color})}
 function paint(color,extra={}){
   return new T.MeshLambertMaterial({color,...extra});
 }
 function texture(w,h,draw){
   const c=document.createElement('canvas');c.width=w;c.height=h;
   draw(c.getContext('2d'));
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
   t.wrapS=t.wrapT=T.RepeatWrapping;
   return t;
 }
 function streetMaterial(night,dir){
   const mat=paint(0xffffff,{map:assets.road,side:T.DoubleSide});
   const {split,offset}=model;
   mat.customProgramCacheKey=()=>[split,offset,dir,night].join('/');
   mat.onBeforeCompile=shader=>{
     shader.uniforms.sideDir={value:dir};
     shader.uniforms.dome={value:assets.sky};
     shader.uniforms.sunAmount={value:night?.42:1};
     shader.uniforms.weather={value:Conditions.weather};
     shader.uniforms.carOrigin={value:Conditions.origin};
     shader.uniforms.carAim={value:Conditions.aim};
     shader.uniforms.tail={value:mat.userData.tail};
     shader.vertexShader='varying vec3 roadPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n roadPos=position;');
     shader.fragmentShader='varying vec3 roadPos; uniform sampler2D dome; uniform float sideDir; uniform float sunAmount; uniform vec3 tail[12]; uniform vec2 weather; uniform vec3 carOrigin; uniform vec3 carAim;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
      float x=abs(vMapUv.x), z=vMapUv.y;
      vec2 tile=vMapUv*vec2(.145,.106);
      vec3 grain=texture2D(map,tile).rgb;
      vec3 coarse=texture2D(map,tile*.286).rgb;
      float m=grain.g+coarse.r;
      float inside=step(0.,vMapUv.x*${model.offset.toFixed(1)}*sideDir);
      float border=smoothstep(${(model.split-13).toFixed(1)},${model.split.toFixed(1)},z);
      float edge=smoothstep(3.55,4.2,x)*mix(1.,border,inside);
      float divide=smoothstep(${(model.split-49).toFixed(1)},${(model.split-10).toFixed(1)},z);
      float innerX=vMapUv.x*${model.offset.toFixed(1)}*sideDir;
      float dash=abs(innerX-1.52*(1.-divide));
      float markings=1.-smoothstep(.053,.062+fwidth(x)*.6,min(abs(x-3.75)+inside*(1.-border),mod(z+200.,10.)<3.8?dash:9.));
      diffuseColor.rgb=mix(grain*.49+coarse*.12,vec3(.73,.69,.6)*(m+.57),markings)*(1.-edge*.74);
      `)
      .replace('#include <opaque_fragment>',`
      vec3 view=normalize(roadPos-cameraPosition);
      vec3 ray=reflect(view,vec3(0.,1.,0.));
      ray.xz+=vec2(grain.r-.095,coarse.g-.1)*.45;
      vec2 st=vec2(atan(ray.x,-ray.z)/6.283185+.54,.5+asin(clamp(ray.y,0.,1.))/3.14159);
      vec3 refl=texture2D(dome,st+vec2(0.,.075)).rgb*vec3(.62,.84,1.15);
      float slick=clamp(.54+(coarse.r-grain.b)*2.7,0.,1.);
      float spec=pow(max(0.,1.-abs(ray.x-.52)*2.),12.)*slick;
      outgoingLight+=sunAmount*(1.-weather.x)*(refl*.28*pow(1.-abs(view.y),3.)*slick+vec3(1.,.48,.19)*spec*.91)*(1.-edge)*(1.-markings*.72);
      float wet=weather.x, nightDrive=weather.y;
      vec3 dSky=mix(refl,vec3(.13,.20,.28),.57);
      outgoingLight+=wet*(1.-.91*nightDrive)*dSky*(.12+slick*.37);
      vec2 forward=normalize(carAim.xz);
      vec2 fromCar=roadPos.xz-carOrigin.xz;
      float range=dot(fromCar,forward), across=abs(dot(fromCar,vec2(-forward.y,forward.x)));
      float beam=smoothstep(.9,3.,range)*(1.-smoothstep(9.,47.,range))*
        (1.-smoothstep(1.+max(range,0.)*.13,2.+max(range,0.)*.32,abs(across-.67)));
      float lamp=abs(mod(z+${model.tour?8:0}.0,32.)-16.);
      float pool=(1.-smoothstep(0.,12.,lamp))*(.82+.18*cos(x));
      outgoingLight+=wet*(diffuseColor.rgb+vec3(.023))*(vec3(.83,.93,1.)*beam*2.9+vec3(1.,.64,.28)*pool*1.15);
      float strip=abs(x-1.86+(grain.r-.08)*1.2);
      outgoingLight+=vec3(1.,.57,.16)*wet*pow(max(0.,1.-strip*.83),4.)*pool*slick*.54;
      for(int i=0;i<12;i++){
        vec2 d=roadPos.xz-tail[i].xz;
        float along=dot(d,normalize(cameraPosition.xz-tail[i].xz));
        float lat=abs(length(d-along*normalize(cameraPosition.xz-tail[i].xz))-.62);
        float streak=pow(max(0.,1.-lat*1.35),3.)*max(0.,1.-abs(along-3.)*.15)*step(0.,along);
        outgoingLight+=vec3(.38,.018,.003)*(max(0.,1.-lat*3.)*max(0.,1.-abs(along-2.6)*.38)+streak*wet*2.1)*slick;
      }
      #include <opaque_fragment>`);
   };
   mat.userData.tail=fleet.map(()=>new V());
   return mat;
 }
 function ribbon(samples,mat,parent=scene){
   const g=new T.BufferGeometry(),pos=[],uv=[],idx=[];
   for(const [i,[a,b,u,v,d]] of samples.entries()){
     pos.push(...a.toArray(),...b.toArray());uv.push(u,d,v,d);
     const j=i*2;
     if(i)idx.push(j-2,j-1,j,j,j-1,j+1);
   }
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   g.setIndex(idx);g.computeVertexNormals();
   const obj=mesh(g,mat,parent);obj.receiveShadow=true;return obj;
 }
 function buildCity(site){
   const {point:P,length:L,split:S,offset:sign}=model;
   const night=site.id==='krpuram';
   let seed=4829+S;
   const rand=()=>((seed=seed*16807%2147483647)/2147483647);
   const end=L+240;
   // Batch repeated poles, deck supports, rails, cables and lamp heads.
   const batches=new Map();
   function rod(a,b,r,color,w=r,lit=false){
     const key=lit?'lit':'concrete';
     const dummy=new T.Object3D();
     dummy.position.copy(a).lerp(b,.5);
     const delta=b.clone().sub(a);
     dummy.scale.set(r,delta.length(),w);
     dummy.quaternion.setFromUnitVectors(up,delta.normalize());
     dummy.updateMatrix();
     if(!batches.has(key))batches.set(key,[]);
     batches.get(key).push([dummy.matrix,color]);
   }
   function batch(geo,mat,items,cast=false){
     const inst=new T.InstancedMesh(geo,mat,items.length);
     items.forEach(([matrix,color],i)=>{inst.setMatrixAt(i,matrix);inst.setColorAt(i,new T.Color(color))});
     inst.castShadow=cast;scene.add(inst);
   }
   const stripes=texture(512,128,c=>{
     c.fillStyle='#282824';c.fillRect(0,0,512,128);
     c.fillStyle='#ecaa28';c.fillRect(0,0,256,128);
     for(let i=0;i<11000;i++){
       c.fillStyle=rand()<.5?'#ffffff18':'#00000030';c.fillRect(rand()*512,rand()*128,rand()*4,rand()*3);
     }
     c.fillStyle='#1a130f55';c.fillRect(0,110,512,18);
     c.fillStyle='#fff3';c.fillRect(0,0,512,5);
   });
   stripes.anisotropy=4;
   const curb=paint(0xffffff,{map:stripes,side:T.DoubleSide}), concrete=paint(0x938779,{side:T.DoubleSide});
   roadMat=streetMaterial(night,1);
   const alternate=streetMaterial(night,-1);alternate.userData.tail=roadMat.userData.tail;
   if(!model.tour){
   for(let r=0;r<2;r++){
     const inner=r?-sign:sign, deck=[], outward=-inner;
     const raised=inner===-1;
     for(let s=-60;s<=end;s+=2)deck.push([P(s,-4.2,0,r),P(s,4.2,0,r),-4.2,4.2,s]);
     ribbon(deck,r?alternate:roadMat);
     for(const side of [-1,1]){
       const start=side===inner?S:-60, wall=[],top=[],base=[];
       for(let s=start;s<=end;s+=2){
         const edge=4.18*side,h=raised?.48+.48*smooth(S,S+50,s):.36;
         const a=P(s,edge,0,r),b=P(s,edge-side*.105,h,r),c=P(s,edge+side*.2,h,r);
         wall.push([a,b,0,1,s/2.2]);top.push([b,c,0,1,s/2.2]);
         base.push([c,P(s,edge+side*.2,-1.28,r),0,1,s]);
         if((s-start)%12===0)rod(P(s,edge-.17*side,h-.14,r),P(s,edge-.17*side,h-.04,r),.08,0xffae32,.11,true);
       }
       // Texture follows the wall length.
       for(const list of [wall,top]){
         const g=ribbon(list,curb).geometry,uv=g.attributes.uv;
         for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),uv.getX(i));
       }
       ribbon(base,concrete);
     }
     if(raised){
       for(let s=S+55;s<end;s+=24){
         const a=P(s,0,-1,r),b=a.clone();b.y=-1;rod(a,b,2.7,0xa29b91,2.3);
       }
       ribbon(deck.map(([a,b,u,v,d])=>[a.clone().addScaledVector(up,-1.23),b.clone().addScaledVector(up,-1.23),u,v,d]),concrete);
     }
     for(let s=-16;s<end;s+=32){
       let side=outward;
       if(s>S+25 && raised)side=inner;
       const at=(x,y)=>P(s,side*x,y,r);
       const steel=0x454947;
       rod(at(4.24,0),at(4.24,7.8),.113,steel);
       rod(at(4.24,7.79),at(3.85,8.52),.09,steel);
       rod(at(3.85,8.52),at(2.15,8.94),.087,steel);
       rod(at(2.4,8.91),at(1.37,8.97),.145,steel,.34);
       rod(at(2.27,8.84),at(1.44,8.88),.08,0xffdd9a,.27,true);
       glow(at(1.8,8.87),3.6,0xffb565).userData.always=night;
     }
   }
   const marker=texture(128,256,c=>{
     c.fillStyle='#191b1a';c.fillRect(0,0,128,256);
     c.strokeStyle='#ffbb18';c.lineWidth=40;
     for(const h of [40,148,256]){c.beginPath();c.moveTo(-12,h+65);c.lineTo(64,h);c.lineTo(140,h+65);c.stroke()}
   });
   const signboard=mesh(new T.BoxGeometry(.83,1.68,.16),paint(0xffffff,{map:marker}));
   signboard.position.copy(P(S,sign*4.2,1.12));signboard.lookAt(P(S-7,sign*4.2,1.12));
   if(night){
     const t=S+167;
     for(const side of [-1,1]){
       const p=(s,x,y)=>P(s,side*x,y);
       rod(p(t,4.96,-1),p(t,0,19),1.35,0xded4c3,1.75);
       rod(p(t,0,18),p(t,0,39),1.43,0xe4dfd3,1.76);
       for(let i=1;i<=12;i++)for(const k of [-1,1])
         rod(p(t,0,19+i*1.56),p(t+k*(15+i*5.4),4.42,.98),.068,0xb2afac);
     }
     glow(P(t,0,39),1.5,0xff3514).userData.always=true;
   }
   }
   const facade=texture(512,1024,c=>{
     c.fillStyle='#a39e91';c.fillRect(0,0,512,1024);
     for(let y=0;y<1024;y+=48)for(let x=0;x<512;x+=32){
       c.fillStyle=rand()<.16?'#ffe5a4':('hsl(205 18% '+(18+rand()*23+y*.014)+'%)');
       c.fillRect(x+2,y+4,29,38);c.fillStyle='#14273599';c.fillRect(x,y+2,32,5);
       c.fillStyle='#d4e6ff44';c.fillRect(x+4,y+8,2,32);
     }
   });
   const trees=[],blocks=[],hedges=[],shops=[];
   const shopmap=texture(1024,512,c=>{
     c.fillStyle='#605a50';c.fillRect(0,0,1024,512);
     for(let i=0;i<4;i++){
       let x=256*i;
       c.fillStyle=['#415355','#744c37','#a08568','#907568'][i];c.fillRect(x,0,254,512);
       c.fillStyle='#1c2426';c.fillRect(x+8,20,238,114);c.fillRect(x+8,204,238,295);
       for(let w=0;w<4;w++){
         c.fillStyle=rand()<.6?'#4c6067':'#b8a58c';c.fillRect(x+14+w*58,26,51,97);
         c.fillStyle=rand()<.6?'#6d6656':'#3d3a32';c.fillRect(x+14+w*58,223,51,249);
       }
       c.fillStyle=['#165963','#b5521f','#b39f63','#16528a'][i];c.fillRect(x,142,253,64);
       c.fillStyle='#fff0cb';c.textAlign='center';c.font='bold 29px Arial';c.fillText(['COFFEE','DARSHINI','BAKERY','TRAVELS'][i],x+125,184);
       c.fillStyle='#151b1e';c.fillRect(x,208,256,13);
       for(let j=0;j<72;j++){
         c.fillStyle=['#c6af7e','#d67740','#9c9a85','#efe5b3'][j%4];c.fillRect(x+14+rand()*218,254+rand()*181,rand()*18,rand()*23);
       }
       c.fillStyle='#ffd98a';c.fillRect(x+24,228,195,5);
     }
   });
   if(model.tour){
     alternate.dispose();
     model.scenery({scene,assets,facade,shopmap,roadMat,curb,concrete,paint,flat,ribbon,texture});
     return;
   }
   for(let side of [-1,1]){
     const r=side===sign?1:0;
     for(let s=-25;s<end;s+=5+rand()*6){
       const o=new T.Object3D(),h=9+rand()*12;
       o.position.copy(P(s,side*(12+rand()*8),0,r));o.position.y=h*.45-.76;
       o.scale.set(h*(1.19+rand()*.43),h,1);
       o.lookAt(P(s-18,0,3,r));o.rotateY(rand()*.65-.32);o.updateMatrix();
       trees.push([o.matrix,new T.Color().setScalar((night?.19:.42)+rand()*.65)]);
     }
     // Low foliage on the verge, taller growth behind and below the flyover.
     for(let s=-30;s<end;s+=3.7){
       const hedge=(road,x,height,width)=>{
         const o=new T.Object3D();
         o.position.copy(P(s,x,0,road));o.position.y=-height*.085;
         o.lookAt(new V(...P(s-4,0,0,road).toArray()).setY(o.position.y));
         o.rotateY(rand()*.26-.13);
         o.scale.set(width,height,1);o.updateMatrix();
         hedges.push([o.matrix,new T.Color().setRGB(.23,.32,.19).multiplyScalar(.56+rand()*1.07)]);
       };
       hedge(r,side*(8.2+rand()*1.3),3.1+rand()*2.5,7.5+rand()*2);
       hedge(r,side*(23+rand()*7),11+rand()*12,27);
       if(s>S+45){
         hedge(0,sign*(9.7+rand()*2),3+rand()*5,10);
         if(s>S+75)hedge(0,sign*(14+rand()*4),10+rand()*9,17);
         if(s>S+89)hedge(1,-sign*10,5+rand()*6,11);
       }
     }
     for(let s=side===1?43:8;s<end;s+=90+rand()*39){
       const o=new T.Object3D();
       o.position.copy(P(s,side*15,0,r));o.position.y=3.24;
       o.lookAt(P(s,0,3.24,r).setY(3.24));
       o.scale.set(25,7.8,5);o.updateMatrix();
       shops.push([o.matrix,night?0xffddaf:0xffffff]);
     }
     for(let s=4;s<end;s+=28){
       const o=new T.Object3D(),h=12+rand()**2*(site.id==='domlur'?69:45);
       o.position.copy(P(s,side*(45+rand()*54),0,r));o.position.y=h*.5-1;
       o.scale.set(14+rand()*12,h,16+rand()*7);o.rotation.y=rand()*.45;o.updateMatrix();
       blocks.push([o.matrix,new T.Color().setScalar(.55+rand()*.43)]);
     }
   }
   batch(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:assets.tree,side:T.DoubleSide,alphaTest:.48}),hedges);
   batch(new T.BoxGeometry(),new T.MeshBasicMaterial({map:shopmap}),shops);
   batch(new T.BoxGeometry(),new T.MeshBasicMaterial({map:facade,color:night?0xa6abef:0xffffff}),blocks);
   batch(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:assets.tree,side:T.DoubleSide,alphaTest:.46}),trees,true);
   for(const [k,items] of batches)batch(new T.BoxGeometry(),k==='lit'?flat(0xffffff):paint(0xffffff),items,k!=='lit');
   const floor=mesh(new T.PlaneGeometry(2200,2200),paint(0x91a365,{map:assets.road}));
   const uv=floor.geometry.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*180,uv.getY(i)*180);
   floor.receiveShadow=true;floor.rotation.x=-Math.PI/2;floor.position.y=-.46;
 }
 let halo,shadow;
 function glow(p,size,color,parent=scene){
   const m=new T.SpriteMaterial({map:halo,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
   const sprite=new T.Sprite(m);sprite.position.copy(p);sprite.scale.set(size,size,1);parent.add(sprite);
   sprite.userData.brake=parent!==scene;return sprite;
 }
 function vehicle(color,kind,id){
   const auto=kind==='auto', group=new T.Group();scene.add(group);
   const shell=new T.MeshPhongMaterial({color,specular:0xdddddd,shininess:35});
   const black=paint(0x18191a),silver=paint(0xbcc1c3),glass=new T.MeshPhongMaterial({color:0x253341,specular:0x999999});
   for(const material of [shell,glass]){
     material.customProgramCacheKey=()=>material===glass?'tint':'paint';
     material.onBeforeCompile=shader=>{
       shader.uniforms.dome={value:assets.sky};
       shader.fragmentShader='uniform sampler2D dome;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
         vec3 shiny=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
         vec2 p=vec2(atan(shiny.x,-shiny.z)/6.283185+.54,.5+asin(shiny.y)/3.14159);
         vec3 reflected=texture2D(dome,p).rgb;
         outgoingLight+=reflected*${material===glass?'.38':'.13'}*vec3(.75,.87,1.);
         #include <opaque_fragment>`);
     };
   }
   function box(x,y,z,w,h,d,mat){
     const o=mesh(new T.BoxGeometry(w,h,d),mat,group);o.position.set(x,y,z);return o;
   }
   // Section rings form the sill, beltline, raked windows and roof.
   function hull(sections,mat){
     let pos=[],idx=[];
     for(const [i,[y,w,f,b,rad]] of sections.entries()){
       for(let j=0;j<4;j++){
         let cx=j===0||j===3?w-rad:rad-w,cz=j<2?f+rad:b-rad;
         for(let k=0;k<6;k++){
           const a=(j+k/5)*Math.PI/2;
           pos.push(cx+Math.cos(a)*rad,y,cz-Math.sin(a)*rad);
         }
       }
       if(i)for(let j=0;j<24;j++){
         let u=(i-1)*24+j,v=(i-1)*24+(j+1)%24;
         idx.push(u,v,u+24,v,v+24,u+24);
       }
     }
     let t=(sections.length-1)*24;
     for(let j=1;j<23;j++)idx.push(t,t+j,t+j+1);
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
     mesh(g,mat,group);
   }
   const w=auto?.67:.94,b=auto?1.23:2.16;
   if(auto){
     hull([[.21,.55,-1.12,1.1,.19],[.38,w,-1.28,b,.18],[1.23,w,-1.18,b,.17]],shell);
     hull([[1.23,w,-1.18,b,.17],[1.77,.66,-.94,1.18,.18],[1.91,.56,-.76,1.03,.24]],paint(0xf3b20c));
     box(0,1.49,1.219,.73,.34,.03,glass).rotation.x=-.095;
     for(let i=0;i<5;i++)box(0,.87+i*.048,b+.01,.52,.018,.018,black);
   }else{
     hull([[.18,.8,-1.87,1.96,.3],[.29,.925,-2.12,2.13,.21],[.55,w,-2.21,b,.19],[.79,.932,-2.18,2.14,.23],[.99,.893,-2.08,2.06,.24],[1.04,.868,-1.33,1.7,.2]],shell);
     hull([[1.04,.864,-1.33,1.7,.19],[1.49,.735,-.57,.98,.26],[1.54,.717,-.43,.89,.28]],glass);
     hull([[1.54,.719,-.43,.89,.28],[1.59,.68,-.38,.85,.27],[1.615,.54,-.3,.66,.24]],shell);
     box(0,1.49,1.01,.53,.036,.03,flat(0xff4025));
     box(0,1.038,1.946,1.42,.033,.226,shell);
     box(0,.3,2.138,1.44,.123,.026,black);
     box(0,.726,2.161,1.52,.032,.019,silver);
     box(0,.847,2.14,.134,.084,.039,silver);
     box(0,.847,2.163,.076,.045,.012,black);
     box(0,1.55,.69,.07,.206,.07,black).rotation.x=.54;
     box(0,1.125,1.578,.741,.022,.034,black);
     box(0,1.54,.93,1.29,.048,.14,shell);
     box(0,.45,2.159,1.59,.012,.022,black);
     box(0,.57,2.16,.64,.199,.027,black);
   }
   for(let side of [-1,1]){
     const x=side*(w-.31);
     if(!auto){
       box(side*.697,.77,-2.115,.365,.109,.065,flat(0xfff2c6));
       box(side*.697,.33,b+.002,.226,.048,.03,paint(0x8f1019));
       box(side*.912,.385,.02,.037,.09,3.52,black);
       if(!id){
         const indicator=box(side*.75,.792,b+.026,.211,.045,.021,flat(0xffad2b));
         const shine=glow(new V(side*.75,.792,b+.09),.9,0xff8516,group);
         indicator.visible=shine.visible=false;
         indicator.name=shine.name='signal'+side;
       }
     }
     box(x,.828,b-.039,auto?.14:.48,.156,.109,paint(0x82151a));
     box(x,.872,b+.023,auto?.1:.403,.046,.025,flat(0xff3120));
     box(x+side*.15,.82,b+.024,.055,.094,.01,flat(0xff4814));
     glow(new V(x,.86,b+.07),.65,0xff2f0a,group);
     if(!auto){
       box(side*.802,1.28,.26,.047,.53,.106,black).rotation.z=side*.286;
       box(side*.771,1.28,1.19,.101,.84,.105,shell).rotation.set(-.94,0,side*.2);
       box(side*.977,1.1,-.949,.245,.124,.155,shell);
       for(const z of [-.06,1.09])box(side*.931,.885,z,.019,.03,.177,silver);
     }
     for(const z of [-b*.65,b*.65]){
       const wheel=mesh(new T.CylinderGeometry(.32,.32,.212,24),black,group);
       wheel.rotation.z=Math.PI/2;wheel.position.set(side*(w-.092),.32,z);
       const hub=mesh(new T.CylinderGeometry(.212,.212,.018,20),silver,group);
       hub.rotation.z=Math.PI/2;hub.position.set(side*(w+.019),.32,z);
     }
   }
   const plate=texture(256,64,c=>{
     c.fillStyle=auto?'#ffc730':'#ebeae1';c.fillRect(0,0,256,64);
     c.fillStyle='#1846ab';c.fillRect(0,0,19,64);
     c.fillStyle='#14171b';c.font='bold 35px Arial';c.fillText('KA 03 TT '+(2048+id*317),25,45,224)
   });
   box(0,.57,b+.035,.53,.137,.014,new T.MeshBasicMaterial({map:plate}));
   const shade=mesh(new T.PlaneGeometry(w*3.6,b*3.2),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}),group);
   shade.rotation.x=-Math.PI/2;shade.position.y=.059;
   return group;
 }
 function cityBus(){
   const group=new T.Group();scene.add(group);
   const paintBlue=paint(0x1476ae),trim=paint(0x17232f),body=paint(0xe5ebee);
   const pane=new T.MeshPhongMaterial({color:0x172936,specular:0xa8bec6,shininess:45});
   const lamp=flat(0xff3314);
   function box(x,y,z,w,h,d,mat){
     const o=mesh(new T.BoxGeometry(w,h,d),mat,group);o.position.set(x,y,z);
   }
   box(0,1.78,0,2.37,2.97,8.8,body);box(0,.86,0,2.39,1.06,8.83,paintBlue);
   box(0,1.56,0,2.4,.12,8.85,paintBlue);box(0,3.3,0,2.27,.11,8.67,body);
   box(0,3.43,-.85,1.8,.23,3.6,trim);box(0,.42,4.43,2.36,.22,.1,trim);
   box(0,2.35,4.42,2.11,1.18,.04,pane);
   const board=texture(512,128,c=>{
     c.fillStyle='#0c1417';c.fillRect(0,0,512,128);c.textAlign='center';c.font='bold 66px Arial';
     c.fillStyle='#ffbf43';c.fillText(' 335E   CITY ',256,88);
   });
   box(0,2.72,4.46,1.93,.44,.03,new T.MeshBasicMaterial({map:board}));
   box(0,.72,4.44,.55,.16,.02,flat(0xffb627));
   for(let i=0;i<5;i++)box(0,1.07+i*.077,4.43,1.5,.035,.04,trim);
   for(const side of [-1,1]){
     for(let j=0;j<6;j++)box(side*1.19,2.32,j*1.42-3.55,.035,1.21,1.33,pane);
     for(const z of [-2.86,2.86]){
       const wheel=mesh(new T.CylinderGeometry(.46,.46,.27,24),trim,group);
       wheel.rotation.z=1.57;wheel.position.set(side*1.1,.46,z);
     }
     for(let i=0;i<3;i++)box(side*.99,.72+i*.16,4.45,.18,.11,.03,lamp);
     glow(new V(side*.99,.9,4.5),1.25,0xff421f,group);
   }
   return group;
 }
 let bus;
 function cleanup(){
   if(!scene)return;
   Conditions.release();
   model?.dispose?.();
   const keep=new Set(Object.values(assets));
   scene.traverse(o=>{
     if(o.isInstancedMesh)o.dispose();
     o.geometry?.dispose();
     const mat=o.material;
     if(mat?.map&&!keep.has(mat.map))mat.map.dispose();
     mat?.dispose();o.shadow?.dispose();
   });
 }
 function start(site,line){
   prefetch();
   if(!renderer){
     canvas=surface||document.querySelector('#road');
     renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
     renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
     renderer.shadowMap.autoUpdate=false;
   }
   cleanup();
   scene=new T.Scene();cam=new T.PerspectiveCamera(56,1,.12,1200);
   const night=site.id==='krpuram', morning=site.id==='domlur';
   scene.fog=new T.FogExp2(night?0xad8498:morning?0xf0e1d1:0xe9bd94,night?.0075:.0062);
   const dome=new T.SphereGeometry(950,64,36);
   const uv=dome.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,1.29-uv.getX(i),clamp(.5+(uv.getY(i)-.5)*1.37+(morning?.11:night?.058:.037),0,.99));
   sky=mesh(dome,new T.MeshBasicMaterial({map:assets.sky,side:T.BackSide,fog:false,color:night?0x7d72c6:morning?0xceeeff:0xfff6ed}));
   sky.material.onBeforeCompile=shader=>{
     shader.uniforms.weather={value:Conditions.weather};
     shader.uniforms.mist={value:Conditions.mist};
     shader.fragmentShader='uniform vec3 mist; uniform vec2 weather;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       float low=1.-smoothstep(.48,.604,vMapUv.y);
       outgoingLight=mix(outgoingLight,vec3(${night?'.32,.12,.23':morning?'.81,.82,.85':'.94,.64,.42'}),low*.68*(1.-weather.x));
       outgoingLight=mix(outgoingLight,vec3(.13,.19,.25)*(.34+outgoingLight.g),weather.x*.7*(1.-weather.y));
       outgoingLight=mix(outgoingLight,vec3(.006,.017,.042)+outgoingLight.b*.32*vec3(.3,.52,1.),weather.y);
       float haze=1.-smoothstep(.54,.83,vMapUv.y);
       outgoingLight=mix(outgoingLight,mist,max(.33,haze)*step(.001,mist.b));
       #include <opaque_fragment>`);
   };
   const sun=new T.DirectionalLight(night?0xffad92:0xffebc8,night?1.25:2.48);
   const centre=model=site.course||pathFor(site,line);
   if(model.tour)model.sun=sun;
   sun.target.position.copy(centre.point(centre.length*.5));
   sun.position.copy(sun.target.position).add(new V(80,82,-80));
   sun.castShadow=true;
   Object.assign(sun.shadow.camera,{left:-235,right:235,top:190,bottom:-190,near:.1,far:575});
   sun.position.add(new V(100,102.5,-100));sun.shadow.camera.updateProjectionMatrix();
   const resolution=surface?1024:2048;
   sun.shadow.mapSize.set(resolution,resolution);sun.shadow.bias=-.00014;sun.shadow.normalBias=.075;
   const hemi=new T.HemisphereLight(night?0xadc1fc:0xe5efff,0xb69880,night?.92:1.58);
   scene.add(sun,sun.target,hemi);
   halo=texture(96,96,c=>{
     const g=c.createRadialGradient(48,48,0,48,48,48);
     g.addColorStop(0,'#fff');g.addColorStop(.09,'#ffffffa1');g.addColorStop(.3,'#ffffff3b');g.addColorStop(1,'#ffffff00');
     c.fillStyle=g;c.fillRect(0,0,96,96);
   });
   shadow=texture(128,128,c=>{
     const g=c.createRadialGradient(64,64,0,64,64,64);
     g.addColorStop(0,'#000');g.addColorStop(.55,'#000c');g.addColorStop(1,'#0000');
     c.fillStyle=g;c.fillRect(0,0,128,128);
   });
   buildCity(site);actors=fleet.map((a,i)=>vehicle(a[3],a[4],i));bus=cityBus();echo=null;
   const mats=model.weatherMats||[];
   scene.traverse(o=>{
     if(o.isInstancedMesh&&o.material?.map&&o.material.isMeshBasicMaterial){
       const m=o.material;mats.push([m,m.map===assets.tree?'tree':m.map.image.width===1024?'shop':'building',m.color.clone()]);
     }
   });
   Conditions.setup(scene,sky,sun,hemi,mats);
   traces=model.tour?[]:[0,1].map(r=>{
     const colour=r?0xff794b:0xc0ff59, items=[];
     for(const [width,opacity] of [[1.58,.28],[.56,.94]]){
       const rows=[];
       for(let s=site.split-10;s<site.split+142;s++){
         const x=model.offset*(r?-1:1)*1.85;
         rows.push([model.point(s,x-width/2,.088,r),model.point(s,x+width/2,.088,r),0,1,s]);
       }
       const mat=new T.MeshBasicMaterial({color:colour,side:T.DoubleSide,transparent:true,depthWrite:false});
       const line=ribbon(rows,mat);
       line.renderOrder=width>1?2:3;
       items.push({line,opacity});
     }
     return items;
   });
   renderer.shadowMap.needsUpdate=true;
   return model.length;
 }
 let lastSize='',treesReady=false,slow=0,scale=1,traces;
 function draw(s,driver,delta=0,choice=null){
   const innerWidth=surface?Math.max(1,surface.clientWidth):window.innerWidth;
   const innerHeight=surface?Math.max(1,surface.clientHeight):window.innerHeight;
   // Preserve sharp paused frames and reduce fill cost on slower GPUs.
   const panel=choice?.panel, split=panel!=null, stacked=innerHeight>innerWidth;
   if(delta>0&&panel!==1){
     slow=delta>51?slow+1:Math.max(0,slow-1);
     if(slow>=6){scale=Math.max(.7,scale*.82);slow=0}
   }
   const quality=delta>0?scale:1;
   const size=innerWidth+'x'+innerHeight+'@'+quality;
   if(size!==lastSize){
     renderer.setPixelRatio(quality*Math.min(devicePixelRatio,1.55,Math.sqrt(2200000/innerWidth/innerHeight)));
     renderer.setSize(innerWidth,innerHeight,false);lastSize=size;
   }
   if(!treesReady&&assets.tree.image){treesReady=true;renderer.shadowMap.needsUpdate=true}
   if(model.tour)model.update(s,renderer);
   const pos=positions(model,s,choice);
   const signal=choice&&!choice.lift&&s>choice.start+1&&s<model.split+8&&Math.floor((s-choice.start)/7)%2===0
     ?model.offset*(choice.other?1:-1):0;
   for(const part of actors[0].children)if(part.name.startsWith('signal'))part.visible=part.name==='signal'+signal;
   Conditions.update(driver,panel===1?0:delta,pos[0],panel,choice?.lift||0);
   bus.visible=false;
   actors.forEach((car,i)=>{
     const p=pos[i];car.visible=p.visible&&(i>0||!driver);
     const large=i===3&&Conditions.current.bus;
     if(large){bus.visible=car.visible;car.visible=false;car=bus}
     car.position.copy(p.pos);
     if(model.tour)car.rotation.set(Math.asin(clamp(p.dir.y,-1,1)),Math.atan2(-p.dir.x,-p.dir.z),0,'YXZ');
     else car.quaternion.setFromUnitVectors(new V(0,0,-1),p.dir);
     const tail=roadMat.userData.tail[i];
     if(car.visible)tail.copy(p.pos).addScaledVector(p.dir,large?-4.4:-2);else tail.set(3000,0,3000);
   });
   if(echo)echo.visible=false;
   const ghost=model.tour?model.rival:choice?.ghost;
   const pose=ghost&&model.tour?model.ghostPose(ghost,s):null;
   if(ghost){
     if(!echo){
       echo=replayModel();scene.add(echo);
     }
     // Offset the replay into the neighbouring lane while the paths coincide.
     const sample=t=>{
       const p=player(model,t,ghost);
       const dx=ghost.other?model.offset:-model.offset;
       const side=model.point(t,1).sub(model.point(t));
       const d=smooth(ghost.start,model.split-9,t);
       const separation=ghost.other===choice.other ? 3.7 : 0;
       return p.addScaledVector(side,dx*(3.15+(separation-3.15)*d));
     };
     const centre=pose?.pos||sample(ghost.s),dir=pose?.dir||sample(ghost.s+1).sub(sample(ghost.s-1)).normalize();
     echo.position.copy(centre);echo.quaternion.setFromUnitVectors(new V(0,0,-1),dir);
     let opacity=pose?.opacity??1;
     pos.forEach((a,i)=>{
       if(!a.visible)return;
       const d=centre.distanceTo(a.pos),min=i===0?2.6:i===3&&Conditions.current.bus?7:4.9;
       opacity=Math.min(opacity,pose?smooth(min,min+.9,d):Number(d>min));
     });
     echo.userData.shader.uniforms.alpha.value=opacity;
     echo.visible=opacity>.03;
   }
   const x=model.offset*1.85;
   const w=split&&!stacked?innerWidth/2:innerWidth,h=split&&stacked?innerHeight/2:innerHeight;
   const left=split&&!stacked?panel*w:0,bottom=split&&stacked?(1-panel)*h:0;
   renderer.setScissorTest(split);
   renderer.setViewport(left,bottom,w,h);renderer.setScissor(left,bottom,w,h);
   cam.aspect=w/h;cam.fov=cam.aspect<1?67:driver?59:54;
   // Shift the optical centre to keep both roads clear of the results panel.
   const wide=innerWidth>=1060&&innerHeight>=580;
   const short=innerHeight<=515&&innerWidth>innerHeight;
   const shift=(choice?.lift||0)*(wide?Math.min(228,innerWidth*.16):short?Math.min(176,innerWidth*.26):0);
   if(shift)cam.setViewOffset(innerWidth,innerHeight,shift,0,innerWidth,innerHeight);
   else if(cam.view?.enabled)cam.clearViewOffset();
   cam.updateProjectionMatrix();
   cam.position.copy(model.point(s-(driver?0:9.15),x,driver?1.64:3.12));
   cam.lookAt(model.point(s+(driver?18:8),x,driver?.62:.26));
   if(model.tour)model.camera(cam,s,driver,pos[0],pose);
   const lift=choice?.lift||0;
   for(const branch of traces)for(const {line,opacity} of branch){
     line.visible=lift>0;
     line.material.opacity=opacity*smooth(.04,.62,lift);
   }
   if(choice){
     const chase=player(model,s-(driver?0:10),choice).addScaledVector(up,driver?1.63:3.55);
     const target=player(model,s+(driver?17:11),choice).addScaledVector(up,driver?.42:.48);
     if(ghost&&!driver){
       const centre=player(model,s,choice),gap=echo.position.clone().sub(centre);
       chase.addScaledVector(gap,.45);target.addScaledVector(gap,.45);
       const extra=Math.min(19,gap.length()*.65);
       chase.y+=1.1+extra;chase.addScaledVector(pos[0].dir,-2-extra*.63);
       target.y-=1.65;
     }
     // Rise above the split on a curved boom, framing both branches together.
     const centre=t=>model.point(t).lerp(model.point(t,0,0,1),.5);
     const eye=centre(model.split-45).addScaledVector(up,innerWidth>innerHeight?39:48);
     const aim=centre(model.split+2);
     if(split){
       const fly=choice.fly||0;
       cam.position.copy(chase).addScaledVector(up,fly*57);
       cam.lookAt(target.lerp(player(model,s+2,choice),fly));
     }else{
       cam.position.copy(chase).lerp(eye,lift);
       cam.position.y+=Math.sin(lift*Math.PI)*6;
       cam.lookAt(target.lerp(aim,lift));
     }
   }
   sky.position.copy(cam.position);
   renderer.render(scene,cam);
   if(pose&&echo.visible&&!driver){
     const v=echo.position.clone().addScaledVector(up,2.1).project(cam);
     if(Math.abs(v.x)<.85&&v.z<1&&v.y>-.46&&v.y<.45)ghost.pin=[(1+v.x)*50,(1-v.y)*50];
   }
   if(split)return;
   if(choice){
     const project=p=>{
       const v=p.project(cam);
       return [(1+v.x)*50,(1-v.y)*50];
     };
     if(ghost&&echo.visible)ghost.pin=project(echo.position.clone().addScaledVector(up,2.18));
     return [project(pos[0].pos.clone().addScaledVector(up,2.1)),
       ...[0,1].map(r=>project(model.point(model.split+87,0,1.3,r))),
       ...[-1,1].map(side=>project(model.point(s+11,model.offset*4.2+side*(innerWidth<innerHeight?3.1:5),.15)))];
   }
 }
 function release(){if(model?.tour){cleanup();model=scene=actors=roadMat=sky=cam=bus=null}}
 function destroy(){
   release();
   if(surface){
     Object.values(assets||{}).forEach(t=>t.dispose());
     renderer?.dispose();renderer?.forceContextLoss();
   }
 }
 function replayModel(){
       const echo=actors[0].clone();
       const material=new T.ShaderMaterial({
         uniforms:{alpha:{value:1}},
         transparent:true,depthWrite:true,side:T.FrontSide,
         vertexShader:`varying vec3 n,v;void main(){
           vec4 p=modelViewMatrix*vec4(position,1.);
           n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;
         }`,
         fragmentShader:`uniform float alpha;varying vec3 n,v;void main(){
           float rim=pow(1.-abs(dot(normalize(v),normalize(n))),2.);
           float beam=.09*smoothstep(.45,.5,fract(gl_FragCoord.y*.26));
           gl_FragColor=vec4(mix(vec3(.06,.61,1.),vec3(.82,1.,1.),rim),alpha*(.43+beam+rim*.5));
         }`
       });
       echo.traverse(o=>{
         if(o.isSprite||o.geometry?.type==='PlaneGeometry')o.visible=false;
         if(o.isMesh){o.material=material;o.castShadow=false;o.renderOrder=5}
       });
       echo.userData.shader=material;return echo;
 }
 return {start,draw,prefetch,pathFor,positions,release,destroy,replayModel,vehicleModel:()=>actors[0]};
}
const TurnDrive=createDrive(null,Conditions);



