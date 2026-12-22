import React,{useState,useEffect} from 'react'
import {Scanner,CoachSettings,CoachStrip} from './coach'
import {Comfort} from './comfort'
import {Ghost,Map as MapIcon,Maximize2,Minimize2,LocateFixed,Route as RouteIcon} from 'lucide-react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {autoUpdate,computePosition,autoPlacement,offset,shift,size} from '@floating-ui/dom'
import {Gauge} from 'lucide-react'
import {Sun,CloudFog,CloudRain,CloudLightning,BusFront,Columns2} from 'lucide-react'
import {Button} from './components/button'
import {Input} from './components/input'
import {Kbd} from './components/kbd'
import {Badge} from './components/badge'
import {Card} from './components/card'
import {Tooltip,TooltipContent,TooltipProvider,TooltipTrigger} from './components/tooltip'
import {DropdownMenu,DropdownMenuContent,DropdownMenuTrigger,DropdownMenuRadioGroup,DropdownMenuRadioItem,DropdownMenuLabel} from './components/dropdown-menu'
import {MapPin,MapPinned,Route,Flag,ChevronDown,ChevronRight,ChevronLeft,CornerUpLeft,ArrowUp,ArrowRight,ArrowUpDown,CircleDot,Box,Video,Keyboard,Layers3,Navigation2,PlaneTakeoff,Map,Scan,SkipForward,GraduationCap,ChevronsRight,X,Check,ChevronsUpDown} from 'lucide-react'

