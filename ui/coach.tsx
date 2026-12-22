import React,{useState,useEffect,useSyncExternalStore} from 'react'
import {Button} from './components/button'
import {RouteGhost} from './trip-ghost'
import {AudioLines,SlidersHorizontal,Volume2,VolumeX,Play,ArrowRight,RotateCcw,Check,ScanLine,Route,Clock3,ChevronRight,ArrowUp,CornerUpLeft,CornerUpRight,Split,Undo2,Milestone,ArrowUpRight,ArrowUpLeft,Target,Info,CircleHelp,ZoomIn,Settings2,X,MessageSquareText} from 'lucide-react'
const C=window.Coach
const languages={en:'English',hi:'हिन्दी',kn:'ಕನ್ನಡ',mix:'Hinglish'}
const useCoach=()=>useSyncExternalStore(C.subscribe,C.snapshot)
function showOptions(){
 C.stop()
 document.dispatchEvent(new Event('coach-open'))
 document.querySelector('#coachSettings').showModal()
}
function VoiceButton({text}){
 return <Button variant="ghost" className="voicePlay" title={C.speaking?'Stop voice':'Listen to coach'} aria-label={C.speaking?'Stop voice':'Listen to coach'} disabled={!C.voice()}
   onClick={()=>C.speaking?C.stop():C.speak(text,true)}>{C.speaking?<VolumeX/>:<Volume2/>}</Button>
}
function Options(){
 return <Button className="coachOptions" variant="ghost" title="Coach settings" aria-label="Coach settings" onClick={showOptions}><SlidersHorizontal/></Button>
}
export function CoachSettings(){
 useCoach()
 const [reset,setReset]=useState(false)
 const voice=C.voice()
 useEffect(()=>{
   const box=document.querySelector('#coachSettings')
   const done=()=>{C.stop();setReset(false);document.dispatchEvent(new Event('coach-close'))}
   box.addEventListener('close',done)
   return ()=>box.removeEventListener('close',done)
 },[])
 const close=()=>document.querySelector('#coachSettings').close()
 return <>
  <div className="coachTop"><i className="coachMark"><AudioLines/></i><h2>AI driving coach</h2>
   <Button variant="ghost" onClick={close} aria-label="Close settings"><X/></Button></div>
  <p>Get a cue before each practice turn and feedback after your choice.</p>
  <fieldset><legend>Coaching</legend><div className="modeSelect">
   {['voice','text','off'].map((v,i)=><Button key={v} variant="ghost" aria-pressed={C.mode===v} onClick={()=>C.settings({mode:v})}>{i===0?<Volume2/>:i===1?<MessageSquareText/>:<VolumeX/>}{['Voice','Text','Off'][i]}</Button>)}
  </div></fieldset>
  <fieldset><legend>Coach language</legend><div className="langSelect">
   {Object.entries(languages).map(([lang,title])=><Button key={lang} variant="ghost" aria-pressed={C.language===lang} onClick={()=>C.settings({language:lang})}>{title}{C.language===lang&&<Check/>}</Button>)}
  </div></fieldset>
  <div className="sampleRow"><span role="status">{C.error||(!voice?'Text only. No matching local voice installed.':voice.name)}</span>
   {voice&&<Button variant="ghost" onClick={()=>C.speaking?C.stop():C.demo()}>{C.speaking?'Stop':'Preview'}<Volume2/></Button>}</div>
  <div className="learnInfo"><strong>{C.count?C.count+' practice '+(C.count===1?'answer':'answers')+' on this device':'Personalised practice'}</strong>
   <p>The coach learns which turns you miss. Your learning profile stays on this device. Turning coaching off pauses learning.</p>
   {C.count>0&&<button className="erase" onClick={()=>{if(reset){C.reset();setReset(false)}else setReset(true)}}>{reset?'Confirm reset':'Reset learning'}</button>}
  </div>
  <Button className="primary" onClick={close}>Done</Button>
 </>
}
function Mark(){
 return <i className={'coachMark'+(C.speaking?' speaking':'')}><AudioLines/></i>
}
function ActionIcon({t}){
 const action=t.choices[t.correct]
 if(t.kind==='u')return <Undo2/>
 if(t.kind==='level'||t.kind==='circle')return <Milestone/>
 if(t.kind==='fork'||t.kind==='merge')return <Split/>
 if(action.includes('left'))return t.kind==='bear'?<ArrowUpLeft/>:<CornerUpLeft/>
 if(action.includes('right'))return t.kind==='bear'?<ArrowUpRight/>:<CornerUpRight/>
 return <ArrowUp/>
}
function Gauge({score}){
 const marks=Array.from({length:44},(_,i)=><line key={i} transform={'rotate('+(-131+262*i/43)+' 55 55)'} x1="55" y1="5" x2="55" y2="14" stroke={i<Math.round(score*.44)?'var(--lime)':'#394147'} strokeWidth="3.1" strokeLinecap="round"/>)
 return <div className="scanGauge"><svg viewBox="0 0 110 104" aria-hidden="true">{marks}</svg><strong>{score}</strong><small>out of 100</small></div>
}
import {RouteMap} from './route-map'
export function Scanner({trip,graph,drive,start,edit,compare}){
 useCoach()
 const scan=trip.scan,turns=trip.turns
 const order=C.rank(turns)
 const [active,setActive]=useState(order[0]??-1)
 const [detail,setDetail]=useState(false)
 const chosen=turns[active],focus=order.slice(0,3).sort((a,b)=>a-b)
 const focusTurns=focus.map(i=>turns[i])
 const preview=C.intro(chosen)
 const mapRef=React.useRef(null)
 const [size,setSize]=useState([440,440])
 React.useLayoutEffect(()=>{
   const observer=new ResizeObserver(([{contentRect:{width,height}}])=>{
     if(width>120&&height>100)setSize([Math.round(width*1.2),Math.round(height*1.2)])
   })
   observer.observe(mapRef.current)
   return ()=>observer.disconnect()
 },[])
 const mapMarkup=React.useMemo(()=>({__html:graph(...size)}),[graph,size])
 const estimate=focusTurns.reduce((n,t)=>n+Math.ceil((Math.min(100,t.at)+22)/12),0)
 React.useLayoutEffect(()=>{
   const root=mapRef.current
   for(const [i,el] of root.querySelectorAll('[data-pin]').entries()){
     el.classList.toggle('picked',i===active)
     el.onclick=()=>{C.stop();setActive(i)}
   }
 },[active,mapMarkup])
 function select(i){C.stop();setActive(i)}
 return <>
  <div className="scanner">
   <div className="scanHeading"><ScanLine/> Route difficulty <span>Mappls World</span></div>
   <div className="scanResult"><Gauge score={scan.score}/><div>
     <h2>{scan.level}</h2>
     <div className="routeStats"><Route/>{trip.km}<Clock3/>{trip.min} min</div>
     <div className="scanCount">{scan.n} {scan.n===1?'decision':'decisions'} analysed</div>
   </div></div>
   <div className="scanSwitch">
    <button aria-pressed={!detail} onClick={()=>setDetail(false)}>Practice turns <b>{turns.length}</b></button>
    <button aria-pressed={detail} onClick={()=>setDetail(true)}><Info/> Score details</button>
   </div>
   <div className="scanList">
    {detail?<div className="factors">
      {scan.factors.map(([name,points,max,hint])=><div key={name}>
       <div><strong>{name}</strong><span>{points} / {max}</span></div>
       <div className="factorBar"><i style={{width:points/max*100+'%'}}/></div>
       <small>{hint}</small>
      </div>)}
      <div className="scanNote">Practice estimate only. Traffic and weather are excluded.</div>
    </div>:turns.length?turns.map((t,i)=>
     <div key={i} className={'scanItem'+(i===active?' selected':'')}>
      <button className="turnRow" aria-pressed={i===active} onClick={()=>select(i)} title={t.road}>
       <b>{i+1}</b>
       <span><strong>{t.road}</strong><small><ActionIcon t={t}/>{t.choices[t.correct]}{t.linked?' · Close turns':''}</small></span>
       <time>{t.at>=1000?(t.at/1000).toFixed(1)+' km':Math.round(t.at)+' m'}</time>
      </button>
      <Button variant="ghost" className="startHere" onClick={()=>drive(i)} aria-label={'Drive from turn '+(i+1)} title="Drive from here"><Play/></Button>
     </div>
    ):<p className="simpleText">No separate practice turns on this route. You can still rehearse the full drive in 3D.</p>}
   </div>
   <div className="scanActions">
    <Button id="driveTrip" className="primary" onClick={()=>drive(-1)}><Play/> Drive in 3D</Button>
    {turns.length>0&&<Button variant="outline" id="startTrip" onClick={()=>start(turns)}><CircleHelp/> Quick quiz</Button>}
   </div>
  </div>
  <div className="scanRight">
   <div className="scanRoute">
    <div><strong title={trip.from}>{trip.from}</strong><ArrowRight/><strong title={trip.to}>{trip.to}</strong></div>
    <button id="editTrip" onClick={compare}>Comfort routing</button>
   </div>
   <div ref={mapRef} className="scanMap">
    <RouteMap routes={[trip]} turn={active} onTurn={select}><div dangerouslySetInnerHTML={mapMarkup}/></RouteMap>
   </div>
   {scan.n>0&&<div className="scanBreakdown">{Object.entries(scan.groups).sort((a,b)=>b[1]-a[1]).map(([name,n])=><span key={name}><b>{n}</b> {name.toLowerCase()}{n===1?'':'s'}</span>)}</div>}
   <div className="coachCard">
    <div className="coachTop"><Mark/><strong>AI driving coach</strong>
     {C.mode!=='off'&&<span>{languages[C.language]}</span>}
     {C.mode!=='off'&&C.voice()&&<VoiceButton text={preview}/>}<Options/></div>
    {C.mode==='off'?<button className="enableCoach" onClick={showOptions}>Enable coaching <ChevronRight/></button>:<>
     {chosen&&<div className="focusLabel">{active===order[0]?'Coach pick':'Turn '+(active+1)} · {chosen.label}<span>{chosen.road}</span></div>}
     <p lang={C.language}>{preview}</p>
     {C.mode==='voice'&&(!C.voice()||C.error)&&<small className="voiceNote">{C.error||'No matching voice installed. Captions only.'}</small>}
    </>}
    {turns.length>0&&<Button id="focusTrip" variant="outline" onClick={()=>drive(-1,focusTurns)}><Target/>Practise {focus.length===1?'this turn':focus.length+' key turns'} <span>~{estimate}s</span><ArrowRight/></Button>}
   </div>
   <RouteGhost trip={trip} run={mode=>drive(-1,null,mode)}/>
  </div>
 </>
}
export function CoachStrip(){
 useCoach()
 const [text,setText]=useState('')
 useEffect(()=>{
   const receive=e=>setText(e.detail)
   document.addEventListener('coach-caption',receive)
   return ()=>document.removeEventListener('coach-caption',receive)
 },[])
 return <div id="coachStrip" className={text&&C.mode!=='off'?'hasTip':''}>
  <div className="coachTop">
   <button className="coachOpen" onClick={showOptions} title="AI driving coach settings"><Mark/><strong>{C.mode==='off'?'Coach off':'AI coach'}</strong></button>
   {text&&C.mode!=='off'&&C.voice()&&<VoiceButton text={text}/>}
   <Options/>
  </div>
  {text&&C.mode!=='off'&&<div className="tip" role="status" lang={C.language}>{text}</div>}
 </div>
}
