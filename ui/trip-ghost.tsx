import React,{useState} from 'react'
import {Ghost,ChevronRight,FastForward,Trash2,Check,X} from 'lucide-react'
import {Button} from './components/button'

export function RouteGhost({trip,run}){
 const [confirm,setConfirm]=useState(false)
 const [error,warn]=useState(false)
 const prev=TripGhost.get(trip)
 const count=trip.turns.length
 const status=error?'Could not update device storage':prev?
    count?TripGhost.score(prev)+'/'+count+' correct · Race again':'Replay · '+TripGhost.fmt(prev.ms):
    count?'Record your first run':'Record a pace run'
 return <div className="tripGhost">
  {confirm?<><span>Delete this route’s ghost?</span><Button variant="ghost" onClick={()=>{warn(!TripGhost.remove(trip));setConfirm(false)}}><Check/>Delete</Button>
    <Button variant="ghost" aria-label="Keep ghost" onClick={()=>setConfirm(false)}><X/></Button></>:<>
   <Button className="ghostStart" variant="ghost" aria-label={prev?'Race previous ghost on full route':'Ghost Drive · Record full route'} onClick={()=>run('full')}>
    <Ghost/><span>Ghost Drive<small>{status}</small></span><ChevronRight/>
   </Button>
   {count>0&&<Button variant="ghost" className="ghostKeys" title="Jump between all practice turns" onClick={()=>run('turns')}><FastForward/>Key turns</Button>}
   {prev&&<Button variant="ghost" aria-label="Clear this route’s ghost" className="ghostErase" onClick={()=>setConfirm(true)}><Trash2/></Button>}
  </>}
 </div>
}
