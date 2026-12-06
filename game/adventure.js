import { loadCityLife, saveCityLife, mergeCityLife, CITY_LIFE_KEY, advanceDayEvent, resetNextDay } from './city-life.js';
import { getDiscovery, discoveriesForVenue, DISCOVERIES, STORIES, getStory } from './city-content.js';
import { pickEarlyLesson } from './preschool.js';
import { CITY_RADIO_STATIONS } from './audio.js';

const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PICTURES = { square:'⛲', academy:'🏫', recess:'🏀', park:'🌳', library:'📚', riverside:'🌉', museum:'🦕', cityhall:'🏛️', cafe:'☕', clinic:'🩺', police:'🚓', fire:'🚒', zoo:'🦒', home:'🏠' };
const SHORT_NAMES = {square:'Town',academy:'School',recess:'Play',park:'Park',library:'Books',riverside:'River',museum:'Museum',cityhall:'City Hall',cafe:'Café',clinic:'Doctor',police:'Police',fire:'Fire station',zoo:'Zoo',home:'Home'};
const EARLY_STATION_NAMES = {'museum-fossils':'Fossils','museum-space':'Moon','museum-inventions':'Machines','museum-art':'Art','museum-earth':'Rocks','museum-history':'Long ago','cityhall-vote':'Choose','cityhall-services':'Our places','cityhall-listening':'Listen','cafe-study':'Study','cafe-music':'Music','clinic-heart':'My heart','clinic-lungs':'Breathing','clinic-bones':'Bones','police-crossing':'Cross safely','police-help':'Ask for help','fire-equipment':'Firefighters','fire-exit':'A safe way out','zoo-elephant':'Elephant','zoo-giraffe':'Giraffe','zoo-penguin':'Penguin','zoo-tiger':'Tiger','zoo-tortoise':'Tortoise','zoo-habitats':'Animal homes','home-homework':'Homework','home-story':'Story','home-bed':'Bed'};
const HELP_LABELS = {guided:'Show me each step',balanced:'Help when I need it',independent:'Let me explore'};
const NOTE_NAMES = ['Do','Re','Mi','So','La'];
const NOTE_PITCHES = [0,1,2,4,5];
const NOTE_COLORS = ['#d96d60','#e9b34b','#6ba87b','#579eb8','#a17fc2'];
const SUBJECT_NAMES = {math:'Counting',reading:'Words & pictures',science:'Animals & my body',geography:'My world'};

export function basketballWindow(age, misses = 0, guided = false) {
  return guided || age === 3 ? 1 : Math.min(.43, (age === 5 ? .24 : .14) + Math.min(3,misses)*.045);
}
export function makeMelody(seed, age = 5) {
  let n = (Number(seed) || 1) >>> 0;
  const length = age === 3 ? 2 : age === 5 ? 3 : 4;
  return Array.from({length},()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n%(age===3?3:5);});
}