const one=(sel:string)=>document.querySelector(sel)!
const icon=(name:string)=><svg aria-hidden="true"><use href={'#'+name}/></svg>
function mount(node:Element,body:React.ReactNode){
 const root=createRoot(node)
 flushSync(()=>root.render(<TooltipProvider delayDuration={450}>{body}</TooltipProvider>))
 return root
}
function Hint({children,label,side='bottom'}){
 return <Tooltip><TooltipTrigger asChild>{children}</TooltipTrigger>
 <TooltipContent side={side} sideOffset={7}>{label}</TooltipContent></Tooltip>
}
function JunctionMenu({children,sites,select,current}){
 const [open,setOpen]=useState(false)
 const choose=i=>{setOpen(false); select(i)}
 return <DropdownMenu open={open} onOpenChange={setOpen}>
  <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
  <DropdownMenuContent align="start" sideOffset={8} collisionPadding={10} className="choiceMenu junctionMenu" aria-label="Bengaluru junctions"
    onKeyDown={e=>{
      const i=Number(e.key)-1
      if(sites[i]&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();choose(i)}
    }}>
   <DropdownMenuLabel><MapPinned/>Bengaluru junctions</DropdownMenuLabel>
   <DropdownMenuRadioGroup value={String(current())}>
    {sites.map((site,i)=><DropdownMenuRadioItem key={site.id} value={String(i)} textValue={site.name} onSelect={()=>choose(i)}>
     <img src={'assets/'+site.id+'.png'} alt=""/>
     <div className="menuCopy">{site.name}<small>{site.from} → {site.goal}</small></div>
     <Kbd>{i+1}</Kbd>
    </DropdownMenuRadioItem>)}
   </DropdownMenuRadioGroup>
  </DropdownMenuContent>
 </DropdownMenu>
}
function Shell({junctions}){
 return <>
   <div className="brand">
     <svg viewBox="0 0 40 36" fill="currentColor" aria-hidden="true"><path d="M0 32 15 4h9L9 32zm14 0L29 4h10L24 32z"/></svg>
     Turn Trainer
   </div>
   <nav id="mainNav" aria-label="Driving modes">
    <JunctionMenu {...junctions}>
     <Button variant="ghost" id="junctions" aria-current="page"><MapPinned/><span>Junctions</span></Button>
    </JunctionMenu>
    <Button variant="ghost" id="train"><Route/><span>Train my route</span></Button>
    <Button variant="ghost" id="rush"><Flag/><span>Beat the detour</span></Button>
   </nav>
   <div className="utilities">
    <Hint label="Sound"><Button variant="ghost" size="icon" className="circle" id="audio" aria-label="Mute sound">{icon('sound')}</Button></Hint>
    <Hint label="Fullscreen · F"><Button variant="ghost" size="icon" className="circle" id="screen" aria-label="Full screen">{icon('expand')}</Button></Hint>
    <Hint label="How to play"><Button variant="ghost" size="icon" className="circle" id="info" aria-label="How to play">{icon('help')}</Button></Hint>
   </div>
 </>
}
const modes=[
 ['clear','Clear','Light traffic',Sun],
 ['rush','Rush hour','Dense traffic and city buses',BusFront],
 ['fog','Morning fog','Short sight lines',CloudFog],
 ['monsoon','Monsoon','Heavy rain and wet roads',CloudRain],
 ['nightmare','Nightmare','Night, rain, fog and rush hour',CloudLightning]
] as const
function Weather({id}){
 const [key,setKey]=useState(Conditions.key)
 useEffect(()=>{
   const sync=()=>setKey(Conditions.key)
   document.addEventListener('conditions',sync)
   return ()=>document.removeEventListener('conditions',sync)
 },[])
 const [,title,,Icon]=modes.find(row=>row[0]===key)!
 return <DropdownMenu>
   <DropdownMenuTrigger asChild>
    <Button variant="outline" className="weather" id={id} aria-label={'Driving conditions · '+title} title={'Driving conditions · '+title}>
     <Icon/><span>{title}</span><ChevronDown/>
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent align="end" collisionPadding={9} sideOffset={8} className="choiceMenu weatherMenu" aria-label="Driving conditions">
     <DropdownMenuLabel>3D driving conditions</DropdownMenuLabel>
     <DropdownMenuRadioGroup value={key} onValueChange={Conditions.change}>
      {modes.map(([value,label,hint,Glyph])=><DropdownMenuRadioItem value={value} key={value} textValue={label} data-condition={value}>
       <div className="menuIcon"><Glyph/></div>
       <div className="menuCopy">{label}<small>{hint}</small></div>
      </DropdownMenuRadioItem>)}
     </DropdownMenuRadioGroup>
   </DropdownMenuContent>
 </DropdownMenu>
}
function SceneMenu({junctions}){
 return <>
  <JunctionMenu {...junctions}>
   <Button id="places" variant="outline"><MapPin/><span id="site"/><ChevronDown/></Button>
  </JunctionMenu>
  <div className="simTools">
   <Button variant="outline" id="parallel"><Columns2/>Parallel Universe</Button>
   <Button variant="outline" id="ghost" className="weather" aria-label="Ghost Drive"><Ghost/><span>Ghost Drive</span></Button>
   <Weather id="homeWeather"/>
  </div>
  <div className="stagePager">
    <Button variant="ghost" size="icon-sm" id="prevSite" aria-label="Previous junction"><ChevronLeft/></Button>
    <span id="count"/>
    <Button variant="ghost" size="icon-sm" id="nextSite" aria-label="Next junction"><ChevronRight/></Button>
  </div>
 </>
}
function Practice(){
 return <>
   <div id="approachLabel"><span></span></div>
   <h1>Which way to <em/>?</h1>
   <div className="choices">
    {['a','b'].map((key,i)=><Button variant="outline" key={key} className="choice" data-branch={key}>
     <div className="choiceSign">{i?<ArrowUp/>:<CornerUpLeft/>}</div>
     <span>{i?'Flyover':'Left exit'}</span><Kbd>{key.toUpperCase()}</Kbd>
    </Button>)}
   </div>
 </>
}
function Bottom(){
 return <>
  <div className="simLabel"><Layers3/><span id="mode">Simulated view</span></div>
  <Button id="connect" variant="ghost"><span className="status"/><span id="connectionLabel">Mappls World</span><ChevronRight/></Button>
 </>
}
function Planner({presets}){
 return <>
  <div className="pane planner">
   <div className="stamp"><Route/>Train my route</div>
   <h2>Plan your drive</h2>
   <p>Compare routes with Comfort Routing, then practise tricky turns with your AI driving coach.</p>
   <div className="routeFields">
    {[0,1].map(i=><label key={i}><span>{i?'To':'From'}</span>
      <div>{i?<MapPin/>:<CircleDot/>}<Input id={'pt'+i} role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="suggest" placeholder={i?'Destination':'Starting point'} autoComplete="off" maxLength={180}/></div>
    </label>)}
    <Button size="icon-sm" variant="secondary" id="swap" title="Swap places" aria-label="Swap start and destination"><ArrowUpDown/></Button>
    <div id="suggest" role="listbox" aria-label="Place suggestions" className="choiceMenu" hidden/>
    <span className="sr-only" id="searchStatus" role="status"/>
   </div>
   <Button id="plan" size="lg" className="primary">Scan route <ArrowRight/></Button>
   <div id="tripError" role="alert"/>
   <div className="try">Bengaluru routes</div>
   <div className="examples">{presets.map((pair,i)=>
    <Button variant="ghost" data-example={i} key={i}>{i?<PlaneTakeoff/>:<Map/>}
      <span>{pair[0].name} → {pair[1].name}</span><ChevronRight/></Button>)}</div>
  </div>
  <div className="routePoster">
    <svg viewBox="0 0 1672 941" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <image href="assets/overview.png" width="1672" height="941"/>
      <path d="M720 960 C711 745 758 523 634 381 S213 224 68 219" stroke="#071805" strokeOpacity=".7" fill="none" strokeWidth="24"/>
      <path d="M720 960 C711 745 758 523 634 381 S213 224 68 219" stroke="#c0ff59" strokeWidth="13" fill="none"/>
      <g transform="translate(712 598) rotate(-8)"><circle r="65" fill="#c0ff59" opacity=".24"/><circle r="41" fill="#112112" stroke="#c0ff59" strokeWidth="4"/><path d="M0-26 22 20 0 10 -22 20Z" fill="#c0ff59"/></g>
    </svg>
    <div className="posterCaption"><Badge variant="outline"><Box/>3D rehearsal</Badge><strong>Know the tricky turns</strong><span>Route guidance by Mappls World</span></div>
  </div>
 </>
}
function Speed(){
 const [speed,setSpeed]=useState('1')
 const [open,setOpen]=useState(false)
 useEffect(()=>{
   const reset=()=>{setSpeed('1');setOpen(false)}
   const hide=new MutationObserver(()=>{if(!one('#jrSpeed').getClientRects().length)setOpen(false)})
   for(const id of ['#jrBar','#journey'])hide.observe(one(id),{attributeFilter:['hidden']})
   document.addEventListener('drive-start',reset)
   return ()=>{hide.disconnect();document.removeEventListener('drive-start',reset)}
 },[])
 return <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
   <DropdownMenuTrigger asChild>
     <Button variant="ghost" id="jrSpeed" aria-label={'Playback speed '+speed+'×'}>{speed}× <ChevronDown/></Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent side="top" align="center" className="choiceMenu rateMenu" sideOffset={10} collisionPadding={10}>
     <DropdownMenuLabel><Gauge/>Playback speed</DropdownMenuLabel>
     <DropdownMenuRadioGroup value={speed} onValueChange={v=>{
       setSpeed(v);document.dispatchEvent(new CustomEvent('drive-speed',{detail:Number(v)}))
     }}>
      {['1','2','4','8'].map(v=><DropdownMenuRadioItem value={v} key={v}><b>{v}×</b>{v==='1'&&<small>Normal</small>}</DropdownMenuRadioItem>)}
     </DropdownMenuRadioGroup>
   </DropdownMenuContent>
 </DropdownMenu>
}
function Player(){
 return <>
   <div className="jrTop">
    <Card className="jrCue">
     <svg id="jrArrow" viewBox="0 0 40 40"><path/></svg>
     <div><small id="jrDistance"/><strong id="jrRoad"/></div>
    </Card>
    <div className="jrTools">
     <Weather id="journeyWeather"/>
     <Hint label="Switch between simulation and Mappls World"><Button variant="outline" id="jrMap" aria-label="Toggle Mappls 3D"><Box/><span>Mappls 3D</span></Button></Hint>
     <Hint label="Change camera · V"><Button variant="ghost" size="icon" className="circle" id="jrView" aria-label="Driver view"><Video/></Button></Hint>
     <Hint label="Fullscreen · F"><Button variant="ghost" size="icon" className="circle" id="jrFull" aria-label="Full screen">{icon('expand')}</Button></Hint>
     <Hint label="Route overview · Esc"><Button variant="ghost" size="icon" className="circle" id="jrExit" aria-label="Back to route"><X/></Button></Hint>
    </div>
   </div>
   <div id="jrStatus" role="status"/>
   <div id="tripRace" hidden><Ghost/><strong/><span/></div>
   <div id="tripRival" hidden/>
   <CoachStrip/>
   <div id="jrMini">
     <canvas id="jrSketch" width="440" height="320" aria-label="Your location on the route"/>
     <div id="jrStreet" aria-label="Mappls navigation map"/>
     <div id="jrMapControls">
      <Button variant="ghost" id="jrFollow"><LocateFixed/>Follow</Button>
      <Button variant="ghost" id="jrWhole"><RouteIcon/>Full route</Button>
     </div>
     <button id="jrExpand" aria-expanded="false" aria-label="Expand navigation map" title="Expand navigation map (M)">
       <MapIcon/><span id="jrTime"/><Maximize2/><Minimize2/>
     </button>
   </div>
   <div id="jrBottom">
     <div id="jrFeedback" hidden/>
     <div id="jrQuiz" hidden><small/><output id="turnClock" hidden/><h2/><div/></div>
     <Card id="jrEnd" hidden><small>Destination reached</small><h2/><p/><div id="tripComparison" hidden/><div id="jrReview"/>
       <Button id="jrRetry" className="primary" hidden>Retry missed turns</Button>
       <Button id="jrRestart" className="primary">Drive again</Button>
       <Button id="jrDone" variant="outline" className="secondary">Route overview</Button>
     </Card>
     <Card id="jrBar">
      <div id="jrTimeline"><div/><input type="range" min="0" defaultValue="0" step="0.1" id="jrSeek" aria-label="Route position"/></div>
      <div className="jrRow">
       <Button variant="secondary" size="icon" className="circle" id="jrPlay" aria-label="Pause">{icon('hold')}</Button>
       <div className="jrReadout"><b/><small/></div>
       <Speed/>
       <Button variant="ghost" id="jrPractice" aria-pressed="true" title="Pause for questions at tricky turns">Quiz on</Button>
       <Button id="jrSkip" title="Skip to next turn (N)">Next turn <ChevronsRight/></Button>
      </div>
     </Card>
   </div>
 </>
}
mount(one('#ask'),<Practice/>)
mount(one('footer'),<Bottom/>)
mount(one('#journey'),<Player/>)
mount(one('#coachSettings'),<CoachSettings/>)
mount(one('#raceConditions'),<Weather id="raceWeather"/>)

