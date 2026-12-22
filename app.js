const $ = selector => document.querySelector(selector);
const app = $('#app');
const panels = { choose: $('#ask'), result: $('#feedback'), air: $('#player'), live: $('#player') };
const track = $('#track');
const length = track.getTotalLength();
$('#trail').setAttribute('d', track.getAttribute('d'));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let animation;
let audio;
let muted = false;
let noticeTimer;
let world;
let route;
let cockpit = false;
let driveLength,site,overview,api,loadingMap=false,driveFrame;
const sites=[
 {id:'approach',name:'Hebbal Flyover',goal:'Nagawara',from:'Airport Road',answer:'a',b:'Flyover',split:150,
  heading:167,origin:{lat:13.047604,lng:77.592129},destination:{lat:13.042013,lng:77.59429},
  title:'Take the left exit',hint:'Stay left of the striped divider for Outer Ring Road toward Nagawara.',
  local:[[0,0],[0,95],[-7,166],[-41,226],[-234,434],[-397,552]]},
 {id:'domlur',name:'Domlur Flyover',goal:'Indiranagar',from:'Koramangala',answer:'b',b:'Flyover',split:132,
  heading:4,origin:{lat:12.957075,lng:77.64135},destination:{lat:12.963648,lng:77.641567},
  title:'Take the flyover',hint:'From Koramangala, stay on the ramp over Old Airport Road toward 100 Feet Road.',
  local:[[0,0],[0,122],[14,288],[35,409],[26,713]]},
 {id:'krpuram',name:'KR Puram Bridge',goal:'Hoskote',from:'Tin Factory',answer:'b',b:'Bridge',split:204,
  heading:64,origin:{lat:12.996226,lng:77.667564},destination:{lat:13.000271,lng:77.67642},
  title:'Stay on the bridge',hint:'Take the rising road toward Hoskote. The left branch stays at street level.',
  local:[[0,0],[0,130],[3,280],[-5,565],[-12,970]]}
];
function localLine(s){
 return s.local.map(([x,z])=>[s.origin.lng+x/108350,s.origin.lat+z/111195]);
}
const leftArrow=$('.overlay path').getAttribute('d');
function select(i){
  reset();
  site=sites[i];route=site.route;
  overview={lookAt:pointForMap(site),distanceM:840,heading:site.heading,pitch:-55};
  $('#site').textContent=site.name;$('#count').textContent=String(i+1).padStart(2,'0')+'  /  '+String(sites.length).padStart(2,'0');
  $('#approachLabel span').textContent='From '+site.from;
  document.title='Turn Trainer · '+site.name;
  $('#places').ariaLabel='Choose junction · '+site.name;
  $('#driver img').src='assets/'+site.id+'.png';
  $('#driver img').alt='Illustrated approach to '+site.name+' from '+site.from;
  $('#ask em').textContent=site.goal;
  $('.choice[data-branch=b] span').textContent=site.b;
  $('.anchor.b').ariaLabel='B, take the '+site.b.toLowerCase();
  $('.anchor.b').style.top=i===0?'48.5%':i===1?'55%':'50%';
  $('.anchor.a').style.top=i===0?'55.4%':i===1?'59%':'61%';
  $('#feedback h2').textContent=site.title;$('#feedback p').textContent=site.hint;
  $('.overlay path').setAttribute('d',i===0?leftArrow:'M925 931 L1038 549 988 571 1089 475 1145 565 1090 547 1167 931Z');
  setConnection();
  if(api)report();
}
function pointForMap(s){return {lat:(s.origin.lat+s.destination.lat)/2,lng:(s.origin.lng+s.destination.lng)/2}}
TurnUI.junctions({sites,select,current:()=>sites.indexOf(site)});
$('#prevSite').onclick=()=>select((sites.indexOf(site)+sites.length-1)%sites.length);
$('#nextSite').onclick=()=>select((sites.indexOf(site)+1)%sites.length);
$('#next').onclick=()=>select((sites.indexOf(site)+1)%sites.length);
let bearing;
let saved = false;
let connecting = false;
let run = 0;

