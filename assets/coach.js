// Route difficulty is a transparent rehearsal heuristic. The learner below is
// independent of the score so the same route scores the same for every driver.
window.Coach=(()=>{
 const modes=['en','hi','kn','mix'];
 const types={level:'Level change',fork:'Fork',merge:'Merge',circle:'Roundabout',u:'U-turn',tight:'Sharp turn',bear:'Gentle turn',turn:'Turn'};
 const effort={level:9,fork:8,merge:7,circle:9,u:8,tight:7,bear:5,turn:3};
 function classify(t){
   if(t.structure)return 'level';
   if(t.type==='roundabout')return 'circle';
   if(t.choices[t.correct]==='U-turn')return 'u';
   if(t.type==='merge')return 'merge';
   if(/fork|ramp/.test(t.type))return 'fork';
   if(/Sharp/.test(t.choices[t.correct])||Math.abs(t.angle)>=110)return 'tight';
   if(/Bear/.test(t.choices[t.correct]))return 'bear';
   return 'turn';
 }
 function scan(all,metres){
   let pairs=0,work=0,peak=0;
   all.forEach((t,i)=>{
     t.kind=classify(t);t.label=types[t.kind];
     const gap=(all[i+1]?.at??Infinity)-t.at;
     t.gap=gap>=0&&gap<=160?gap:null;
     t.linked=t.gap!==null||i>0&&all[i-1].gap!==null;
     if(t.gap!==null)pairs++;
     t.weight=Math.min(10,effort[t.kind]+(t.linked?2:0)+(t.narrow?1:0));
     peak=Math.max(peak,t.weight);work+=t.weight;
   });
   const n=all.length,density=n/Math.max(1,metres/1000);
   const factors=[
     ['Hardest manoeuvre',Math.round(peak*3.5),35,'Forks, sharp turns, merges and changes of level need more attention.'],
     ['Decision load',Math.round(30*(1-Math.exp(-work/34))),30,n+' decisions weighted by type, spacing and narrow roads.'],
     ['Quick sequences',Math.min(20,pairs*7),20,pairs+' pairs of decisions within 160 m of each other.'],
     ['Turn density',Math.round(Math.min(15,density*6)),15,density.toFixed(1)+' decisions per km, using a minimum route length of 1 km.']
   ];
   const score=factors.reduce((a,f)=>a+f[1],0),level=score>=75?'Very tricky':score>=55?'Challenging':score>=30?'Moderate':'Easy';
   // Space quizzes so the previous answer has time to play out.
   const selected=[];
   for(const t of [...all].sort((a,b)=>b.weight-a.weight)){
     if(selected.length===5)break;
     if(!selected.some(v=>v.idx===t.idx||Math.abs(v.at-t.at)<75))selected.push(t);
   }
   selected.sort((a,b)=>a.at-b.at);
   const groups={};
   for(const t of all)groups[t.label]=(groups[t.label]||0)+1;
   return {score,level,factors,n,pairs,groups,turns:selected,all};
 }
 const key='turn-trainer.coach.v1';
 const blank=()=>({mode:'voice',language:'en',weights:{},stats:{},count:0});
 let state=blank();
 try{
   const saved=JSON.parse(localStorage.getItem(key));
   if(saved&&modes.includes(saved.language)&&['voice','text','off'].includes(saved.mode)&&saved.weights&&saved.stats&&Number.isFinite(saved.count))state=saved;
 }catch{}
 const listeners=new Set();
 let revision=0;
 function update(persist=false){
   if(persist)try{localStorage.setItem(key,JSON.stringify(state))}catch{}
   revision++;listeners.forEach(f=>f());
 }
 // Online regularised logistic regression for recall. No street names,
 // coordinates, route traces or transcripts are stored in the model.
 function features(t){
   return ['bias','kind:'+t.kind,'direction:'+(/left/i.test(t.choices[t.correct])?'left':/right/i.test(t.choices[t.correct])?'right':'other'),
     ...(t.linked?['linked']:[]),...(t.narrow?['narrow']:[])];
 }
 function recall(t){
   const z=.9-.11*t.weight+features(t).reduce((a,k)=>a+(state.weights[k]||0),0);
   return 1/(1+Math.exp(-z));
 }
 const practised=new Set();
 function known(t){return t.road!=='Next junction'&&practised.has(t.incoming+'→'+t.road)}
 function record(t,ok){
   if(state.mode==='off')return;
   if(ok)practised.add(t.incoming+'→'+t.road);
   const error=Number(ok)-recall(t);
   for(const k of features(t)){
     const gain=k==='bias'?.09:k.startsWith('kind:')?.78:.34;
     state.weights[k]=Math.max(-3,Math.min(3,(state.weights[k]||0)*.98+gain*error));
   }
   const counts=state.stats[t.kind]??={seen:0,misses:0};
   counts.seen++;if(!ok)counts.misses++;
   state.count++;update(true);
 }
 function rank(turns){
   return turns.map((t,i)=>({i,priority:t.weight*.42+9*(1-recall(t))}))
     .sort((a,b)=>b.priority-a.priority).map(item=>item.i);
 }
 function reset(){practised.clear();state={...blank(),mode:state.mode,language:state.language};stop();update(true)}
 const pick=(...a)=>a[modes.indexOf(state.language)];
 function tip(t){
   if(!t)return pick('No major decisions here. Follow the route to the finish.','आगे कोई बड़ा मोड़ नहीं है। रास्ते का अभ्यास करें।','ಮುಂದೆ ಪ್ರಮುಖ ತಿರುವುಗಳಿಲ್ಲ. ಮಾರ್ಗವನ್ನು ಅಭ್ಯಾಸ ಮಾಡಿ.','Aage koi bada turn nahi hai. Route follow karo.');
   if(t.gap!=null)return pick('Another decision follows in '+t.gap+' m. Remember the two turns as a pair.','अगला मोड़ '+t.gap+' मीटर बाद है। दोनों मोड़ साथ याद रखें।','ಮುಂದಿನ ತಿರುವು '+t.gap+' ಮೀಟರ್ ದೂರದಲ್ಲಿದೆ. ಎರಡನ್ನೂ ಒಟ್ಟಿಗೆ ನೆನಪಿಡಿ.','Sirf '+t.gap+' metre baad ek aur turn hai. Dono saath yaad rakho.');
   const hints={
     level:['Compare the ramp with the road at street level.','रैंप और नीचे की सड़क में फ़र्क देखें।','ರ‍್ಯಾಂಪ್ ಮತ್ತು ಕೆಳಗಿನ ರಸ್ತೆಯ ವ್ಯತ್ಯಾಸ ಗಮನಿಸಿ.','Ramp aur neeche ki road ka farq dekho.'],
     fork:['Watch where the road splits. Follow the destination name.','जहाँ सड़क बँटती है, वहाँ मंज़िल का नाम देखें।','ರಸ್ತೆ ಕವಲೊಡೆಯುವಲ್ಲಿ ಗಮ್ಯದ ಹೆಸರು ಗಮನಿಸಿ.','Road split par destination ka naam dekho.'],
     merge:['Notice which road joins the main route.','देखें कौन सी सड़क मुख्य रास्ते से जुड़ती है।','ಯಾವ ರಸ್ತೆ ಮುಖ್ಯ ರಸ್ತೆಗೆ ಸೇರುತ್ತದೆ ಎಂದು ಗಮನಿಸಿ.','Main road par kaunsi road judti hai, dekho.'],
     circle:['Count the exits from the point where you enter.','प्रवेश से निकासों को गिनें।','ಪ್ರವೇಶದಿಂದ ನಿರ್ಗಮನಗಳನ್ನು ಎಣಿಸಿ.','Entry se exits count karo.'],
     u:['Check whether the route doubles back on itself.','देखें क्या रास्ता वापस मुड़ता है।','ಮಾರ್ಗ ಹಿಂದಕ್ಕೆ ತಿರುಗುತ್ತದೆಯೇ ಗಮನಿಸಿ.','Check karo kya route wapas mudta hai.'],
     tight:['This bend is sharper than a right angle. Trace it on the route.','यह तीखा मोड़ है। नक्शे पर इसकी दिशा देखें।','ಇದು ತೀಕ್ಷ್ಣ ತಿರುವು. ನಕ್ಷೆಯಲ್ಲಿ ದಿಕ್ಕು ನೋಡಿ.','Yeh sharp turn hai. Map par direction dekho.'],
     bear:['A gentle bend can look like going straight. Check the road name.','हल्का मोड़ सीधा लग सकता है। सड़क का नाम देखें।','ಸಣ್ಣ ತಿರುವು ನೇರವಾಗಿ ಕಾಣಬಹುದು. ರಸ್ತೆಯ ಹೆಸರು ಗಮನಿಸಿ.','Halka turn straight lag sakta hai. Road ka naam dekho.'],
     turn:['Match the next road name to the turn on the map.','अगली सड़क का नाम नक्शे पर मोड़ से मिलाएँ।','ಮುಂದಿನ ರಸ್ತೆಯ ಹೆಸರನ್ನು ನಕ್ಷೆಯ ತಿರುವಿನೊಂದಿಗೆ ಹೋಲಿಸಿ.','Agli road ka naam map ke turn se match karo.']
   };
   return pick(...hints[t.kind]);
 }
 function direction(t,i=t.correct){
   const word=t.choices[i];
   if(state.language==='en')return word;
   const left=/left/i.test(word);
   if(word==='Straight')return pick(word,'सीधे जाएँ','ನೇರವಾಗಿ ಹೋಗಿ','Seedha jao');
   if(word==='U-turn')return pick(word,'यू टर्न लें','ಯು ಟರ್ನ್ ತೆಗೆದುಕೊಳ್ಳಿ','U-turn lo');
   if(word.startsWith('Exit'))return pick(word,'निकास '+word.slice(5),'ನಿರ್ಗಮನ '+word.slice(5),'Exit '+word.slice(5));
   if(t.structure)return i?pick(word,t.structure+' लें',t.structure+' ಆಯ್ಕೆ ಮಾಡಿ',t.structure+' lo'):pick(word,t.structure+' से अलग रास्ता लें',t.structure+' ಬಿಟ್ಟು ಹೋಗಿ',t.structure+' bypass karo');
   const side=left?pick('','बाएँ','ಎಡಕ್ಕೆ','left'):pick('','दाएँ','ಬಲಕ್ಕೆ','right');
   if(/Bear/.test(word))return pick(word,'हल्का '+side+' मुड़ें','ಸ್ವಲ್ಪ '+side+' ತಿರುಗಿ','Thoda '+side+' lo');
   return pick(word,side+' मुड़ें',side+' ತಿರುಗಿ',side+' lo');
 }
 function instruction(t){return direction(t)+(t.road==='Next junction'?'': ' · '+t.road)}
 function feedback(t,i){
   const ok=t.correct===i;
   if(state.language==='en'){
     const road=t.road==='Next junction'?'':' for '+t.road;
     const action=direction(t);
     if(ok)return 'Correct. '+action+road+'.';
     if(t.kind==='bear'&&direction(t,i)==='Straight')return action+road+'. The slight bend is easy to miss.';
     if(t.kind==='fork')return action+road+'. Remember which branch you need before the split.';
     if(t.kind==='tight'&&Number.isFinite(t.angle))return action+road+'. Watch the '+Math.round(Math.abs(t.angle))+'° bend.';
     if(t.kind==='circle')return 'Count from the entry. Take '+action.toLowerCase()+road+'.';
     return action+road+'. You picked “'+direction(t,i)+'”.';
   }
   return (ok?pick('Correct. ','सही। ','ಸರಿ. ','Sahi. '):pick('You chose '+direction(t,i).toLowerCase()+'. Try this instead. ','आपने चुना '+direction(t,i)+'। सही रास्ता है ','ನಿಮ್ಮ ಆಯ್ಕೆ '+direction(t,i)+'. ಸರಿಯಾದ ದಾರಿ ','Aapne '+direction(t,i)+' chuna. Agli baar '))+instruction(t)+'.';
 }
 function brief(n){
   return pick('I found '+n+' decisions. I’ll give you a clue before each practice turn.',n+' मोड़ मिले। हर अभ्यास से पहले एक संकेत मिलेगा।',n+' ತಿರುವುಗಳಿವೆ. ಅಭ್ಯಾಸದ ಮೊದಲು ಸುಳಿವು ಕೊಡುತ್ತೇನೆ.',n+' turns mile. Practice se pehle ek hint milega.');
 }
 function summary(score,total){
   return pick('You got '+score+' out of '+total+' right.'+(score<total?' Try the missed turns again.':' Well done!'),total+' में से '+score+' सही।',total+' ರಲ್ಲಿ '+score+' ಸರಿ.',total+' mein se '+score+' sahi.');
 }
 function debrief(turns,missed){
   if(!turns.length||state.mode==='off')return '';
   if(!missed.length)return pick('You remembered every turn. Try the next run without coaching.','हर उत्तर सही है। अगली बार बिना संकेत के कोशिश करें।','ಎಲ್ಲವೂ ಸರಿಯಾಗಿದೆ. ಮುಂದಿನ ಬಾರಿ ಸುಳಿವು ಇಲ್ಲದೆ ಪ್ರಯತ್ನಿಸಿ.','Sab sahi! Agli baar bina hint ke try karo.');
   const t=missed[rank(missed)[0]];
   return pick('Review first','पहले दोहराएँ','ಮೊದಲು ಅಭ್ಯಾಸ ಮಾಡಿ','Pehle revise karo')+' · '+instruction(t)+'. '+tip(t);
 }
 function intro(t){
   if(!t)return tip(t);
   const count=state.stats[t.kind]?.misses||0;
   return (count&&recall(t)<.55?pick('You missed this type before. ','पहले ऐसा मोड़ छूटा था। ','ಹಿಂದೆ ಇಂತಹ ತಿರುವು ತಪ್ಪಿತ್ತು. ','Pehle aisa turn miss hua tha. '):'')+tip(t);
 }
 function preview(t){
   return t?(t.road==='Next junction'?'':pick('Next up, ','आगे, ','ಮುಂದೆ, ','Aage, ')+t.road+'. ')+intro(t):tip(t);
 }
 const synth=window.speechSynthesis;
 const locales={en:'en-IN',hi:'hi-IN',kn:'kn-IN',mix:'en-IN'};
 let speaking=false,error='',current=null;
 function voice(){
   const lang=locales[state.language];
   const voices=synth?.getVoices().filter(v=>v.localService)||[];
   return voices.find(v=>v.lang.replace('_','-')===lang)||voices.find(v=>v.lang.startsWith(lang.slice(0,2)));
 }
 synth?.addEventListener('voiceschanged',()=>update());
 synth?.getVoices();
 function stop(){
   if(!current)return;
   current=null;speaking=false;synth.cancel();update();
 }
 function speak(text,manual=false){
   stop();error='';
   if(!manual&&(state.mode!=='voice'||muted||document.hidden))return;
   const speaker=voice();
   if(!speaker){error='Voice unavailable on this device. Captions are on.';update();return}
   const u=new SpeechSynthesisUtterance(text.replaceAll(' · ','. ').replace(/(\d+) m\b/g,'$1 metres'));
   u.lang=speaker.lang;u.voice=speaker;u.rate=1.01;current=u;
   u.onend=u.onerror=e=>{
     if(current!==u)return;
     if(e.type==='error')error='Voice unavailable. Follow the captions.';
     speaking=false;current=null;update();
   };
   try{speaking=true;synth.speak(u);update()}catch{error='Voice unavailable.';stop()}
 }
 function settings(changes){stop();error='';Object.assign(state,changes);update(true)}
 function demo(){
   speak(pick('Your driving coach is ready. Watch for the next fork.','आपका कोच तैयार है। अगले मोड़ पर ध्यान दें।','ನಿಮ್ಮ ಕೋಚ್ ಸಿದ್ಧವಾಗಿದೆ. ಮುಂದಿನ ತಿರುವು ಗಮನಿಸಿ.','Coach ready hai. Agle turn par dhyaan do.'),true)
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',stop);
 return {scan,rank,tip,intro,preview,brief,summary,debrief,direction,instruction,feedback,record,reset,settings,stop,speak,demo,voice,recall,known,
   get mode(){return state.mode},get language(){return state.language},get count(){return state.count},
   get speaking(){return speaking},get error(){return error},
   subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},snapshot:()=>revision};
})();