function positionResults(field:HTMLElement,popup:HTMLElement){
 const anchor=field.closest('label')!
 const boundary=one('#studio')
 let active=true
 const stop=autoUpdate(anchor,popup,()=>{
   const padding={top:window.innerWidth<=750?56:10,bottom:10,left:8,right:8}
   computePosition(anchor,popup,{
    strategy:'fixed',placement:'bottom-start',
    middleware:[
     offset(6),autoPlacement({boundary,padding,allowedPlacements:['bottom-start','top-start']}),
     shift({boundary,padding}),
     size({boundary,padding,apply({availableHeight,rects}){
       if(!active)return
       popup.style.width=rects.reference.width+'px'
       // Stop on a complete result, including the menu padding and row gaps.
       const rows=Math.min(4,Math.floor((availableHeight-12)/60))
       popup.style.maxHeight=(rows>0?rows*60+12:Math.max(0,availableHeight))+'px'
     }})
    ]
   }).then(({x,y,placement})=>{
    if(!active)return
    Object.assign(popup.style,{left:x+'px',top:y+'px',visibility:'visible'})
    popup.dataset.side=placement.split('-')[0]
   })
 },{animationFrame:true})
 return ()=>{active=false;stop()}
}
let routeRoot:ReturnType<typeof createRoot>|null=null
window.TurnUI={
  positionResults,
  junctions(junctions){
    mount(one('header'),<Shell junctions={junctions}/>)
    mount(one('#sceneMenu'),<SceneMenu junctions={junctions}/>)
  },

  plan(presets){routeRoot=mount(one('#tripUI'),<Planner presets={presets}/>)},
  comfort(props){routeRoot=mount(one('#tripUI'),<Comfort {...props}/>)},
  scanner(props){routeRoot=mount(one('#tripUI'),<Scanner {...props}/>)},
  clear(){routeRoot?.unmount();routeRoot=null}
}