function notify(message) {
  clearTimeout(noticeTimer);
  $('#notice').textContent = message;
  noticeTimer = setTimeout(() => $('#notice').textContent = '', 4800);
}

function chime(notes) {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  audio.resume().catch(() => {});
  notes.forEach((frequency, i) => {
    const tone = audio.createOscillator();
    const level = audio.createGain();
    const start = audio.currentTime + i * .105;
    tone.frequency.value = frequency;
    level.gain.setValueAtTime(.001, start);
    level.gain.exponentialRampToValueAtTime(.075, start + .018);
    level.gain.exponentialRampToValueAtTime(.001, start + .34);
    tone.connect(level).connect(audio.destination);
    tone.start(start);
    tone.stop(start + .36);
  });
}

function setStage(stage) {
  app.dataset.stage = stage;
  $('#switchView').hidden = stage !== 'live';
  for (const panel of Object.values(panels)) panel.hidden = panel !== panels[stage];
  $('#mode').textContent = stage === 'air' ? 'Simulated replay' : 'Simulated view';
}

function choose(branch) {
  if (app.dataset.stage !== 'choose') return;
  const correct = branch === site.answer;
  $('.verdict').classList.toggle('miss', !correct);
  $('.verdict use').setAttribute('href', correct ? '#check' : '#x');
  $('.verdict span').textContent = correct ? 'Correct choice' : 'You chose the '+(branch==='a'?'left exit':site.b.toLowerCase());
  setStage('result');
  chime(correct ? [523, 659, 784] : [392, 294]);
}
for (const button of document.querySelectorAll('[data-branch]')) {
  const branch = button.dataset.branch;
  button.onclick = () => choose(branch);
  const choice = $('.choice[data-branch="' + branch + '"]');
  const highlight = enabled => {
    choice.classList.toggle(branch + '-hover', enabled);
    choice.classList.toggle('lit', enabled);
  };
  button.onpointerenter = () => highlight(true);
  button.onpointerleave = () => highlight(false);
}

function stopPlayback() {
  run++;
  cancelAnimationFrame(animation);
  driveFrame=null;
  app.classList.remove('cinema');
}

function reset() {
  stopPlayback();
  setStage('choose');
  document.querySelectorAll('.choice').forEach(button => button.classList.remove('a-hover','b-hover','lit'));
}

function progress(fraction) {
  $('#progress').style.width = 100 * fraction + '%';
  const live = app.dataset.stage === 'live';
  if (live) {
    const remaining = Math.round(driveLength * (1 - fraction));
    $('#remaining').textContent = remaining + ' m';
    const direction = remaining === 0 ? 'check' : site.answer==='a' && fraction*driveLength<site.split ? 'exit' : 'straight';
    const icon = $('.guidance use');
    if (icon.getAttribute('href') !== '#' + direction) icon.setAttribute('href', '#' + direction);
    const cue = remaining === 0 ? 'Junction cleared' : fraction*driveLength < site.split ? (site.answer==='a'?'Keep left at the fork':'Take the '+site.b.toLowerCase()) : 'Toward '+site.goal;
    if ($('#cue').textContent !== cue) $('#cue').textContent = cue;
    return;
  }
  const cue = fraction < .18 ? 'Approach from the airport' :
    fraction < .7 ? 'Keep left before the flyover' : 'Follow Outer Ring Road toward Nagawara';
  if ($('#cue').textContent !== cue) $('#cue').textContent = cue;
}