/** New city activities use the existing movement, dialogs and renderer. */
export function createAdventure(bridge) {
  const {world,population,audio} = bridge;
  let life = loadCityLife(bridge.storage);
  let activeName = bridge.getState().selected;
  let clock = 0, saveClock = 0, encounterClock = 0, round = 0;
  let bellAnnounced = '', basketball = null, transport = null, pending = null;
  let seated = false, seatExit = null, activitySequence = null, storySession = null;
  let musicGeneration = 0, musicTimers = [], activeTune = '', restoreMusicInputs = null;
  const overlay = document.createElement('section');
  overlay.id='city-game-overlay'; overlay.className='city-game-overlay'; overlay.hidden=true;
  overlay.setAttribute('aria-label','Current activity'); $('#hud').append(overlay);
  const dayButton = document.createElement('button');
  dayButton.id='day-plan-btn'; dayButton.className='day-plan-btn'; dayButton.onclick=openDay;
  $('.mission-card').prepend(dayButton);
  const current = () => life.profiles[activeName];
  const age = () => current()?.ageBand || 5;
  const guided = () => current()?.helpMode === 'guided';
  const day = () => current().day;
  const refresh = () => { updateDayButton(); bridge.refresh?.(); };
  const storeKey=(bridge.preview?'preview.':'')+CITY_LIFE_KEY;
  addEventListener('storage',event=>{
    if(event.key!==storeKey||!event.newValue||event.newValue.length>500000)return;
    try{life=mergeCityLife(life,JSON.parse(event.newValue),{activeProfile:activeName});save();setAgeStyles();refresh();}catch{/* Keep the current adventure usable. */}
  });
  function save(preferenceChanges = {}) {
    const result=saveCityLife(bridge.storage,life,{activeProfile:activeName,preferenceChanges});
    life=result.data; if(!result.saved) $('#save-note').textContent='Progress lasts for this visit · saving is unavailable';
    return result.saved;
  }
  function event(type, extra={}) { current().day=advanceDayEvent(day(),{type,...extra}); save(); refresh(); }
  function markDiscovery(id) {
    const fresh=!current().discovered.includes(id);
    if(fresh)current().discovered.push(id);
    current().day=advanceDayEvent(day(),{type:'complete',id}); save(); refresh();
    if(fresh){audio.note(2,.16);bridge.toast('A new discovery in your passport!');}
    return fresh;
  }
  function updateDayButton() {
    if(!current())return;
    const d=day(), symbol=d.slept?'🌙':d.bellReady?'🔔':'☀️';
    dayButton.innerHTML=`<span aria-hidden="true">${symbol}</span><span>${age()===3?'My day':`Day ${d.day} · My day`}</span><span aria-hidden="true">›</span>`;
    dayButton.setAttribute('aria-label',d.bellReady&&!d.slept?'School bell: open my day':'Open my day');
    dayButton.classList.toggle('bell-ready',d.bellReady&&!d.slept);
  }
  function panel(kind,title,html,eyebrow='WONDER CITY') {
    pending=null;cancelMusicAnimation(); bridge.openDialog(kind,title,html,eyebrow);
    document.querySelectorAll('[data-read]').forEach(button=>button.onclick=()=>bridge.speak(button.dataset.read));
  }
  function hearButton(text,label='Hear it') { return `<button class="secondary-btn" data-read="${escape(text)}">🔊 ${label}</button>`; }
  function close() { bridge.closeDialog(); }
  function setAgeStyles() {
    document.body.dataset.playAge=String(age()); document.body.dataset.helpMode=current().helpMode;
    $('#world').dataset.playAge=String(age());
    for(const [id,label] of [['map-btn','Places'],['help-btn','Help'],['pause-btn','Pause']]) {
      const button=$('#'+id); let text=button.querySelector('.control-word');
      if(!text){text=document.createElement('span');text.className='control-word';button.append(text);}text.textContent=label;
    }
    updateDayButton();
  }
  function onStart(name) {
    stopActivities(); activeName=name; saveClock=0; clock=0; encounterClock=0;
    setAgeStyles(); refresh();
  }
  function stopActivities() {
    pending=null; seated=false; activitySequence=null; storySession=null;
    cancelMusicAnimation();audio.stop();activeTune='';
    if(transport)population.releaseVehicle(transport.vehicleId);
    transport=null; basketball=null; overlay.hidden=true;
    document.body.classList.remove('city-playing');
    if(world.basketball)world.basketball.ball.visible=true;
  }
  function onModeChange(next) {
    pending=null;seated=false;seatExit=null;
    if(basketball){basketball=null;overlay.hidden=true;document.body.classList.remove('city-playing');}
    if(transport){population.releaseVehicle(transport.vehicleId);transport=null;overlay.hidden=true;audio.stop();activeTune='';}
    if(!transport&&!basketball)document.body.classList.remove('city-playing');
    if(next==='home'&&day().slept&&world.sleepSpot)bridge.setPosition(world.sleepSpot,world.sleepSpot.rotation??0,world.sleepSpot.y??1);
    refresh();
  }
  function openSettings() {
    const p=current();
    panel('play-settings',`${activeName}’s play settings`,`<p class="dialog-copy">Choose a comfortable starting point. These settings change the pictures, instructions and challenge; they do not measure a child’s ability.</p><fieldset class="play-setting"><legend>Learning stage</legend><div class="choice-grid">${[3,5,7].map(a=>`<button class="picture-choice ${p.ageBand===a?'selected':''}" data-age="${a}"><span class="choice-picture">${a===3?'🌱':a===5?'🌿':'🌳'}</span><b>${a===3?'Early pictures':a===5?'Growing learner':'Independent learner'}</b><small>Age ${a} starting point</small></button>`).join('')}</div></fieldset><fieldset class="play-setting"><legend>How much help?</legend><div class="button-row">${Object.entries(HELP_LABELS).map(([key,label])=>`<button data-help="${key}" class="${key===p.helpMode?'primary':'secondary'}-btn">${label}</button>`).join('')}</div></fieldset><p class="map-footnote">Every task can be heard aloud. There is no time limit for learning and no loss of stars for trying again.</p><div class="button-row"><button class="primary-btn" id="settings-play">Keep playing</button></div>`,'GROWN-UP SETTINGS');
    document.querySelectorAll('[data-age]').forEach(button=>button.onclick=()=>{p.ageBand=Number(button.dataset.age);p.helpMode=p.ageBand===3?'guided':p.ageBand===5?'balanced':'independent';save({ageBand:true,helpMode:true});setAgeStyles();openSettings();});
    document.querySelectorAll('[data-help]').forEach(button=>button.onclick=()=>{p.helpMode=button.dataset.help;save({helpMode:true});setAgeStyles();openSettings();});
    $('#settings-play').onclick=close;
  }
  function openMap(page=0) {
    const places=[...world.landmarks,{id:'recess',label:'Recess Playground',description:'Basketball, rings, slide and swings'}];
    // Familiar destinations come first for early learners, with a manageable page.
    const order=age()===3?['academy','recess','home','zoo','park','museum','cafe','cityhall','clinic','fire','police','library','riverside','square']:[];
    if(order.length)places.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
    const pageSize=age()===3?4:places.length, pages=Math.ceil(places.length/pageSize);
    page=Math.max(0,Math.min(pages-1,page));
    const showing=places.slice(page*pageSize,(page+1)*pageSize);
    panel('city-map',age()===3?'Where shall we go?':'Explore Wonder City',`<p class="dialog-copy">${age()===3?'Touch a picture. I’ll take you there.':'Every marked place is open. Travel here, or walk through the city and enter through the doors.'}</p><div class="place-grid">${showing.map(place=>`<button class="place-card" data-place="${place.id}" aria-label="Go to ${escape(place.label)}"><span class="place-picture" aria-hidden="true">${PICTURES[place.id]||'🏙️'}</span><b>${escape(age()===3?SHORT_NAMES[place.id]||place.label:place.label)}</b>${age()>3?`<small>${escape(place.description||({square:'People, fountain and monuments',academy:'Classroom and school day',park:'Garden and wildlife',library:'Reading with pictures',riverside:'Water and bridges'}[place.id]||'Step inside and discover'))}</small>`:''}</button>`).join('')}</div>${pages>1?`<div class="page-controls"><button id="place-prev" class="secondary-btn" ${page===0?'disabled':''}>← Back</button><span>${page+1} / ${pages}</span><button id="place-next" class="primary-btn" ${page===pages-1?'disabled':''}>More places →</button></div>`:''}<div class="button-row">${hearButton(showing.map(p=>p.label).join('. '),'Hear these places')}<button class="secondary-btn" id="map-day">☀️ My day</button></div>`,'A CITY TO EXPLORE');
    document.querySelectorAll('[data-place]').forEach(button=>button.onclick=()=>{close();if(button.dataset.place==='recess')bridge.changeMode('recess');else bridge.travel(button.dataset.place);});
    if($('#place-prev'))$('#place-prev').onclick=()=>openMap(page-1);
    if($('#place-next'))$('#place-next').onclick=()=>openMap(page+1);
    $('#map-day').onclick=openDay;
    if(guided())bridge.speak('Where shall we go? Touch a picture. '+showing.map(p=>p.label).join('. '));
  }
  function openDay() {
    const d=day(),done=id=>d.completed.includes(id);
    const steps=[['🏫','Learn at school',done('classroom'),'school'],['🏀','Play at recess',done('recess'),'play'],['🚌','Ride home',done('transport'),'ride'],['📗','A little homework',d.homeworkDone,'homework'],['📖','Story time',d.storyRead,'story'],['🌙','Sleep & a new day',d.slept,'sleep']];
    if(age()===3)steps.forEach(step=>{step[1]={school:'School',play:'Play',ride:'Ride home',homework:'Homework',story:'Story',sleep:'Bed'}[step[3]];});
    const suggestion=world.landmarks.filter(p=>!['square','academy','home','riverside'].includes(p.id))[(Math.abs(d.seed||1)+d.day)%Math.max(1,world.landmarks.length-4)];
    panel('my-day',age()===3?'My day':`Your day in Wonder City`,`${d.bellReady&&!d.slept?'<div class="bell-message">🔔 The school bell has rung. Your ride home is ready whenever you are.</div>':'<p class="dialog-copy">Choose what to do next. You can explore freely and come back to your day.</p>'}<div class="day-steps">${steps.map(([symbol,label,complete,id])=>`<button data-day-action="${id}" class="day-step ${complete?'complete':''}"><span aria-hidden="true">${symbol}</span><b>${label}</b><span>${complete?'✓':'›'}</span></button>`).join('')}</div>${suggestion?`<button class="daily-discovery" id="daily-place"><span>${PICTURES[suggestion.id]||'🧭'}</span><span><small>A different discovery each day</small><b>Visit ${escape(suggestion.label)}</b></span><span>↗</span></button>`:''}<div class="button-row"><button id="day-explore" class="primary-btn">🗺️ Explore the city</button>${hearButton('Learn at school. Play at recess. Ride home. Do a little homework. Enjoy a story. Then sleep and begin a new day.','Hear my day')}</div>`,'YOUR OWN PACE');
    document.querySelectorAll('[data-day-action]').forEach(b=>b.onclick=()=>{
      const action=b.dataset.dayAction;
      if(action==='school'){close();bridge.travel('academy');}
      if(action==='play'){close();bridge.changeMode('recess');openBasketballIntro();}
      if(action==='ride')openTransport();
      if(action==='homework'){enterVenue('home');openHomework();}
      if(action==='story'){enterVenue('home');openStory();}
      if(action==='sleep'){enterVenue('home');openBedtime();}
    });
    if(suggestion)$('#daily-place').onclick=()=>{close();bridge.travel(suggestion.id);};
    $('#day-explore').onclick=()=>openMap();
    if(guided())bridge.speak('This is your day. Touch school, play, a ride home, homework, story time, or your bed. You may explore whenever you want.');
  }
  function enterVenue(id) {
    if(!world.scenes[id])return;
    close(); bridge.changeMode(id);
    const info=world.venueInfo[id];
    bridge.say(age()===3?`We’re at ${info.label}. Tap Look around to choose something.`:`Welcome to ${info.label}. ${info.description||'Walk up to a glowing marker, or choose Look around.'}`,true);
    if(guided())openVenue();
  }
  function leaveVenue() {
    const mode=bridge.getState().mode,info=world.venueInfo[mode];
    if(info){close();bridge.changeMode('city',info.citySpawn);bridge.say('Back outside. Choose another place or walk along the paths.',guided());}
  }
  function openVenue() {
    const mode=bridge.getState().mode,info=world.venueInfo[mode];if(!info)return false;
    const stations=world.interactables.filter(p=>p.mode===mode&&p.action.startsWith('discover:'));
    panel('venue',age()===3?'What shall we try?':info.label,`<p class="dialog-copy">${escape(info.description||'Choose something to explore. You can also close this panel and walk around.')}</p><div class="exhibit-grid">${stations.map(point=>{const id=point.action.slice(9),data=getDiscovery(id,age());const symbols={'home-homework':'📗','home-story':'📖','home-bed':'🛏️','cafe-study':'📚','cafe-music':'🎹'};return `<button class="exhibit-card" data-station="${escape(point.id)}"><span aria-hidden="true">${symbols[id]||data?.visual||'🔎'}</span><b>${escape(age()===3?(EARLY_STATION_NAMES[id]||data?.title||point.label):(data?.title||point.label))}</b>${(id==='home-homework'?day().homeworkDone:id==='home-story'?day().storyRead:id==='home-bed'?day().slept:current().discovered.includes(id))?'<small>Done ✓</small>':'<small>Touch to explore</small>'}</button>`;}).join('')}</div><div class="button-row"><button class="secondary-btn" id="venue-walk">👣 Walk around</button><button class="secondary-btn" id="venue-out">🚪 Go outside</button></div>`,PICTURES[mode]+' WONDER CITY');
    document.querySelectorAll('[data-station]').forEach(b=>b.onclick=()=>visitStation(b.dataset.station));
    $('#venue-walk').onclick=close;$('#venue-out').onclick=leaveVenue; return true;
  }
  function visitStation(id) {
    const station=world.interactables.find(p=>p.id===id);if(!station)return;
    close();
    const result=bridge.walkTo({x:station.x,z:station.z});
    if(result==='arrived'){handleAction(station.action);return;}
    if(result){pending={action:station.action,x:station.x,z:station.z,mode:station.mode};bridge.say('Come with me. This activity is over here.',guided());}
    else {bridge.toast('You can open this activity here.');handleAction(station.action);}
  }
  function openDiscovery(id) {
    if(id==='cafe-music')return openMusic();
    if(id==='cafe-study')return openHomework(true);
    if(id==='home-homework')return openHomework();
    if(id==='home-story')return openStory();
    if(id==='home-bed')return openBedtime();
    if(id==='cityhall-vote')return openVote();
    if(id==='clinic-heart')return openCheckup();
    const data=getDiscovery(id,age());if(!data)return;
    renderDiscovery(data);
  }
  function renderDiscovery(data,{onComplete=null,onAnswer=null,eyebrow='LOOK · LISTEN · TRY',footer='Keep exploring'}={}) {
    let answered=false;
    const readout=[age()===3?'':data.fact,data.prompt,...data.choices.map((v,i)=>`${i+1}. ${v}`)].filter(Boolean).join(' ');
    panel('discovery',data.title,`<div class="discovery-art">${data.visual||`<span class="huge-picture">${data.icon||'🔎'}</span>`}</div><p class="discovery-fact">${escape(age()===3?'Look at the picture.':data.fact)}</p><h3 class="discovery-question">${escape(data.prompt)}</h3><div class="choice-grid">${data.choices.map((choice,i)=>`<button class="picture-choice" data-city-answer="${i}"><span class="choice-picture" aria-hidden="true">${data.choiceIcons?.[i]||String.fromCharCode(65+i)}</span><b>${escape(choice)}</b></button>`).join('')}</div><p class="city-feedback" id="city-feedback" role="status">${age()===3?'Touch a picture.':'Take a look. You can listen again.'}</p><div class="lesson-footer">${hearButton(readout,'Hear it again')}<button class="primary-btn" id="discovery-next" hidden>${footer} →</button></div>${age()>=7&&data.sourceUrls?.length?`<details class="source-notes"><summary>Learning sources</summary>${data.sourceUrls.map((url,i)=>`<a href="${escape(url)}" target="_blank" rel="noopener">Source ${i+1} ↗</a>`).join('')}</details>`: ''}`,eyebrow);
    document.querySelectorAll('[data-city-answer]').forEach(button=>button.onclick=()=>{
      if(answered)return;
      if(Number(button.dataset.cityAnswer)!==data.answer){button.classList.add('try-again');$('#city-feedback').textContent=age()===3?'Let’s try the other picture.':`Look again. ${data.description||data.fact}`;bridge.speak($('#city-feedback').textContent);return;}
      answered=true;button.classList.add('correct');document.querySelectorAll('[data-city-answer]').forEach(b=>b.disabled=true);
      $('#city-feedback').textContent=data.explanation;$('#discovery-next').hidden=false;
      if(!onComplete)markDiscovery(data.id);
      onAnswer?.(data.id);
      bridge.speak(data.explanation);
    });
    $('#discovery-next').onclick=()=>{if(!answered)return;if(onComplete)onComplete();else close();};
    bridge.speak(readout);
  }
  function openVote() {
    const choices=age()===3?['A shady tree','A picnic table']:['Shade trees','A wheelchair-friendly path','A picnic area'];
    const symbols=age()===3?['🌳','🧺']:['🌳','🛤️','🧺'];
    const tally=choices.map((_,i)=>1+((Math.abs(day().seed||1)+i*7+round)%4));round++;
    let voted=false;
    panel('city-vote','A voice in our city',`<div class="civic-scene" aria-hidden="true">🏛️ <span>🗳️</span> 🌳</div><p class="dialog-copy">${age()===3?'What would you like in our pretend park? Touch your choice.':'The pretend city council is planning a park. Listen to your neighbors, then add your own vote. People can disagree respectfully.'}</p><div class="neighbor-voices"><p>“A tree would give us shade.” — Maya</p>${age()>3?'<p>“A smooth path would help people with wheels.” — Robin</p><p>“A picnic area would give families a place to eat.” — Eli</p>':''}</div><div class="choice-grid">${choices.map((label,i)=>`<button class="picture-choice" data-vote="${i}"><span class="choice-picture">${symbols[i]}</span><b>${label}</b></button>`).join('')}</div><div id="vote-results" class="vote-results" role="status"></div><div class="button-row">${hearButton('We are choosing something for our pretend park. '+choices.join('. '),'Hear the choices')}<button id="vote-close" class="primary-btn" hidden>Thank you →</button></div><p class="map-footnote">A fictional town activity. Real local decisions follow the rules of that community.</p>`,'CITY HALL · CIVICS');
    document.querySelectorAll('[data-vote]').forEach(button=>button.onclick=()=>{if(voted)return;voted=true;tally[Number(button.dataset.vote)]++;markDiscovery('cityhall-vote');document.querySelectorAll('[data-vote]').forEach(b=>b.disabled=true);$('#vote-results').innerHTML=tally.map((n,i)=>`<div><b>${choices[i]}</b><span class="vote-dots" aria-label="${n} votes">${'● '.repeat(n)}</span><strong>${n}</strong></div>`).join('')+'<p>Every voice was counted. Now we can discuss what the park needs.</p>';$('#vote-close').hidden=false;bridge.speak('Your vote was counted. Every person has a turn to be heard. We can listen kindly even when we choose different things.');});
    $('#vote-close').onclick=close;
    bridge.speak('Welcome to City Hall. Our neighbors have ideas for a pretend park. Which would you choose?');
  }
  function openCheckup(step=0) {
    const steps=[
      {symbol:'🧍',title:'A pretend checkup',text:age()===3?'Stand tall with me. This is a pretend visit.':'A clinician asks how you feel and explains each part of a checkup. Our visit is pretend; it does not check your real health.',button:'I’m ready',voice:'Welcome. We can ask questions. Let’s learn about our bodies together.'},
      {symbol:'🫀',title:'Listen to a heartbeat',text:'Your heart pumps blood around your body. A stethoscope helps a clinician listen to sounds inside the body.',button:'Hear the pretend heartbeat',voice:'Your heart pumps blood. Touch the stethoscope to hear a pretend heartbeat.'},
      {symbol:'🫁',title:'Air goes in and out',text:age()===3?'Our lungs help us breathe. Watch the picture grow and rest.':'Your lungs help oxygen move from the air into your blood. The picture shows air moving in and out.',button:'Watch a breath',voice:'Air goes into the lungs when we breathe in. Air goes out when we breathe out.'},
    ];
    const item=steps[step];
    if(!item)return renderDiscovery(getDiscovery('clinic-heart',age()),{eyebrow:'MY BODY · PRETEND CHECKUP'});
    panel('checkup',item.title,`<div class="checkup-picture" id="checkup-picture" aria-hidden="true">${item.symbol}</div><p class="dialog-copy">${item.text}</p><div class="checkup-steps">${steps.map((s,i)=>`<span class="${i<=step?'done':''}">${s.symbol}</span>`).join('')}</div><div class="button-row"><button id="checkup-do" class="primary-btn">${step===1?'🩺 ':''}${item.button}</button><button id="checkup-next" class="secondary-btn" ${step?'hidden':''}>Next →</button>${hearButton(item.voice)}</div><p class="map-footnote">A pretend learning visit. No measurements or diagnosis are made.</p>`,'WONDER CLINIC');
    $('#checkup-do').onclick=()=>{
      if(step===0)return openCheckup(1);
      audio.unlock();$('#checkup-picture').classList.add(step===1?'heartbeat':'breathing');
      if(step===1)audio.playPattern([0,0,0,0]);
      bridge.speak(item.voice);$('#checkup-next').hidden=false;
    };
    $('#checkup-next').onclick=()=>openCheckup(step+1);bridge.speak(item.voice);
  }
  function sitAt(place) {
    const seat=world.seats?.[place];if(seat){seatExit=seat.exit;bridge.setPosition({x:seat.x,z:seat.z},seat.rotation??Math.PI,seat.y??.7);}
    seated=true;
  }
  function openHomework(cafe=false) {
    if(cafe)sitAt('cafe');
    const count=age()===3?2:3;
    let questions;
    if(age()===3)questions=pickEarlyLesson('math',day().seed+round++).slice(0,count);
    else {
      const eligible=DISCOVERIES.filter(item=>!['cityhall-vote','cafe-music','cafe-study'].includes(item.id));
      const known=eligible.filter(item=>current().discovered.includes(item.id));
      const bank=known.length>=count?known:eligible;
      const offset=(Math.abs(day().seed)+round++)%bank.length;
      questions=Array.from({length:count},(_,i)=>getDiscovery(bank[(offset+i)%bank.length].id,age()));
    }
    activitySequence={type:'homework',questions,index:0,cafe};
    showHomeworkQuestion();
  }
  function showHomeworkQuestion() {
    const seq=activitySequence;if(!seq||seq.type!=='homework')return;
    const q=seq.questions[seq.index];
    const data={...q,title:seq.cafe?'A quiet study break':'My little homework',description:q.description||q.prompt,fact:q.fact||'',icon:q.icon||'📗'};
    renderDiscovery(data,{eyebrow:`${seq.cafe?'CAFÉ STUDY':'AT HOME'} · ${seq.index+1} OF ${seq.questions.length}`,footer:seq.index===seq.questions.length-1?'All done':'Next',onComplete:()=>{
      seq.index++;
      if(seq.index<seq.questions.length)return showHomeworkQuestion();
      event('homework');markDiscovery('homework');if(seq.cafe)markDiscovery('cafe-study');activitySequence=null;standUp();
      panel('homework-complete','Your homework is done',`<div class="success-body"><span class="huge-picture">📗</span><h3>You remembered and tried.</h3><p>We practiced ${seq.questions.length} little discoveries. Your work for this city day is complete.</p><div class="button-row"><button id="homework-story" class="primary-btn">📖 Story time</button><button id="homework-explore" class="secondary-btn">Keep exploring</button></div></div>`,'A LITTLE PRACTICE');
      $('#homework-story').onclick=()=>{if(bridge.getState().mode!=='home')enterVenue('home');openStory();};$('#homework-explore').onclick=close;
      bridge.speak('Your homework is done. You took time to think and try. Would you like a story?');
    }});
  }
  function openEarlyLesson(subject,destination='academy') {
    const questions=pickEarlyLesson(subject,day().seed+round++,bridge.completedQuestions?.()||[]);
    activitySequence={type:'early',questions,index:0,subject,destination};showEarlyQuestion();
  }
  function showEarlyQuestion() {
    const seq=activitySequence;if(!seq||seq.type!=='early')return;
    const q=seq.questions[seq.index];
    renderDiscovery({...q,title:SUBJECT_NAMES[seq.subject],fact:'',description:q.prompt},{eyebrow:`LEARN WITH JUDAH · ${seq.index+1} OF ${seq.questions.length}`,footer:seq.index===seq.questions.length-1?'All done':'Next picture',onAnswer:id=>bridge.onEarlyQuestion?.(id),onComplete:()=>{
      seq.index++;
      if(seq.index<seq.questions.length)return showEarlyQuestion();
      activitySequence=null;recordSchoolLesson(seq.destination);bridge.onEarlyLessonComplete(seq.destination);
      panel('early-complete','We learned together',`<div class="success-body"><span class="huge-picture">🌱</span><h3>Three little discoveries.</h3><p>You looked, listened and tried.</p><div class="choice-grid"><button id="early-recess" class="picture-choice"><span class="choice-picture">🏀</span><b>Play</b></button><button id="early-more" class="picture-choice"><span class="choice-picture">📖</span><b>Learn more</b></button></div></div>`,'JUDAH’S CLASSROOM');
      $('#early-recess').onclick=()=>{close();bridge.changeMode('recess');openBasketballIntro();};$('#early-more').onclick=bridge.openSubjects;
      bridge.speak('You looked, listened and tried. Shall we play or learn more?');
    }});
  }
  function openStory(id) {
    const chosen=id||STORIES[(Math.abs(day().seed)+day().day)%STORIES.length].id;
    storySession={story:getStory(chosen,age()),index:0};sitAt('home');showStoryPage();
  }
  function showStoryPage() {
    if(!storySession)return;
    const {story,index}=storySession;
    const picture={'lost-duck':'🦆','building-bridge':'🌉','sharing-music':'🎵'}[story.id]||'📖';
    const text=story.paragraphs[index];
    panel('bedtime-story',story.title,`<div class="story-picture" aria-hidden="true"><span>🌙</span><b>${picture}</b><span>✨</span></div><p class="story-paragraph">${escape(text)}</p><div class="story-dots" aria-label="Page ${index+1} of ${story.paragraphs.length}">${story.paragraphs.map((_,i)=>`<i class="${i<=index?'done':''}"></i>`).join('')}</div><div class="lesson-footer">${hearButton(text,'Read to me')}<button id="story-next" class="primary-btn">${index===story.paragraphs.length-1?'The end':'Next page'} →</button></div><p class="map-footnote">An original make-believe story.</p>`,'STORY TIME');
    $('#story-next').onclick=()=>{
      if(!storySession)return;
      storySession.index++;
      if(storySession.index<story.paragraphs.length)return showStoryPage();
      storySession=null;event('story');markDiscovery('story');openBedtime();
    };bridge.speak(text);
  }
  function openBedtime() {
    if(!day().storyRead){
      panel('before-bed','A story before sleep',`<div class="story-picture" aria-hidden="true">📖 🌙</div><p class="dialog-copy">Let’s hear a short story together before bedtime.</p><div class="button-row"><button id="bed-story" class="primary-btn">📖 Read our story</button><button id="bed-later" class="secondary-btn">Keep exploring</button></div>`,'AT HOME');
      $('#bed-story').onclick=()=>openStory();$('#bed-later').onclick=close;bridge.speak('Let’s hear a short story together before bedtime.');return;
    }
    panel('bedtime',day().slept?'A new day is waiting':'Ready to rest?',`<div class="story-picture" aria-hidden="true">🌙 🛏️ ✨</div><p class="dialog-copy">${day().slept?'Your discoveries are saved. Wake up to a different day in Wonder City.':'Our story is finished. We can rest now. The city will be here for our next adventure.'}</p>${!day().homeworkDone?'<p class="map-footnote">You can still do a little homework before resting.</p>':''}<div class="button-row"><button id="bed-sleep" class="primary-btn">${day().slept?'☀️ Wake up':'🌙 Go to sleep'}</button>${!day().homeworkDone?'<button id="bed-homework" class="secondary-btn">📗 Homework first</button>':''}<button id="bed-continue" class="secondary-btn">Keep exploring</button></div>`,'BEDTIME');
    $('#bed-sleep').onclick=()=>{
      if(day().slept){current().day=resetNextDay(day());bellAnnounced='';save();seated=false;bridge.changeMode('home');refresh();openDay();bridge.say('Good morning! A different day is ready. Where shall we go?',true);return;}
      event('sleep');markDiscovery('school-day');audio.stop();close();seated=false;
      if(world.sleepSpot)bridge.setPosition(world.sleepSpot,world.sleepSpot.rotation||0,world.sleepSpot.y||1);
      bridge.say('Good night. Your discoveries are saved. Tap Wake up when you are ready for a new day.',true);
      refresh();
    };
    if($('#bed-homework'))$('#bed-homework').onclick=()=>openHomework();$('#bed-continue').onclick=()=>day().slept?openMap():close();
    bridge.speak(day().slept?'A new city day is waiting.':'Our story is finished. Are you ready to rest?');
  }
  function openPerson(id) {
    const person=population.people.find(p=>p.id===id);if(!person)return;
    const lines=person.lines||['There is something new to discover in our city.'];
    const line=lines[(round++ +day().day)%lines.length];
    panel('person',`Hello, ${person.name}`,`<div class="neighbor-card"><span class="huge-picture">${person.role?.includes('fire')?'🧑‍🚒':person.role?.includes('doctor')?'🩺':'👋'}</span><div><b>${escape(person.role||'Your neighbor')}</b><p>${escape(line)}</p></div></div><div class="button-row">${hearButton(line,'Hear my friend')}${population.setCompanion?'<button class="primary-btn" id="friend-walk">👣 Walk with me</button>':''}<button class="secondary-btn" id="friend-discover">🗺️ Find an adventure</button><button class="secondary-btn" id="friend-bye">See you soon</button></div>`,'A FRIEND IN WONDER CITY');
    if($('#friend-walk'))$('#friend-walk').onclick=()=>{population.setCompanion(id);close();bridge.say(`${person.name} will walk with you here.`,true);};
    $('#friend-discover').onclick=()=>openMap();$('#friend-bye').onclick=close;bridge.speak(`Hello! I’m ${person.name}. ${line}`);
  }
  function cancelMusicAnimation() {
    musicGeneration++;musicTimers.forEach(clearTimeout);musicTimers=[];
    if(restoreMusicInputs){restoreMusicInputs();restoreMusicInputs=null;}
  }
  function openMusic(freePlay=false) {
    sitAt('cafe');
    const melody=makeMelody(day().seed+round++*13,age());let cursor=0,listening=false;
    panel('music-lesson',freePlay?'Make your own music':'Listen, then play',`<div class="music-score" aria-label="${melody.length} notes to remember">${melody.map((_,i)=>`<span id="music-dot-${i}">♪</span>`).join('')}</div><p class="dialog-copy">${freePlay?'Touch the keys and make a tune. High and low notes can sound different together.':age()===3?'Watch and listen. Then touch the same colors.':`Listen to ${melody.length} notes. Watch the colors, then play them in the same order.`}</p><div class="music-keys">${NOTE_NAMES.slice(0,age()===3?3:5).map((name,i)=>`<button class="music-key" style="--note:${NOTE_COLORS[i]}" data-note="${i}" aria-label="Play ${name}"><span>♪</span><b>${name}</b></button>`).join('')}</div><p id="music-feedback" class="city-feedback" role="status">${freePlay?'Your own melody.':'Tap Hear the tune to begin.'}</p><div class="button-row"><button id="music-hear" class="primary-btn">🔊 Hear the tune</button><button id="music-mode" class="secondary-btn">${freePlay?'Try the listening game':'Play freely'}</button><button id="music-radio" class="secondary-btn">📻 Café radio</button></div>`,'MUSIC · LISTENING & MEMORY');
    async function demonstrate() {
      cancelMusicAnimation();const token=musicGeneration;cursor=0;listening=true;
      restoreMusicInputs=()=>{listening=false;cursor=0;document.querySelectorAll('[data-note]').forEach(button=>{button.disabled=false;button.classList.remove('lit');});};
      document.querySelectorAll('[data-note]').forEach(b=>b.disabled=true);
      $('#music-feedback').textContent='Watch the colors. Listen to the notes.';
      await audio.unlock();if(token!==musicGeneration)return;
      audio.playPattern(melody.map(i=>NOTE_PITCHES[i]));
      melody.forEach((note,index)=>{
        musicTimers.push(setTimeout(()=>{if(token!==musicGeneration)return;document.querySelectorAll('[data-note]').forEach(b=>b.classList.toggle('lit',Number(b.dataset.note)===note));},index*500));
        musicTimers.push(setTimeout(()=>{if(token===musicGeneration)document.querySelectorAll('[data-note]').forEach(b=>b.classList.remove('lit'));},index*500+360));
      });
      musicTimers.push(setTimeout(()=>{if(token!==musicGeneration)return;listening=false;document.querySelectorAll('[data-note]').forEach(b=>b.disabled=false);$('#music-feedback').textContent='Your turn. Play the colors in order.';},melody.length*500+100));
    }
    $('#music-hear').onclick=demonstrate;
    $('#music-mode').onclick=()=>openMusic(!freePlay);$('#music-radio').onclick=()=>openRadio('cafe');
    document.querySelectorAll('[data-note]').forEach(button=>button.onclick=async()=>{
      if(listening)return;
      const token=musicGeneration;const note=Number(button.dataset.note);await audio.unlock();if(token!==musicGeneration)return;audio.note(NOTE_PITCHES[note]);
      if(freePlay){$('#music-feedback').textContent=`${NOTE_NAMES[note]} · keep making your melody`;return;}
      if(note!==melody[cursor]){cursor=0;$('.music-score').querySelectorAll('span').forEach(el=>el.classList.remove('done'));$('#music-feedback').textContent='Let’s listen again. We can take our time.';bridge.speak('Let’s listen again. We can take our time.');return;}
      $('#music-dot-'+cursor)?.classList.add('done');cursor++;
      if(cursor===melody.length){markDiscovery('music');markDiscovery('cafe-music');$('#music-feedback').textContent='You listened and played the same tune!';bridge.speak('You listened and played the same tune. Now you can make your own music.');listening=true;$('#music-hear').textContent='Try a new tune';$('#music-hear').onclick=()=>openMusic(false);}
      else $('#music-feedback').textContent=`${cursor} of ${melody.length} notes. What comes next?`;
    });
    bridge.speak(freePlay?'Make your own music. Touch any key.':'Tap Hear the tune. Watch the colors and listen. Then play the same notes.');
  }
  function openRadio(context=transport?'car':'cafe') {
    panel('radio',context==='car'?'Our ride-home radio':'Café listening corner',`<div class="radio-picture" aria-hidden="true">📻 <span>♫</span></div><p class="dialog-copy">Choose an original little tune. Listen for the beat, or enjoy a quiet ride.</p><div class="radio-stations">${CITY_RADIO_STATIONS.map(station=>`<button class="radio-station" data-tune="${station.id}"><span>♫</span><b>${escape(station.label)}</b><small>${escape(station.description)}</small></button>`).join('')}</div><p id="radio-status" class="city-feedback" role="status">${activeTune?'A tune is playing.':'Choose a tune.'}</p><div class="button-row"><button id="radio-stop" class="secondary-btn">Quiet please</button><button id="radio-done" class="primary-btn">${context==='car'?'Enjoy the ride':'Sit and listen'}</button>${context==='cafe'?'<button id="radio-lesson" class="secondary-btn">🎹 Music lesson</button>':''}</div>`,'MUSIC IN WONDER CITY');
    document.querySelectorAll('[data-tune]').forEach(button=>button.onclick=async()=>{
      const token=musicGeneration;await audio.unlock();if(token!==musicGeneration||!$('#radio-status'))return;const id=button.dataset.tune,played=audio.playTune(id);activeTune=played?id:'';
      $('#radio-status').textContent=played?`Now playing: ${CITY_RADIO_STATIONS.find(s=>s.id===id).label}`:'Sound is off or unavailable. You can still watch the music lesson colors.';
      document.querySelectorAll('[data-tune]').forEach(b=>b.classList.toggle('selected',b===button&&played));
    });
    $('#radio-stop').onclick=()=>{audio.stop();activeTune='';$('#radio-status').textContent='A quiet moment.';};
    $('#radio-done').onclick=()=>{close();if(context==='cafe'){sitAt('cafe');bridge.say('A quiet seat in the café. Tap Stand up when you’re ready.');}};
    if($('#radio-lesson'))$('#radio-lesson').onclick=()=>openMusic();
  }
  function openBasketballIntro() {
    panel('basketball-intro','Play basketball',`<div class="basket-intro" aria-hidden="true">🏀 <span>⌒</span> 🥅</div><p class="dialog-copy">${age()===3||guided()?'Tap Throw. We’ll help the ball reach the basket. Count each basket with me.':`Watch the moving marker. Tap Throw when it reaches the green middle. We’ll take ${age()===5?3:5} turns. No hurry between shots.`}</p><div class="button-row"><button id="basket-play" class="primary-btn">🏀 Play ball</button><button id="basket-later" class="secondary-btn">Explore the playground</button></div>`,'RECESS · COORDINATION & COUNTING');
    $('#basket-play').onclick=startBasketball;$('#basket-later').onclick=close;
    bridge.speak(age()===3||guided()?'Let’s play basketball. Tap Play ball. Then tap Throw to send the ball to the basket.':'Let’s play basketball. Throw when the moving marker reaches the green middle. You can try again.');
  }
  function startBasketball() {
    close();if(bridge.getState().mode!=='recess')bridge.changeMode('recess');
    const court=world.basketball;if(!court)return;
    bridge.setPosition(court.launch,Math.PI,0);
    basketball={shots:0,made:0,misses:0,time:0,meter:.5,flight:null,total:age()===7?5:3};
    overlay.hidden=false;document.body.classList.add('city-playing');
    overlay.innerHTML=`<div class="activity-top"><b>🏀 Basketball</b><button id="basket-exit" class="small-icon" aria-label="Stop basketball">×</button></div><p id="basket-score" aria-live="polite">${age()===3?'Tap Throw.':'Ready for your first shot.'}</p><div class="shot-meter ${age()===3||guided()?'assisted':''}" id="shot-meter" role="img" aria-label="Throw when the marker reaches the green target"><span class="shot-target"></span><i id="shot-marker"></i></div><button id="basket-throw" class="primary-btn">🏀 Throw</button>`;
    $('#basket-throw').onclick=throwBall;$('#basket-exit').onclick=stopBasketball;refresh();
  }
  function throwBall() {
    if(!basketball||basketball.flight)return;
    const b=basketball,court=world.basketball;
    const success=Math.abs(b.meter-.5)<=basketballWindow(age(),b.misses,guided());
    b.shots++;b.flight={time:0,success,start:{x:court.launch.x,y:2.6,z:court.launch.z},end:{x:court.hoop.x+(success?0:(b.shots%2?4:-4)),y:court.hoop.y-.8,z:court.hoop.z+(success?.5:3)}};
    $('#basket-throw').disabled=true;bridge.jump?.();audio.note(0,.12);refresh();
  }
  function updateBasketball(dt) {
    if(!basketball)return;const b=basketball,court=world.basketball;
    b.time+=dt;b.meter=.5+.5*Math.sin(b.time*(age()===7?2.4:1.6));
    const target=$('#shot-meter .shot-target'),marker=$('#shot-marker');
    if(target){const size=Math.min(1,2*basketballWindow(age(),b.misses,guided()));target.style.width=`${size*100}%`;target.style.left=`${(1-size)*50}%`;}
    if(marker)marker.style.left=`${b.meter*100}%`;
    if(!b.flight){court.ball.position.set(court.launch.x+.8,1.7+Math.abs(Math.sin(b.time*4))*.6,court.launch.z);return;}
    const f=b.flight;f.time+=dt;const t=Math.min(1,f.time/1.25);
    court.ball.position.set(f.start.x+(f.end.x-f.start.x)*t,f.start.y+(f.end.y-f.start.y)*t+Math.sin(Math.PI*t)*7,f.start.z+(f.end.z-f.start.z)*t);court.ball.rotation.x+=dt*5;
    if(t<1)return;
    if(f.success){b.made++;b.misses=0;audio.playPattern([0,2,4]);bridge.say(age()===3?`${b.made}! A basket!`:`Basket! ${b.made} made in ${b.shots} turns.`,true);}
    else {b.misses++;bridge.say('A little wide. Wait for the green middle and try again.',true);}
    b.flight=null;
    if(b.shots>=b.total){finishBasketball();return;}
    $('#basket-score').textContent=`${b.made} ${b.made===1?'basket':'baskets'} · ${b.total-b.shots} turns left`;$('#basket-throw').disabled=false;
  }
  function finishBasketball() {
    const result={made:basketball.made,total:basketball.total};stopBasketball();
    event('complete',{id:'recess'});markDiscovery('basketball');
    panel('basketball-done','Good playing!',`<div class="success-body"><span class="huge-picture">🏀</span><h3>${result.made} ${result.made===1?'basket':'baskets'} in ${result.total} turns</h3><p>You aimed, counted and practiced. Every turn helps us learn.</p><div class="button-row"><button id="basket-again" class="primary-btn">Play again</button><button id="basket-day" class="secondary-btn">☀️ My day</button><button id="basket-free" class="secondary-btn">Keep playing outside</button></div></div>`,'RECESS');
    $('#basket-again').onclick=startBasketball;$('#basket-day').onclick=openDay;$('#basket-free').onclick=close;bridge.speak(`You made ${result.made} baskets. Good practicing. Would you like another round?`);
  }
  function stopBasketball() {
    basketball=null;overlay.hidden=true;document.body.classList.remove('city-playing');
    if(world.basketball){const p=world.basketball.launch;world.basketball.ball.position.set(p.x+2,.8,p.z+1);}
    refresh();
  }
  function openTransport() {
    panel('transport','How shall we go home?',`<div class="transport-road" aria-hidden="true">🏫 <span>⋯</span> 🏠</div><p class="dialog-copy">${day().bellReady?'The school bell has rung.':'You can leave school and return whenever you like.'} Choose your ride. We sit safely while the grown-up drives.</p><div class="choice-grid"><button id="take-bus" class="picture-choice"><span class="choice-picture">🚌</span><b>School bus</b><small>Ride with friends</small></button><button id="take-car" class="picture-choice"><span class="choice-picture">🚗</span><b>Family car</b><small>Choose a radio tune</small></button></div><div class="button-row"><button id="ride-later" class="secondary-btn">Keep exploring</button>${hearButton('Choose the school bus, or the family car. In the car we can listen to the radio.','Hear the choices')}</div>`,'THE JOURNEY HOME');
    $('#take-bus').onclick=()=>startTransport('bus');$('#take-car').onclick=()=>startTransport('car');$('#ride-later').onclick=close;
    bridge.speak('How shall we go home? Choose the school bus or the family car.');
  }
  function startTransport(type) {
    close();stopBasketball();bridge.changeMode('city',{x:70,z:-12});
    const vehicleId=type==='bus'?'school-bus':'family-car';
    const boarding=population.setVehiclePosition(vehicleId,70,-5,Math.PI/2);
    transport={type,vehicleId,index:0,boarded:!boarding.blocked,route:[{x:105,z:-5},{x:105,z:215},{x:79,z:215}],distance:0,wait:0};
    if(transport.boarded)bridge.setPosition(boarding,Math.PI/2,0);
    overlay.hidden=false;document.body.classList.add('city-playing');
    overlay.innerHTML=`<div class="activity-top"><b>${type==='bus'?'🚌 School bus':'🚗 Family car'}</b><span>Going home</span></div><p id="ride-message">${type==='bus'?'Watch the buildings and traffic with your friends.':'A grown-up is driving. Choose a little tune for the ride.'}</p><div class="ride-progress"><i id="ride-progress-fill"></i></div><div class="button-row">${type==='car'?'<button id="ride-radio" class="primary-btn">📻 Radio</button>':''}<button id="ride-arrive" class="secondary-btn">Arrive home</button></div>`;
    if($('#ride-radio'))$('#ride-radio').onclick=()=>openRadio('car');$('#ride-arrive').onclick=finishTransport;
    bridge.say(type==='bus'?'On the school bus. Let’s notice the city as we ride home.':'A grown-up is driving us home. Tap Radio to choose a tune.',true);refresh();
  }
  function updateTransport(dt) {
    if(!transport)return;
    const ride=transport,vehicle=population.vehicles.find(v=>v.id===ride.vehicleId);if(!vehicle){finishTransport();return;}
    if(!ride.boarded){
      const boarding=population.setVehiclePosition(ride.vehicleId,70,-5,Math.PI/2);
      if(boarding.blocked){if($('#ride-message'))$('#ride-message').textContent='We’re waiting at the school stop for our ride. You can watch the traffic.';return;}
      ride.boarded=true;bridge.setPosition(boarding,Math.PI/2,0);return;
    }
    const point=ride.route[ride.index];if(!point){finishTransport();return;}
    const x=vehicle.root.position.x,z=vehicle.root.position.z,dx=point.x-x,dz=point.z-z,dist=Math.hypot(dx,dz);
    if(dist<.3){ride.index++;return;}
    const step=Math.min(dist,dt*(ride.type==='bus'?12:14)),heading=Math.atan2(dx,dz);
    const result=population.setVehiclePosition(ride.vehicleId,x+dx/dist*step,z+dz/dist*step,heading);
    const actual=result&&Number.isFinite(result.x)?result:{x:vehicle.root.position.x,z:vehicle.root.position.z};
    bridge.setPosition(actual,heading,0);ride.distance+=Math.hypot(actual.x-x,actual.z-z);
    ride.wait=result?.blocked?ride.wait+dt:0;
    if($('#ride-progress-fill'))$('#ride-progress-fill').style.width=`${Math.min(100,ride.distance/281*100)}%`;
    if($('#ride-message'))$('#ride-message').textContent=result?.blocked?'We’re waiting safely for the way to clear.':ride.type==='bus'?'Our bus is carrying friends home through Wonder City.':'Watch the city pass by, or choose the radio.';
  }
  function finishTransport() {
    if(!transport)return;
    population.releaseVehicle(transport.vehicleId);transport=null;overlay.hidden=true;document.body.classList.remove('city-playing');audio.stop();activeTune='';
    event('complete',{id:'transport'});markDiscovery('transport');bridge.changeMode('home');
    bridge.say('We’re home. There is a little homework, a story, and a cozy bed waiting.',true);openVenue();
  }
  function recordSchoolLesson(destination='academy') { if(destination==='academy'){event('complete',{id:'classroom'});markDiscovery('school-day');} }
  function recordRecess() { event('complete',{id:'recess'}); }
  function standUp() {
    if(seated&&seatExit)bridge.setPosition(seatExit,0,0);
    seated=false;seatExit=null;
  }
  function handleAction(action) {
    if(!action)return false;
    if(action.startsWith('venue:')){enterVenue(action.slice(6));return true;}
    if(action.startsWith('discover:')){openDiscovery(action.slice(9));return true;}
    if(action.startsWith('person:')){openPerson(action.slice(7));return true;}
    if(action==='leaveVenue'){leaveVenue();return true;}
    if(action==='basketball'){openBasketballIntro();return true;}
    if(action==='transport'){openTransport();return true;}
    return false;
  }
  function contextualAction() {
    if(transport){if(transport.type==='car')openRadio('car');else finishTransport();return true;}
    if(basketball){throwBall();return true;}
    if(bridge.getState().mode==='home'&&day().slept){openBedtime();return true;}
    if(seated){standUp();audio.stop();activeTune='';return true;}
    return false;
  }
  function actionLabel(action) {
    if(transport)return transport.type==='car'?'Radio':'Home';
    if(basketball)return 'Throw';
    if(bridge.getState().mode==='home'&&day().slept)return 'Wake up';
    if(seated)return 'Stand up';
    if(action?.startsWith('venue:'))return 'Go in';
    if(action?.startsWith('discover:'))return 'Look';
    if(action?.startsWith('person:'))return 'Talk';
    return {leaveVenue:'Go out',basketball:'Play ball',transport:'Ride home'}[action]||null;
  }
  function mission() {
    const mode=bridge.getState().mode;
    if(transport)return {title:'Riding home',description:age()===3?'A grown-up is driving. Watch the city go by.':'Enjoy the journey. Traffic clears as signals change; you can also choose Arrive home.',button:transport.type==='car'?'Radio 📻':'Arrive home 🏠',count:0,total:1};
    if(basketball)return {title:'Play basketball',description:age()===3||guided()?'Tap Throw. Count each basket with me.':'Watch the marker and throw when it reaches the green target.',button:'Throw 🏀',count:basketball.shots,total:basketball.total};
    if(mode==='home')return {title:day().slept?'Good night':'At home',description:'Homework, a story, and a comfortable place to rest.',button:day().slept?'Wake up ☀️':age()===3?'Look around 👀':'Choose an activity ↗',count:[day().homeworkDone,day().storyRead,day().slept].filter(Boolean).length,total:3};
    if(world.venueInfo[mode])return {title:mode==='home'&&day().slept?'Good night':world.venueInfo[mode].label,description:mode==='home'?'Homework, a story, and a comfortable place to rest.':'Walk to a glowing marker, or choose something to explore.',button:mode==='home'&&day().slept?'Wake up ☀️':age()===3?'Look around 👀':'Choose an activity ↗',count:discoveriesForVenue(mode,age()).filter(d=>current().discovered.includes(d.id)).length,total:Math.max(1,discoveriesForVenue(mode,age()).length)};
    return null;
  }
  function followMission() {
    if(transport||basketball){contextualAction();return true;}
    if(world.venueInfo[bridge.getState().mode]){if(bridge.getState().mode==='home'&&day().slept)openBedtime();else openVenue();return true;}return false;
  }
  function onDialogClosed(kind) {
    pending=null;cancelMusicAnimation();
    if(kind==='music-lesson'||kind==='checkup')audio.stop();
    if(kind!=='radio')standUp();
  }
  function beforeManualInput() {
    pending=null;standUp();
    if(bridge.getState().mode==='home'&&day().slept){openBedtime();return false;}
    return !transport&&!basketball;
  }
  function queueInteraction(point) {
    pending={action:point.action,x:point.x,z:point.z,mode:point.mode};
  }
  function update(dt,paused) {
    const state=bridge.getState();if(!state.started||!current())return;
    if(paused)return;
    clock+=dt;saveClock+=dt;encounterClock+=dt;
    if(clock>=1){const seconds=Math.floor(clock);clock-=seconds;current().day=advanceDayEvent(day(),{type:'active-time',seconds});updateDayButton();}
    if(saveClock>20){saveClock=0;save();}
    if(pending&&pending.mode===state.mode&&Math.hypot(state.position.x-pending.x,state.position.z-pending.z)<2.2){const action=pending.action;pending=null;bridge.stopWalking();handleAction(action);return;}
    if(transport)updateTransport(dt);
    if(basketball)updateBasketball(dt);
    const bellKey=activeName+':'+day().day;
    if(day().bellReady&&!day().slept&&bellAnnounced!==bellKey&&!transport&&!basketball){bellAnnounced=bellKey;audio.bell();bridge.toast('🔔 School bell! Your ride home is ready in My day.');bridge.say(age()===3?'The school bell! Tap My day when you are ready to ride home.':'The school bell has rung. You can finish exploring or choose a ride home from My day.',true);updateDayButton();}
    if(encounterClock>95&&state.mode==='city'&&!transport&&!pending){
      encounterClock=0;
      const invitations=[['museum','A museum exhibit is ready to explore.'],['zoo','The zoo keepers have animals for us to discover.'],['cafe','There is a new tune to try at the café.'],['cityhall','Our neighbors are sharing ideas at City Hall.'],['park','Let’s look for birds and other animals in the park.']];
      const item=invitations[(Math.abs(day().seed)+round++)%invitations.length];bridge.say(item[1]+' You can find it on Places.',guided());
    }
  }
  function onPageHidden() { save();cancelMusicAnimation();audio.stop();activeTune='';if($('#music-feedback')){$('#music-feedback').textContent='Welcome back. Tap Hear the tune to listen again.';document.querySelectorAll('[data-note]').forEach(button=>button.classList.remove('lit'));if($('#music-hear'))$('#music-hear').disabled=false;} }
  function passportHTML() {
    const learned=current().discovered;
    return `<section class="city-passport"><h3>City discoveries</h3><p>${learned.length} discoveries collected across the city. Each new discovery earns one star.</p><div class="discovery-badges">${['museum','cityhall','zoo','clinic','police','fire','cafe'].map(venue=>{const all=discoveriesForVenue(venue,age()),count=all.filter(d=>learned.includes(d.id)).length;return `<span class="${count?'earned':''}"><b>${PICTURES[venue]}</b>${SHORT_NAMES[venue]}<small>${count} / ${all.length}</small></span>`;}).join('')}</div><p>City day ${day().day} · ${day().homeworkDone?'Homework done':'Homework ready'} · ${day().storyRead?'Story read':'Story waiting'}</p><button class="secondary-btn" id="passport-my-day">☀️ My day</button></section>`;
  }
  function bindPassport() { if($('#passport-my-day'))$('#passport-my-day').onclick=openDay; }
  return {
    onStart,onModeChange,openMap,openDay,openSettings,openVenue,enterVenue,leaveVenue,handleAction,contextualAction,actionLabel,mission,followMission,
    openMusic,openTransport,openBasketballIntro,openEarlyLesson,recordSchoolLesson,recordRecess,
    onDialogClosed,beforeManualInput,queueInteraction,update,onPageHidden,passportHTML,bindPassport,
    profileSummary:name=>({age:life.profiles[name]?.ageBand||5,stars:life.profiles[name]?.discovered.length||0}),
    get age(){return age();},get guided(){return guided();},get starBonus(){return current()?.discovered.length||0;},
    get isTraveling(){return Boolean(transport);},get isPassenger(){return Boolean(transport?.boarded);},get isPlaying(){return Boolean(basketball);},get isSeated(){return seated;},
    get isSleeping(){return bridge.getState().mode==='home'&&Boolean(current()?.day.slept);},
    get phase(){return current()?.day.slept?'night':current()?.day.bellReady?'afternoon':'morning';},
    get status(){return transport?'Riding home':basketball?`${basketball.made} baskets · ${basketball.shots}/${basketball.total} turns`:null;},
  };
}
