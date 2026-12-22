import React,{useState,useEffect,useRef} from 'react'
import {ArrowRight,ArrowLeft,Check,Play,Pause,Route,SlidersHorizontal,Columns2,RotateCcw,Compass,Clock3,ChevronRight,Milestone,Flag,MapPin,ScanLine,AudioLines} from 'lucide-react'
import {Button} from './components/button'
import {RouteGhost} from './trip-ghost'
import {RouteMap} from './route-map'
import {Ghost} from 'lucide-react'

const colours=['#baff59','#75cffc','#ffad71','#c6adff']
const filters={level:'Fewer flyovers',narrow:'Wider roads',u:'Fewer U-turns',known:'Familiar turns'}
function assess(options,prefs){
 const learning=Coach.mode!=='off'
 return options.map((r,i)=>{
   const all=r.scan.all
   const count=f=>r.steps.filter(f).length
   const level=count(s=>s.maneuver?.structure?.kind==='flyover'&&s.maneuver.structure.take||s.flags?.includes('flyover')&&s.maneuver?.structure?.take!==false)
   const narrow=count(s=>s.flags?.includes('narrow'))
   const u=all.filter(t=>t.kind==='u').length
   const known=learning?all.filter(Coach.known).length:0
   const hard=all.filter(t=>t.weight>=7).length
   const history=learning&&Coach.count?all.reduce((sum,t)=>sum+1/(1+Math.exp(-.9+.11*t.weight))-Coach.recall(t),0):0
   const cost=r.scan.score+Math.max(-14,Math.min(18,history*6))+
      (prefs.level?level*18:0)+(prefs.narrow?narrow*12:0)+(prefs.u?u*18:0)-(prefs.known?Math.min(25,known*8):0)+
      (r.seconds-options[0].seconds)/Math.max(25,.025*options[0].seconds)
   const roads=r.steps.filter(s=>s.name&&s.name!=='Unnamed Road').sort((a,b)=>b.distanceM-a.distanceM)
   const via=roads.find(s=>options.some(other=>!other.steps.some(v=>v.name===s.name)))||roads[0]
   return {...r,i,via:via?.name||r.to,level,narrow,u,known,hard,cost}
 })
}
function MapLines({routes,selected,pick}){
 const [lng,lat]=routes[0].line[0],scale=Math.cos(lat*Math.PI/180)
 let l=0,t=0,r=0,b=0
 const points=routes.map(route=>route.line.map(([a,c])=>{
   const x=(a-lng)*scale,y=lat-c
   l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);return [x,y]
 }))
 const k=Math.min(441/Math.max(.00001,r-l),259/Math.max(.00001,b-t))
 const paths=points.map(list=>list.map(([x,y])=>[+(260+(x-(l+r)*.5)*k).toFixed(1),+(160+(y-(t+b)*.5)*k).toFixed(1)]))
 const path=paths[selected]
 return <svg className="compareLines" viewBox="0 0 520 320" aria-label="Mappls route alternatives, north up">
   {paths.map((_,i)=>i).sort((a,b)=>Number(a===selected)-Number(b===selected)).map(i=>{
    const active=i===selected,d='M'+paths[i].join('L')
    return <g key={i} onClick={()=>pick(i)} strokeLinejoin="round" strokeLinecap="round" fill="none">
     <path d={d} stroke="#071017" strokeWidth={active?11:7}/>
     <path d={d} stroke={colours[i]} opacity={active?1:.65} strokeWidth={active?5.5:3.7}/>
     <path d={d} stroke="transparent" strokeWidth="16" cursor="pointer"/>
    </g>})}
   {routes[selected].scan.turns.map((turn,i)=><circle key={i} cx={path[turn.idx][0]} cy={path[turn.idx][1]} fill="#122028" r="4.5" stroke={colours[selected]} strokeWidth="2"/>)}
   {[path[0],path.at(-1)].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}><circle r="14" stroke="#111d28" strokeWidth="3" fill="white"/><text textAnchor="middle" fill="#131c25" y="5" fontSize="14" fontWeight="750">{i?'B':'A'}</text></g>)}
 </svg>
}
function Preview({pair,leave,choose}){
 const container=useRef(null),running=useRef(true)
 const [paused,setPause]=useState(false),[attempt,retry]=useState(0)
 const [states,setStates]=useState(['loading','loading'])
 const cues=React.useMemo(()=>MapplsCompare.pickTurns(pair),[pair])
 useEffect(()=>{
   setStates(['loading','loading'])
   try{
     return MapplsCompare.start(container.current,pair,cues,running,(index,value)=>{
       setStates(s=>s.map((v,i)=>i===index?value:v))
     })
   }catch{setStates(['unavailable','unavailable'])}
 },[pair,attempt])
 const issue=states.some(v=>v==='map'||v==='unavailable')
 const loading=states.some(v=>v==='loading'||v==='warming')
 const labels={loading:'Loading Mappls',warming:'Mappls map · Loading 3D',world:'Mappls World · 3D',map:'Mappls map · 2D',unavailable:'Map unavailable'}
 return <section ref={container} className="comfort preview">
  <div className="pcHead"><button onClick={leave}><ArrowLeft/> Routes</button><b>Key turns in 3D</b><button aria-label={paused?'Play':'Pause'} onClick={()=>{running.current=!running.current;setPause(!running.current)}}>{paused?<Play/>:<Pause/>}</button></div>
  <div className="pcPair">
   {pair.map((r,i)=><div className="pcScene" key={r.i} data-source={states[i]}>
    <div className="pcStreet"/><div className="pcWorld"/>
    <div className="pcBadge"><b style={{color:colours[r.i]}}>Route {r.i+1} · {r.min} min</b><strong>{cues[i]?.road||r.to}</strong>
     <span role="status"><i/>{labels[states[i]]}</span>
    </div>
    <Button onClick={()=>choose(r.i,false)}>Train this route <ArrowRight/></Button>
   </div>)}
  </div>
  <div className="pcTrack"/>
  <small>{issue?'3D unavailable for one or more approaches.':loading?'Loading Mappls World at each practice turn…':'Mappls World · Each car follows its own route through the selected turn.'}
   {issue&&<button className="pcReload" onClick={()=>retry(n=>n+1)}><RotateCcw/> Retry 3D</button>}</small>
 </section>
}