function playIllustration() {
  setStage('air');
  $('#camera').textContent = 'Aerial replay';
  const start = performance.now();
  $('#trail').style.strokeDasharray = length;
  // Keep the last point inside the visible crop on portrait screens.
  const bounds = $('#aerial').getBoundingClientRect();
  const clip = Math.max(0, -bounds.left) * 1672 / bounds.width;
  const visibleLength = length - Math.max(0, clip - 12);
  function draw(now) {
    const fraction = reduceMotion.matches ? 1 : Math.min(1, Math.max(0, now - start - 300) / 7400);
    const distance = fraction * visibleLength;
    const point = track.getPointAtLength(distance);
    const before = track.getPointAtLength(Math.max(0, distance - 5));
    const angle = Math.atan2(point.x - before.x, before.y - point.y) * 180 / Math.PI;
    $('#locator').setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ') rotate(' + angle + ')');
    $('#trail').style.strokeDashoffset = length - distance;
    progress(fraction);
    if (fraction < 1) animation = requestAnimationFrame(draw);
  }
  draw(start);
}

// Sample by metres along the Mappls polyline. Looking ahead through a bend
// avoids sudden changes in heading at the joints between straight segments.
function pointAt(metres) {
  const distance = Math.max(0, Math.min(metres, route.at(-1).distance));
  const end = route.findIndex((point, index) => index > 0 && point.distance >= distance);
  const a = route[end - 1];
  const b = route[end];
  const t = (distance - a.distance) / (b.distance - a.distance);
  return {lng:a.lng + t * (b.lng - a.lng), lat:a.lat + t * (b.lat - a.lat)};
}

function driveCamera(metres) {
  const eye = Math.max(0, metres - (cockpit ? 0 : 28));
  const {lng,lat} = pointAt(eye);
  const heading = bearing(pointAt(eye - 10), pointAt(eye + (cockpit ? 28 : 50)));
  const ground = world.groundDrawnAt(lng, lat);
  const road = world.roadHeightAt(lng, lat, { heading }) ?? ground;
  // Give the camera clearance above buses and the elevated road deck.
  const altitudeM = Math.max(ground, road,world.groundHeightAt(lng,lat)) + (cockpit ? 6 : 44);
  world.setCamera({
    position: {lng, lat, altitudeM, altitudeRef:'sea'},
    heading, pitch: cockpit ? -10 : -37, roll:0, fovDeg:cockpit ? 58 : 49
  });
}

