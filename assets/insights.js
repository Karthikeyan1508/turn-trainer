// Preserve existing junction recordings when upgrading from earlier versions.
const Insights=(()=>{
 const key='turn-trainer.junctions.v1';
 let records=sites.map(()=>null);
 try{
   const saved=JSON.parse(localStorage.getItem(key));
   records=sites.map((_,i)=>{
     const a=saved?.[i]?.last;
     return a&&['a','b'].includes(a.b)&&Number.isFinite(a.ms)&&Number.isFinite(a.start)&&Array.isArray(a.samples)?a:null;
   });
 }catch{}
 return {previous:i=>records[i],save(i,attempt){
   records[i]=attempt;
   try{localStorage.setItem(key,JSON.stringify(records.map(last=>({last}))))}catch{}
 }};
})();