export function Comfort({options,prefs,initial,choose,edit}){
 const [settings,change]=useState({...prefs}),[show,setShow]=useState(false),[pair,setPair]=useState(null)
 const routes=assess(options,settings)
 const best=routes.reduce((a,b)=>a.cost<=b.cost?a:b)
 const easy=routes.reduce((a,b)=>a.scan.score<=b.scan.score?a:b)
 const [selected,select]=useState(initial>=0?initial:best.i)
 const [last,remember]=useState(-1)
 function pick(i){if(i!==selected)remember(selected);select(i)}
 const active=routes[selected],other=routes[last]||routes.find(r=>r.i!==selected&&(r===best||r===easy))||routes.find(r=>r.i!==selected)
 function toggle(key){
   const next={...settings,[key]:!settings[key]}
   Object.assign(prefs,next);change(next)
   pick(assess(options,next).reduce((a,b)=>a.cost<=b.cost?a:b).i)
 }
 const solo=routes.length===1
 const learned=Coach.mode!=='off'&&Coach.count>0
 if(pair)return <Preview pair={pair} leave={()=>setPair(null)} choose={choose}/>
 const reasons=Object.keys(filters).filter(k=>settings[k]).map(k=>k==='known'?active.known+' familiar':active[k]+' '+({level:'flyover',narrow:'narrow',u:'U-turn'})[k]+' steps')
 const diff=Math.round(active.seconds-routes[0].seconds)
 return <section className="comfort">
  <div className="pcList">
   <div className="pcTop"><span><Route/> Comfort routing</span><button id="editTrip" onClick={edit}>Edit trip</button></div>
   <h2>Choose your drive</h2>
   <div className="pcPref"><button aria-expanded={show} onClick={()=>setShow(!show)}><SlidersHorizontal/> Preferences {Object.values(settings).filter(Boolean).length||''}</button><span>{solo?'One route available':routes.length+' Mappls routes'}</span></div>
   {show&&<div className="pcFilters">{Object.entries(filters).map(([k,label])=><button key={k} aria-pressed={!!settings[k]} onClick={()=>toggle(k)}>{settings[k]&&<Check/>}{label}</button>)}<small>Preferences rank available routes using mapped features. Familiar turns are correct answers in this tab.</small></div>}
   <div className="pcRows">{routes.map((r,i)=><button key={i} data-route={i} aria-pressed={i===selected} onClick={()=>pick(i)} style={{'--tone':colours[i]}}>
    <i>{i+1}{TripGhost.get(r)&&<Ghost className="savedRoute" aria-label="Saved ghost"/>}</i><span><b>{solo?'Available route':r===best?'Recommended':!i?'Fastest':r===easy?'Easiest':'Alternative'}{!solo&&r===best&&(!i||r===easy)&&<em>{!i?'Fastest':'Easiest'}</em>}</b>
    <small title={r.via}>via {r.via}</small></span>
    <span><b>{r.min} min</b><small>{r.km}</small></span><span><b>{r.scan.score}<small>/100</small></b><small>Difficulty</small></span>
   </button>)}</div>
   <Button id="selectRoute" className="primary" onClick={()=>choose(selected,false)}><ScanLine/> Review practice turns <ArrowRight/></Button>
   <RouteGhost key={selected} trip={active} run={mode=>choose(selected,mode)}/>
  </div>
  <div className="pcMain">
   <div className="pcPlaces"><span>{active.from}</span><ArrowRight/><span>{active.to}</span></div>
   <div className="choiceMap"><RouteMap routes={routes} selected={selected} pick={pick}>
    <MapLines routes={routes} selected={selected} pick={pick}/>
   </RouteMap></div>
   <div className="pcInfo">
    <b><AudioLines/>{active===best?'Coach pick':'Route '+(selected+1)} · {active.scan.level}</b>
    <p>{!active.scan.n?'No practice turns on this route.':(active.hard?active.hard+' complex '+(active.hard===1?'turn':'turns'):'No complex turns')+' in '+active.scan.n+(active.scan.n===1?' decision.':' decisions.')} {solo?'Mappls returned one distinct path.':diff>0?'About '+(diff<60?diff+' sec':Math.round(diff/60)+' min')+' longer than the fastest.':'Shortest estimated time.'}</p>
    <small>{reasons.length?reasons.join(' · '):solo?'You can rehearse the whole drive or focus on individual turns.':learned?'Ranked by difficulty, time and your '+Coach.count+' practice answers.':'Ranked by difficulty and time. Practice answers personalise the pick.'}</small>
    <div>{!solo&&<Button id="compare3d" variant="outline" onClick={()=>setPair([active,other])}><Columns2/> Compare {selected+1} & {other.i+1} in 3D</Button>}
    <Button variant="ghost" onClick={()=>choose(selected,true)}><Play/> Drive in 3D</Button></div>
   </div>
  </div>
 </section>
}