function replay(){
  stopPlayback();chime([523]);
  const current=run;
  const source=route?'Mappls route':'Local route';
  try{
    driveLength=TurnDrive.start(site,route?route.map(p=>[p.lng,p.lat]):localLine(site));
    app.classList.add('cinema');setStage('live');
    let elapsed=0,previous=null,paused=false;
    const duration=driveLength*54;
    const pause=$('#pause'),seek=$('#seek');
    function updatePause(){
      pause.ariaLabel=pause.title=paused?'Play':'Pause';
      $('#pause use').setAttribute('href',paused?'#play':'#hold');
    }
    updatePause();
    pause.onclick=()=>{
      if(current!==run)return;
      paused=!paused;updatePause();
      if(paused){cancelAnimationFrame(animation);driveFrame()}
      else{
        if(elapsed>=duration)elapsed=0;
        previous=null;animation=requestAnimationFrame(draw);
      }
    };
    seek.oninput=()=>{
      if(current!==run)return;
      elapsed=duration*Number(seek.value)/1000;
      previous=null;driveFrame();
    };
    driveFrame=(delta=0)=>{
      const f=elapsed/duration;
      seek.value=Math.round(f*1000);
      $('#camera').textContent=source+' · '+(cockpit?'Driver':'Chase')+' · Simulation';
      $('#switchView').textContent=cockpit?'Chase':'Driver';
      TurnDrive.draw(driveLength*f,cockpit,delta);
      progress(f);
    };
    function draw(t){
      if(current!==run)return;
      const delta=previous===null?0:t-previous;
      if(!$('dialog[open]')&&!document.hidden)elapsed=Math.min(duration,elapsed+Math.min(850,delta));
      previous=t;
      driveFrame(elapsed>=duration?0:delta);
      if(elapsed<duration)animation=requestAnimationFrame(draw);
      else{paused=true;updatePause()}
    }
    driveFrame();animation=requestAnimationFrame(draw);
  }catch(e){
    reset();
    if(site===sites[0])playIllustration();else setStage('result');
    notify('3D needs WebGL. Try a browser with hardware acceleration.');
  }
}
window.addEventListener('resize',()=>driveFrame?.());
async function openMap(){
  if(!route||!api||loadingMap)return;
  stopPlayback();
  const current=run;
  const connection=api;
  loadingMap=true;setConnection();
  try{
    if(!world){
      const engine=await import('./assets/immersive/mappls-immersive.js');
      if(!engine.isSupported())throw Error();
      const view=await loadScene(engine,connection.key);
      if(connection!==api){view.destroy();return}
      world=view;world.setPaused(true);
    }
    if(current!==run)return;
    for(const layer of ['traffic','life','transitVehicles'])world.setLayerVisible(layer,false);
    // Keep the previous view visible until terrain arrives at the new camera.
    const deadline=performance.now()+8500;
    for(let frame=0;performance.now()<deadline||frame<5;frame++){
      if(current!==run||connection!==api)return;
      driveCamera(0);
      world.step(0);
      if(frame>=5&&world.isSettled())break;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
  }catch{
    if(run===current)notify('Mappls 3D unavailable. Use Drive in 3D for the local rehearsal.');
    return;
  }finally{loadingMap=false;setConnection()}
  if(current===run)mapReplay();
}
function mapReplay() {
  stopPlayback();
  const current = run;
  setStage('live');
  $('#camera').textContent = cockpit ? 'Mappls World · Street view' : 'Mappls World · Aerial view';
  $('#switchView').textContent = cockpit ? 'Aerial' : 'Street';
  const start = 0;
  const offset = route[start].distance;
  driveLength = route.at(-1).distance - offset;
  progress(0);
  try {
    const drive = route.slice(start).map(point => [point.lng, point.lat]);
    // Unlike the navigation carpet, this line is depth-tested behind solid geometry.
    world.removeLine('exit');
    world.addLine('exit', drive, {
      color: '#bbff55', widthPx: 4, widthM: .46,
      casing: '#39492c', seeThrough: false, onTop: false, opacity: 1
    });
    world.setLayerVisible('traffic', false);
    world.setLayerVisible('life', false);
    world.setPaused(true);
    let previous = performance.now();
    let elapsed = 0;
    const duration = cockpit ? 18000 : 22000;
    function draw(now) {
      if (current !== run) return;
      try {
        const delta = Math.min(800, Math.max(0, now - previous));
        previous = now;
        elapsed += delta;
        const t = Math.min(1, elapsed / duration);
        // Ease into and out of the drive, keeping a steady pace at the fork.
        const fraction = t - .35 * Math.sin(2 * Math.PI * t) / (2 * Math.PI);
        driveCamera(offset + fraction * driveLength);
        world.step(0);
        progress(fraction);
        if (t < 1) animation = requestAnimationFrame(draw);
      } catch { failLive(); }
    }
    draw(previous);
  } catch { failLive(); }
}
$('#native').onclick=openMap;
$('#replay').onclick=replay;
$('#again').onclick=()=>app.dataset.stage==='live'&&!driveFrame?mapReplay():replay();
$('#switchView').onclick = () => {
  cockpit = !cockpit;
  if(driveFrame)driveFrame();else mapReplay();
};
document.querySelectorAll('[data-reset]').forEach(button => button.onclick = reset);

$('#audio').onclick = () => {
  muted = !muted;
  if(muted)Coach.stop();
  $('#audio use').setAttribute('href', muted ? '#mute' : '#sound');
  $('#audio').ariaLabel = $('#audio').title = muted ? 'Enable sound' : 'Mute sound';
  if (!muted) chime([660]);
};
$('#screen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { notify('Use your browser’s full-screen control.'); }
};
document.onfullscreenchange = () => {
  const full = !!document.fullscreenElement;
  $('#screen use').setAttribute('href', full ? '#shrink' : '#expand');
  $('#screen').ariaLabel = $('#screen').title = full ? 'Exit full screen (F)' : 'Full screen (F)';
};
$('#info').onclick = () => $('#guide').showModal();
$('#connect').onclick = () => $('#settings').showModal();
document.querySelectorAll('.close').forEach(button => button.onclick = () => button.closest('dialog').close());
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
});
document.addEventListener('keydown', event => {
  if (app.dataset.stage === 'journey'||$('[role="menu"]')||event.defaultPrevented) return;
  if (!event.key || event.repeat || event.ctrlKey || event.metaKey || event.altKey || $('dialog[open]')) return;
  switch (event.key.toLowerCase()) {
    case '1':case '2':case '3': select(Number(event.key)-1);break;
    case 'a': case 'arrowleft': choose('a'); break;
    case 'b': case 'arrowright': choose('b'); break;
    case 'r': reset(); break;
    case 'f': $('#screen').click(); break;
    case ' ':
      if (app.dataset.stage === 'choose') return;
      event.preventDefault();
      $('#again').click();
  }
});

