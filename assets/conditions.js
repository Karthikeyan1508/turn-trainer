// Rain and windshield motion share the rehearsal clock across both views.
function createConditions(){
 const T=THREE, modes={
   clear:{flow:1},rush:{flow:.62,bus:true},fog:{flow:.8,fog:.027,tint:0xb0bdc0},
   monsoon:{flow:.72,rain:.68,fog:.014,tint:0x617889},
   nightmare:{flow:.54,rain:1,bus:true,fog:.017,tint:0x18283d,dark:1}
 };
 let mode='clear',clock=0,env,glass,pen,drops=[],lastSweep=0;
 const mist=new T.Vector3(),weather=new T.Vector2(),origin=new T.Vector3(),aim=new T.Vector3();
 function change(key){
   if(!modes[key]||key===mode)return;
   mode=key;document.documentElement.dataset.conditions=mode;
   document.dispatchEvent(new CustomEvent('conditions',{detail:key}));
 }
 function setup(scene,sky,sun,hemi,materials){
   const pos=[],phase=[];
   for(let i=0;i<8900;i++){
     const a=Math.random()*52,b=Math.random()*19,c=Math.random()*52,t=Math.random();
     for(let k=0;k<2;k++){pos.push(a,b,c);phase.push(t,k)}
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('phase',new T.Float32BufferAttribute(phase,2));
   const mat=new T.ShaderMaterial({
     transparent:true,depthWrite:false,blending:T.AdditiveBlending,
     uniforms:{now:{value:0},night:{value:0}},
     vertexShader:`
       attribute vec2 phase;
       uniform float now;
       varying float strength;
       void main(){
         vec3 span=vec3(52.,19.,52.);
         vec3 fall=vec3(3.+phase.x*2.,-17.-phase.x*8.,2.);
         vec3 p=mod(position+fall*now-cameraPosition+span*.5,span)-span*.5;
         p+=fall*(phase.y-.5)*.021;
         vec4 eye=viewMatrix*vec4(cameraPosition+p,1.);
         gl_Position=projectionMatrix*eye;
         strength=(.09+.28*phase.x)*smoothstep(.8,3.,-eye.z)*(1.-smoothstep(13.,26.,-eye.z))*(.42+.58*phase.y);
       }`,
     fragmentShader:`varying float strength; uniform float night;
       void main(){gl_FragColor=vec4(.69,.83,1.,strength*mix(.68,.46,night));}`
   });
   const shower=new T.LineSegments(g,mat);shower.frustumCulled=false;shower.renderOrder=4;scene.add(shower);
   env={scene,sky,sun,hemi,shower,materials,skyColor:sky.material.color.clone(),sunColor:sun.color.clone(),
     haze:scene.fog.clone(),sunPower:sun.intensity,hemiPower:hemi.intensity,halos:[]};
   scene.traverse(o=>{if(o.isSprite&&!o.userData.brake)env.halos.push(o)});
   glass=document.querySelector('#windscreen');pen=glass.getContext('2d');
   drops=[];lastSweep=0;
 }
 function update(driver,delta,front,split,lift){
   const set=modes[mode], {scene,sky,sun,hemi,shower,materials}=env;
   const dark=set.dark||0,wet=set.rain||0;
   weather.set(wet,dark);
   origin.copy(front.pos);aim.copy(front.dir);
   if(env.mode!==mode){
     env.mode=mode;
     scene.fog.color.copy(env.haze.color);
     if(set.tint)scene.fog.color.setHex(set.tint);
     if(set.tint){
       const {r,g,b}=scene.fog.color;
       mist.set(r,g,b);
     }else mist.set(0,0,0);
     scene.fog.density=set.fog||env.haze.density;
     sky.material.color.copy(env.skyColor);
     if(wet||set.fog)sky.material.color.setHex(dark?0x253865:wet?0x92abbe:0xcfdae4);
     sun.intensity=dark?.32:wet?.56:set.fog?.72:env.sunPower;
     sun.color.copy(env.sunColor);
     if(wet)sun.color.setHex(0xb9d6ff);
     hemi.intensity=dark?.49:wet?1.18:env.hemiPower;
     for(const [mat,kind,original] of materials){
       mat.color.copy(original);
       if(dark)mat.color.multiply(new T.Color(kind==='tree'?0x364458:kind==='shop'?0x9cabc8:0x7187ae));
       else if(wet)mat.color.multiply(new T.Color(0x96abbc));
     }
     for(const halo of env.halos)halo.visible=dark||wet||halo.userData.always;
   }
   scene.fog.density=(set.fog||env.haze.density)*(1-.62*lift);
   shower.visible=!!wet&&lift<.4;
   clock+=Math.min(delta,110)/1000;
   shower.material.uniforms.now.value=clock;
   shower.material.uniforms.night.value=dark;
   shower.geometry.setDrawRange(0,2*Math.round(wet*8900));
   if(split!==1)windshield(driver&&wet&&lift<.1,wet,delta);
 }
 function windshield(on,wet,dt){
   glass.hidden=!on;
   if(!on){drops=[];return}
   const w=Math.min(innerWidth,1500),h=Math.round(w*innerHeight/innerWidth);
   if(glass.width!==w||glass.height!==h){glass.width=w;glass.height=h;drops=[]}
   const c=pen,r=Math.min(w/1.6,h),swing=(1-Math.cos(clock*(wet>.8?5.8:4.3)))*.5;
   const angle=-.09-1.76*swing;
   const arms=[w*.39,w*.79],base=h*1.025;
   c.clearRect(0,0,w,h);
   const count=drops.length?Math.ceil(Math.min(dt,100)*1.8*wet):700;
   for(let j=0;j<count;j++)drops.push({x:Math.random()*w,y:Math.random()*h,r:.6+Math.random()**3*2.7});
   drops=drops.filter(d=>{
     d.y+=dt*.002*d.r*d.r;
     return d.y<h&&!arms.some(x=>{
       const dist=Math.hypot(d.x-x,d.y-base),a=Math.atan2(d.y-base,x-d.x);
       return dist<r*.92&&dist>r*.22&&a>=Math.min(angle,lastSweep)-.07&&a<=Math.max(angle,lastSweep)+.07
     });
   }).slice(-1900);
   lastSweep=angle;
   for(const d of drops){
     c.fillStyle='#0a172741';c.beginPath();c.ellipse(d.x,d.y,d.r,d.r*1.24,.1,0,6.29);c.fill();
     c.fillStyle='#cfe8ff8f';c.fillRect(d.x-d.r*.6,d.y+d.r*.44,d.r,.8);
   }
   for(const x of arms){
     c.save();c.translate(x,base);c.scale(-1,1);c.rotate(angle);
     c.lineCap='round';c.strokeStyle='#080e15';c.lineWidth=6;
     c.beginPath();c.moveTo(0,0);c.lineTo(r*.57,-5);c.stroke();
     c.beginPath();c.moveTo(.22*r,0);c.lineTo(.92*r,0);c.lineWidth=9;c.stroke();
     c.strokeStyle='#414d57';c.lineWidth=1.2;c.stroke();c.restore();
   }
   const hood=c.createLinearGradient(0,h*.925,0,h);hood.addColorStop(0,'#394551');hood.addColorStop(.12,'#101620');hood.addColorStop(1,'#05070b');
   c.fillStyle=hood;c.beginPath();c.moveTo(0,h*.92);c.quadraticCurveTo(w*.55,h*1.01,w,h*.92);c.lineTo(w,h);c.lineTo(0,h);c.fill();
 }
 function roadGlass(driver,dt){
   if(!glass){glass=document.querySelector('#windscreen');pen=glass.getContext('2d')}
   const rain=modes[mode].rain||0;
   clock+=Math.min(dt,100)/1000;
   windshield(driver&&rain>0,rain,Math.min(100,dt));
 }
 return {roadGlass,get key(){return mode},get current(){return modes[mode]},change,setup,update,mist,weather,origin,aim,release(){env=null;drops=[]}};
}
const Conditions=createConditions();

