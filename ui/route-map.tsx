import React,{useEffect,useRef,useState} from 'react'
import {Plus,Minus,Scan,Map,Route,RotateCw} from 'lucide-react'
import {Button} from './components/button'

// React owns the controls. Mappls owns the interactive map inside host.
export function RouteMap({routes,selected=0,pick,turn=-1,onTurn,children}){
 const host=useRef(null),controller=useRef(null)
 const current=useRef(null)
 const [diagram,setDiagram]=useState(false),[state,setState]=useState('loading')
 const [attempt,retry]=useState(0)
 current.current={selected,pick,turn,onTurn}
 const identity=routes[0].line
 useEffect(()=>{
   if(diagram)return
   setState('loading')
   const map=RouteNavigator.preview(host.current,routes,()=>current.current,setState)
   controller.current=map
   return ()=>{map.destroy();controller.current=null}
 },[identity,diagram,attempt])
 useEffect(()=>{controller.current?.refresh()},[selected,turn])
 const ready=!diagram&&state==='ready'
 const failed=!diagram&&state==='failed'
 const text=diagram?'Street map':failed?'Retry map':state==='loading'?'Loading map':'Diagram'
 return <div className="routePanel">
  <div className="routeSketch" hidden={ready}>{children}</div>
  <div ref={host} className="mapSurface" aria-label="Mappls route map" style={{visibility:ready?'visible':'hidden'}}/>
  <Button type="button" variant="ghost" className="mapMode" title={failed?'Map unavailable. Try loading again.':text} onClick={()=>failed?retry(v=>v+1):setDiagram(!diagram)}>
   {diagram?<Map/>:failed?<RotateCw/>:state==='loading'?<i/>:<Route/>}{text}
  </Button>
  {ready&&<div className="mapZoom">
   {[[Plus,'Zoom in','zoomIn'],[Minus,'Zoom out','zoomOut'],[Scan,'Fit route','fit']].map(([Icon,label,action])=>
    <Button key={action} type="button" size="icon" variant="ghost" title={label} aria-label={label} onClick={()=>controller.current?.[action]()}><Icon/></Button>)}
  </div>}
 </div>
}