function setConnection() {
  const ready=Boolean(route);
  app.classList.toggle('ready', ready);
  app.classList.toggle('loading', connecting);
  $('#disconnect').hidden = !api;
  $('#keyEntry').hidden = $('#activate').hidden = Boolean(api) || connecting;
  $('#activate').disabled = $('#key').disabled = Boolean(api) || connecting;
  $('#retry').hidden = !saved || Boolean(api) || connecting;
  $('#forget').hidden = !saved || connecting;
  $('#activate').textContent = saved ? 'Replace saved key' : 'Save and connect';
  $('#connectionLabel').textContent = connecting ? 'Checking routes…' : ready ? 'Mappls World · Ready' : 'Mappls World';
  $('#connect').title = ready ? '3D replay connected' : 'Connect Mappls World';
  $('#replay span').textContent='Drive in 3D';
  $('#native').hidden=!ready;$('#native').disabled=loadingMap;
  $('#native span').textContent=loadingMap?'Loading…':'Mappls 3D';
}
function disconnect() {
  if (app.dataset.stage === 'live') reset();
  const previous = world;
  world = route = api = null;
  sites.forEach(s=>delete s.route);
  previous?.destroy();
  $('#world').replaceChildren();
  $('#status').textContent = '';
  setConnection();
}
function failLive(){
  const previous=world;world=null;
  if(app.dataset.stage==='live'&&!driveFrame)replay();
  previous?.destroy();
  document.dispatchEvent(new Event('world-interrupted'));
  notify('Mappls 3D interrupted. The local rehearsal is available.');
}
$('#disconnect').onclick = () => {
  disconnect();
  $('#settings').close();
  notify('Using local routes for this session.');
};
function loadScene(engine, apiKey, camera=overview, limit=90000) {
  return new Promise((resolve, reject) => {
    const view = new engine.ImmersiveView('world', {
      apiKey, baseUrl: 'https://api.mappls.world', camera,
      quality: 'auto', maxPixelRatio: 1, labels: false, interactive: false,
      weather: 'fair', lighting: 'day', restFps: 4
    });
    const timeout = setTimeout(() => {
      view.destroy();
      reject(new Error('The 3D view timed out. Check your connection and 3D access.'));
    }, limit);

    const ready = () => {
      clearTimeout(timeout);
      resolve(view);
    };
    view.on('firstpicture', ({imagery}) => {
      if (imagery) ready();
    });
    view.on('load', ready);
    view.on('contextlost', () => {
      if (world === view) failLive();
    });
    view.on('error', ({ message }) => {
      if (!/unauthorized|forbidden|401|403|webgl|context lost/i.test(message)) return;
      clearTimeout(timeout);
      if (world === view) failLive();
      else {
        view.destroy();
        reject(new Error('3D access failed. Check the key and WebGL support.'));
      }
    });
  });
}
function report(){
  $('#status').textContent=route?site.name+' · '+Math.round(route.at(-1).distance)+' m · '+sites.filter(s=>s.route).length+' of 3 routes connected.':'Local route for this junction. Reconnect to retry.';
}
async function connect(apiKey) {
  const sdk=await import('./assets/sdk/api.js');
  const client=new sdk.MapplsClient({apiKey,baseUrl:'https://api.mappls.world'});
  const results=await Promise.allSettled(sites.map(async s=>{
    const {origin,destination}=s;
    const {routes}=await client.routes.directions({origin,destination,profile:'car'},{signal:AbortSignal.timeout(12000)});
    const line=sdk.decodePolylineToLngLat(routes[0].geometry), path=[];
    path.stats={distance:routes[0].distanceM,seconds:routes[0].durationS,line};
    for(const [lng,lat] of line){
      const prev=path.at(-1),step=prev?sdk.distanceM(prev,{lng,lat}):0;
      if(!prev||step>.01)path.push({lng,lat,distance:(prev?.distance??0)+step});
    }
    const d=path.at(-1).distance;
    if(path.length<3||sdk.distanceM(origin,path[0])>70||sdk.distanceM(destination,path.at(-1))>80||
       d<550||d>(s===sites[2]?1220:925))throw Error('Unexpected approach');
    if(s===sites[0]&&!path.some(p=>sdk.distanceM(p,{lat:13.043902,lng:77.592559})<135))throw Error('Unexpected exit');
    return path;
  }));
  if(!results.some(r=>r.status==='fulfilled'))throw Error('Routes unavailable');
  api={key:apiKey,client,sdk};bearing=sdk.bearingDeg;
  results.forEach((result,i)=>sites[i].route=result.value);
  document.dispatchEvent(new Event('routes-ready'));
  route=site.route;report();
}
async function keySettings(method, body) {
  const response = await fetch('/settings/mappls', {
    method, body, cache:'no-store', headers:{'X-Turn-Trainer':'settings'}
  });
  if (!response.ok) throw new Error('Local settings unavailable');
  return response.text();
}

