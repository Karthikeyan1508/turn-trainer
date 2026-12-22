// Lazy support for georeferenced Mappls 3D Tiles. Anchor local axes to east, up, south.
import * as T from 'three'
import {TilesRenderer} from '3d-tiles-renderer/three'
const rad=Math.PI/180
export function open(url,center,key,fail,update){
 const tiles=new TilesRenderer(url.href),scene=new T.Scene(),eye=new T.PerspectiveCamera(57,1,.12,5500)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 const canvas=renderer.domElement
 canvas.className='capturedScene';canvas.hidden=true
 const anchor=new T.Matrix4().makeRotationX(-Math.PI/2).multiply(tiles.ellipsoid.getEastNorthUpFrame(center.lat*rad,center.lng*rad,0,new T.Matrix4()).invert())
 const local=(position,h)=>tiles.ellipsoid.getCartographicToPosition(position.lat*rad,position.lng*rad,h,new T.Vector3()).applyMatrix4(anchor)
 tiles.group.matrixAutoUpdate=false;tiles.group.matrix.copy(anchor);tiles.group.matrixWorldNeedsUpdate=true
 tiles.registerPlugin({name:'MapplsAuthentication',fetchData(uri,options){
   const target=new URL(uri,url)
   if(target.protocol!=='https:')return Promise.reject(new Error('Invalid tile address'))
   const headers=new Headers(options.headers)
   if(target.origin==='https://api.mappls.world')headers.set('X-Mappls-Key',key)
   return fetch(target,{...options,credentials:'omit',headers,redirect:'error'})
 }})
 let disposed=false,refresh=0
 function queue(){if(!disposed&&!refresh)refresh=requestAnimationFrame(()=>{refresh=0;if(!disposed)update()})}
 tiles.addEventListener('load-error',e=>{if(!disposed&&!e.tile)queueMicrotask(fail)})
 tiles.addEventListener('needs-update',queue)
 tiles.addEventListener('load-model',queue)
 tiles.setCamera(eye);tiles.errorTarget=5
 scene.add(tiles.group,new T.HemisphereLight(0xfff8ec,0x7a8992,1.55))
 const sun=new T.DirectionalLight(0xffeed2,2.15);sun.position.set(30,75,20);scene.add(sun)
 const sedan=new T.Group(),prior=new T.Group()
 const ghostMaterial=new T.MeshBasicMaterial({color:0x6ad1ff,transparent:true,opacity:.46,depthWrite:false})
 const source=TurnDrive.vehicleModel()
 source.traverse(m=>{
   if(!m.isMesh||m.material.transparent||!m.visible||!m.geometry.attributes.position)return
   const geo=new T.BufferGeometry()
   for(const attr of ['position','normal'])if(m.geometry.attributes[attr])geo.setAttribute(attr,new T.BufferAttribute(m.geometry.attributes[attr].array,3))
   if(m.geometry.index)geo.setIndex(new T.BufferAttribute(m.geometry.index.array,1))
   const mat=new T.MeshPhongMaterial({color:m.material.color?.getHex()??0x87949c,shininess:46})
   const part=new T.Mesh(geo,mat)
   part.position.copy(m.position);part.quaternion.copy(m.quaternion);part.scale.copy(m.scale);sedan.add(part)
   const echo=part.clone();echo.material=ghostMaterial;prior.add(echo)
 })
 scene.add(sedan,prior)
 document.querySelector('#world').append(canvas)
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),.01,14)
 function place(body,pose){
   body.position.copy(local(pose.position,pose.altitude))
   ray.ray.origin.copy(body.position);ray.ray.origin.y+=7
   const hits=ray.intersectObject(tiles.group,true)
   if(!hits.length)return false
   const hit=hits.reduce((a,b)=>Math.abs(a.distance-7)<Math.abs(b.distance-7)?a:b)
   body.position.y=hit.point.y+.055
   body.rotation.y=-pose.heading*rad
   return true
 }
 let width=0,height=0
 function draw(car,ghost,camera,driver){
   if(disposed||renderer.getContext().isContextLost())throw Error('3D scene lost')
   if(width!==innerWidth||height!==innerHeight){
     width=innerWidth;height=innerHeight
     renderer.setSize(width,height,false)
     tiles.setResolutionFromRenderer(eye,renderer)
   }
   eye.position.copy(local(camera.position,camera.position.altitudeM))
   eye.aspect=width/height;eye.fov=camera.fovDeg;eye.updateProjectionMatrix()
   eye.rotation.set(camera.pitch*rad,-camera.heading*rad,0,'YXZ')
   eye.updateMatrixWorld();tiles.group.updateMatrixWorld(true);tiles.update()
   if(!tiles.visibleTiles.size||!place(sedan,car))return false
   sedan.visible=!driver
   prior.visible=!!ghost&&place(prior,ghost)
   if(ghost&&!prior.visible)return false
   eye.position.y+=sedan.position.y-local(car.position,car.altitude).y
   renderer.render(scene,eye);return true
 }
 function dispose(){
   disposed=true;cancelAnimationFrame(refresh);tiles.dispose()
   sedan.children.forEach(p=>{p.geometry.dispose();p.material.dispose()});ghostMaterial.dispose()
   renderer.dispose();renderer.forceContextLoss();canvas.remove()
 }
 return {canvas,draw,dispose}
}