async function startConnection(newKey) {
  if (connecting || api) return;
  connecting = true;
  setConnection();
  $('#status').textContent = 'Checking the route with Mappls…';
  try {
    const key = newKey || await keySettings('GET');
    if (!newKey) saved = Boolean(key);
    if (!key) {
      $('#status').textContent = '';
      return;
    }
    await connect(key);
    if (newKey) {
      try {
        await keySettings('PUT', key);
        saved = true;
      } catch {
        $('#status').textContent = 'Connected for this session. Restart the local server to enable saving.';
        return;
      }
    }
    if ($('#settings').open) $('#settings').close();
    if (newKey) notify('Mappls World connected and saved on this computer.');
  } catch (error) {
    disconnect();
    const known = /^(The 3D|3D access|Mappls returned|This device)/.test(error.message);
    $('#status').textContent = known ? error.message : 'Could not load the route. Check internet access, key permissions and allowed origin ' + location.origin + '.';
    if (saved && !$('#settings').open) notify('Using local routes. Open Mappls World to retry.');
  } finally {
    connecting = false;
    setConnection();
  }
}
$('#setup').onsubmit = event => {
  event.preventDefault();
  const key = $('#key').value.trim();
  $('#key').value = '';
  if (!/^mpk_[A-Za-z0-9_-]+$/.test(key) || key.length > 512) {
    $('#status').textContent = 'Enter a publishable key starting with mpk_.';
    return;
  }
  startConnection(key);
};
$('#retry').onclick = () => startConnection();
$('#forget').onclick = async () => {
  connecting = true;
  setConnection();
  try {
    await keySettings('DELETE');
    saved = false;
    disconnect();
    $('#status').textContent = 'Saved key removed from this computer.';
  } catch {
    $('#status').textContent = 'Could not remove the saved key. Check the local server.';
  } finally {
    connecting = false;
    setConnection();
  }
};
select(0);
TurnDrive.prefetch();
if (location.protocol === 'file:') {
  $('#activate').hidden = $('#keyEntry').hidden = true;
  $('#status').textContent = 'Local 3D rehearsals work offline. For Mappls routes, run Start Turn Trainer.cmd and open http://localhost:4173.';
} else {
  startConnection();
}


