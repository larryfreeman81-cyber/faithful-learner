import * as THREE from './vendor/three.module.min.js';
import { createChild } from './characters.js';
import { moveWithCollisions } from './core.js';
import { findPath } from './navigation.js';

// These are local, computer-controlled neighbours. A seed changes their clothes,
// conversation order, strolling pace and traffic positions, without a network.
const finite = value => typeof value === 'number' && Number.isFinite(value);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const ROAD_CENTRES = [-220, -110, 0, 110, 220];
function seeded(value) {
  let state = 2166136261;
  for (const letter of String(value)) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function trafficSignalState(time, axis, offset = 0) {
  const phase = (((finite(time) ? time : 0) + offset) % 18 + 18) % 18;
  if (axis === 'x') return phase < 6.5 ? 'green' : phase < 7.5 ? 'amber' : 'red';
  return phase >= 9 && phase < 15.5 ? 'green' : phase >= 15.5 && phase < 16.5 ? 'amber' : 'red';
}

function rectangleAxes(vehicle) {
  const forward = { x: Math.sin(vehicle.heading), z: Math.cos(vehicle.heading) };
  return [forward, { x: forward.z, z: -forward.x }];
}

/** Oriented footprint separation, including a small child-friendly clearance. */
export function vehicleFootprintsOverlap(a, b, margin = .5) {
  const aa = rectangleAxes(a), bb = rectangleAxes(b), dx = b.x - a.x, dz = b.z - a.z;
  const extent = (v, axes, axis) => Math.abs(axes[0].x * axis.x + axes[0].z * axis.z) * (v.halfLength + margin)
    + Math.abs(axes[1].x * axis.x + axes[1].z * axis.z) * (v.halfWidth + margin);
  return [...aa, ...bb].every(axis => Math.abs(dx * axis.x + dz * axis.z) < extent(a, aa, axis) + extent(b, bb, axis));
}

function makeRoute(points, turnarounds = {}) {
  let length = 0;
  const segments = points.map((a, i) => {
    const b = points[(i + 1) % points.length], arc=turnarounds[i];
    const size = arc ? Math.abs(arc.to-arc.from)*arc.radius : distance(a, b);
    const segment = { a, b, arc, start: length, length: size, heading: Math.atan2(b.x - a.x, b.z - a.z), axis: arc?null:Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? 'x' : 'z' };
    length += size; return segment;
  });
  function pointOn(segment,t){
    if(segment.arc){
      const arc=segment.arc,angle=arc.from+(arc.to-arc.from)*t,sign=Math.sign(arc.to-arc.from);
      return {x:arc.x+Math.cos(angle)*arc.radius,z:arc.z+Math.sin(angle)*arc.radius,
        heading:Math.atan2(-Math.sin(angle)*sign,Math.cos(angle)*sign)};
    }
    return { x: segment.a.x + (segment.b.x - segment.a.x) * t, z: segment.a.z + (segment.b.z - segment.a.z) * t, heading: segment.heading };
  }
  function sample(at) {
    at = ((at % length) + length) % length;
    const segment = segments.find(s => at < s.start + s.length) || segments.at(-1);
    const t = (at - segment.start) / segment.length;
    return pointOn(segment,t);
  }
  function nearest(point) {
    let best = { separation: Infinity, distance: 0 };
    for (const segment of segments) {
      if(segment.arc){
        const arc=segment.arc,angle=Math.atan2(point.z-arc.z,point.x-arc.x);
        for(let turn=-2;turn<=2;turn++){
          const t=clamp((angle+turn*Math.PI*2-arc.from)/(arc.to-arc.from),0,1);
          const separation=distance(point,pointOn(segment,t));
          if(separation<best.separation)best={separation,distance:segment.start+segment.length*t};
        }
        continue;
      }
      const dx = segment.b.x - segment.a.x, dz = segment.b.z - segment.a.z;
      const t = clamp(((point.x - segment.a.x) * dx + (point.z - segment.a.z) * dz) / (segment.length ** 2), 0, 1);
      const projected = { x: segment.a.x + dx * t, z: segment.a.z + dz * t };
      const separation = distance(point, projected);
      if (separation < best.separation) best = { separation, distance: segment.start + segment.length * t };
    }
    return best.distance;
  }
  return { points, segments, length, sample, nearest };
}

const NEIGHBOURS = [
  { id:'mina',name:'Mina',role:'Young artist',mode:'city',x:-14,z:18,route:[[-18,13],[-18,24]],lines:[
    'I’m sketching the fountain today. Which colors would you choose for the water?',
    'A building can look different when you walk around it. Try looking at the same building from two sides.',
    'Can you spot a circle, a rectangle, and a triangle near the square?' ] },
  { id:'noah',name:'Noah',role:'Map explorer',mode:'city',x:16,z:22,route:[[12,28],[19,29]],lines:[
    'I’m learning my way around the city. The map helps me find a place before I set out.',
    'There are three bridges over the river. I like following the riverside path and finding them.',
    'Would you like to explore together? We can walk around this part of the city.' ] },
  { id:'liora',name:'Liora',role:'Garden helper',mode:'city',x:-53,z:-29,route:[[-48,-29],[-53,-35]],lines:[
    'I’m checking on the garden. These four plants need water, light, and air to grow.',
    'Look at the leaves before and after you water the flowers. What changes do you notice?',
    'Can you help care for the four flowers? Axel can show you how to start the garden activity.' ] },
  { id:'eli',name:'Eli',role:'Baker',mode:'city',x:-58,z:46,adult:true,route:[[-53,47],[-60,48]],lines:[
    'I like baking bread for our neighborhood. Measuring is one way I use math every day.',
    'If I share six rolls equally between two plates, each plate gets three rolls.',
    'The cafe is a place to practice counting and sharing. Have you visited it yet?' ] },
  { id:'ruth',name:'Ruth',role:'Librarian',mode:'city',x:-93,z:86,adult:true,route:[[-88,89],[-95,91]],lines:[
    'Welcome to the library terrace. I like asking what a story makes me notice or wonder about.',
    'Before turning a page, try guessing what might happen next. Then see what the story actually says.',
    'The Story Library has a short reading adventure waiting for you. Its entrance is beside us.' ] },
  { id:'amir',name:'Amir',role:'Bridge builder',mode:'city',x:135,z:34,adult:true,route:[[134,40],[138,43]],lines:[
    'I’m looking at the bridges today. A bridge needs strong supports to carry people safely across.',
    'The land along either side of a river is called a bank. We’re standing on the river bank now.',
    'Can you find the next bridge by following the path beside the water?' ] },
  { id:'tova',name:'Tova',role:'School explorer',mode:'city',x:84,z:-23,route:[[88,-22],[84,-17]],lines:[
    'I’m heading to Wonder Academy. Judah the Lion has reading, math, science, and world lessons.',
    'I like choosing a short lesson, thinking about each answer, and then playing outside.',
    'At recess, two golden rings are higher than the others. Jump beneath them to collect them.' ] },
  { id:'ari',name:'Ari',role:'Neighbourhood helper',mode:'city',x:55,z:-20,adult:true,route:[[51,-17],[58,-15]],lines:[
    'The school bus stop is along the street beside the academy. The sign shows where to meet it.',
    'After school, you can choose the bus or a family car ride home from the dismissal activity.',
    'The city has a clinic, museum, fire station, and other places to discover. Try the map to find one.' ] },
  { id:'theo',name:'Theo',role:'Classmate',mode:'hallway',x:-5,z:5,route:[[-5,-2],[-3,2]],lines:[
    'Hello! I’m on my way to the classroom. Judah is at the front of the room.',
    'I practice a question again when I don’t understand it yet. The explanation helps me notice something new.',
    'Our playground is outside the hallway. We can also choose a room from Explore.' ] },
  { id:'maya',name:'Maya',role:'Reading partner',mode:'classroom',x:1.8,z:8,route:[[1.8,2],[.5,5]],lines:[
    'I like reading with a partner. We can take turns listening and thinking about the words.',
    'If a question feels difficult, I look at its picture and listen to all the choices.',
    'Would you rather learn about numbers, a story, living things, or places today?' ] },
  { id:'levi',name:'Levi',role:'Playground friend',mode:'recess',x:-13,z:23,route:[[-18,23],[-16,27]],lines:[
    'I’m trying the ring trail. We can take our time—there’s no race against a clock.',
    'A little jump reaches the two high rings. I line myself up beneath a ring before I jump.',
    'The slide and swing are ready whenever you want a different kind of play.' ] },
  { id:'tamar',name:'Tamar',role:'Playground friend',mode:'recess',x:16,z:23,route:[[21,25],[18,18]],lines:[
    'I like trying a different part of the playground each time. What would you choose first?',
    'We can walk together while you look for the next golden ring.',
    'The school doorway leads back to the hallway when you are ready to go inside.' ] },
];

const ROOM_PEOPLE = {
  museum:{name:'Nadia',role:'Museum guide',lines:['Every exhibit gives us something to look at closely. What do you notice first?','Museums help us ask questions about objects, nature, and how people lived.','Choose one exhibit and describe its shape, color, and size before reading about it.']},
  cityhall:{name:'Ezra',role:'City helper',lines:['A city needs places to learn, play, travel, and get help. Which place would you add?','I help people find city services. The map is a useful place to start.','We can listen carefully when people have different ideas about our shared spaces.']},
  cafe:{name:'Sarai',role:'Cafe host',lines:['Welcome! We practice counting, measuring, and sharing here.','If two friends share four pieces equally, each friend gets two pieces.','You can choose a cafe activity, or enjoy a little walk around the neighborhood.']},
  clinic:{name:'Mira',role:'Clinic helper',lines:['A clinic is a place where trained health workers help people with their health.','Asking questions helps us understand instructions. A trusted grown-up can help us ask.','Here in our pretend clinic, you can explore what different community helpers do.']},
  police:{name:'Officer Eden',role:'Community helper',lines:['Our community has many different helpers. We work together to look after shared places.','If you need help in real life, tell a trusted grown-up what happened.','In Wonder City, you can learn about road crossings and how people travel around town.']},
  fire:{name:'Sam',role:'Fire station helper',lines:['Fire crews practice working together and looking after their equipment.','Fire engines carry tools and equipment. Can you spot the wheels, doors, and lights?','In our city activity, we learn how different helpers prepare for their work.']},
  zoo:{name:'Dani',role:'Animal keeper',lines:['I watch how animals move and what they need in their habitats.','Penguins are birds, but their wings help them swim rather than fly through the air.','Choose an animal to observe. What is similar to another animal, and what is different?']},
  home:{name:'Naomi',role:'Friendly neighbour',lines:['Welcome back to the neighborhood. What did you discover in the city today?','You could tell someone about one question you learned or one place you visited.','There will be more places to explore when you feel ready for another adventure.']},
};

export function createPopulation(world, { seed = 1 } = {}) {
  if (!world?.scenes?.city || !world.colliders || !world.bounds || !Array.isArray(world.interactables)) throw new TypeError('Population needs the Wonder City world.');
  const random = seeded(seed), people = [], vehicles = [], signals = [];
  const ownGeometry = new Map(), ownMaterials = new Map(), characterMaterials = new Set(), addedInteractions = new Set();
  const cityRoot = new THREE.Group(); cityRoot.name = 'Wonder City traffic'; world.scenes.city.add(cityRoot);
  let simulationTime = 0, lastMode = 'city', companionId = null, disposed = false;
  let explorer = null;
  const geo = (key, make) => { if (!ownGeometry.has(key)) ownGeometry.set(key, make()); return ownGeometry.get(key); };
  const surface = color => { if (!ownMaterials.has(color)) ownMaterials.set(color, new THREE.MeshLambertMaterial({color})); return ownMaterials.get(color); };
  const cube = geo('cube', () => new THREE.BoxGeometry(1,1,1));
  function add(parent, geometry, material, x,y,z,sx=1,sy=1,sz=1) {
    const item = new THREE.Mesh(geometry, typeof material === 'string' ? surface(material) : material);
    item.position.set(x,y,z); item.scale.set(sx,sy,sz); item.castShadow = y > .4; item.receiveShadow = true; parent.add(item); return item;
  }
  const box = (parent,x,y,z,w,h,d,color) => add(parent,cube,color,x,y,z,w,h,d);
  function free(point, mode, radius = .8) {
    const b = world.bounds[mode]; if (!b || ![point.x,point.z].every(finite)) return false;
    if (point.x < b.minX + radius || point.x > b.maxX - radius || point.z < b.minZ + radius || point.z > b.maxZ - radius) return false;
    return (world.colliders[mode] || []).every(c => {
      const minX = (c.minX ?? c.x-c.w/2)-radius, maxX=(c.maxX ?? c.x+c.w/2)+radius;
      const minZ = (c.minZ ?? c.z-c.d/2)-radius, maxZ=(c.maxZ ?? c.z+c.d/2)+radius;
      return point.x <= minX || point.x >= maxX || point.z <= minZ || point.z >= maxZ;
    });
  }
  function nearbyFree(point, mode, radius) {
    if (free(point,mode,radius)) return {x:point.x,z:point.z};
    for (let step=1;step<=10;step++) for (let n=0;n<12;n++) {
      const p={x:point.x+Math.cos(n*Math.PI/6)*step,z:point.z+Math.sin(n*Math.PI/6)*step};
      if (free(p,mode,radius)) return p;
    }
    return null;
  }

  const descriptions = [...NEIGHBOURS];
  for (const spot of world.populationSpots || []) {
    const description = ROOM_PEOPLE[spot.mode];
    if (description && world.scenes[spot.mode]) descriptions.push({id:`helper-${spot.mode}`,mode:spot.mode,x:spot.x,z:spot.z,adult:true,route:[[spot.x+2,spot.z+1],[spot.x-2,spot.z+2]],...description});
  }
  const shirts=['#d4a65b','#8eb3c9','#b69acb','#d48d7e','#8fb57f','#70a9a6','#cf9db0'];
  const skins=['#b87a50','#8c593b','#dfb18c','#c59065'];
  for (const description of descriptions) {
    if (!world.scenes[description.mode]) continue;
    const radius = description.adult ? 1 : .8;
    const start = nearbyFree(description,description.mode,radius); if (!start) continue;
    const model=createChild({shirt:shirts[Math.floor(random()*shirts.length)],skin:skins[Math.floor(random()*skins.length)],hair:['#342c2d','#5a3c2a','#47322a'][Math.floor(random()*3)],scale:description.adult?1.02:.8+random()*.1});
    // Shirts are the per-character material; the model's other materials and
    // geometries are shared with the explorer and must not be disposed here.
    model.root.traverse(o=>{if(o.isMesh&&o.material?.roughness===.86)characterMaterials.add(o.material);});
    if (description.adult) { model.root.scale.y*=1.08; model.root.getObjectByName('Explorer expressive face')?.scale.setScalar(.91); }
    model.root.name=`${description.name}, ${description.role} explorer`;
    const lines=[...description.lines], offset=Math.floor(random()*lines.length);
    const route=[start,...(description.route||[]).map(([x,z])=>nearbyFree({x,z},description.mode,radius)).filter(Boolean)];
    const person={id:description.id,name:description.name,role:description.role,mode:description.mode,root:model.root,x:start.x,z:start.z,
      lines:[...lines.slice(offset),...lines.slice(0,offset)],adult:Boolean(description.adult),radius,route,
      speed:description.adult?1.45+random()*.3:1.8+random()*.55,heading:random()*Math.PI*2,following:false,speaking:false,
      _model:model,_waypoint:0,_path:[],_wait:random()*2,_repath:0,_stalled:0,_phase:random()*7};
    const point={id:`npc-${person.id}`,mode:person.mode,x:person.x,z:person.z,label:`Talk to ${person.name}`,action:`person:${person.id}`,radius:4};
    person.interactable=point; addedInteractions.add(point); world.interactables.push(point);
    person.root.position.set(person.x,person.mode==='city'?.26:.06,person.z); person.root.rotation.y=person.heading;
    world.scenes[person.mode].add(person.root); people.push(person);
  }

  const inner=makeRoute([{x:-106,z:-106},{x:106,z:-106},{x:106,z:106},{x:-106,z:106}]);
  const outer=makeRoute([{x:-114,z:-114},{x:-114,z:114},{x:114,z:114},{x:114,z:-114}]);
  const schoolRoute=makeRoute([{x:70,z:-5},{x:106,z:-5},{x:106,z:215},{x:79,z:215},{x:79,z:225},{x:114,z:225},{x:114,z:5},{x:70,z:5}],{
    3:{x:79,z:220,radius:5,from:-Math.PI/2,to:-Math.PI*1.5},
    7:{x:70,z:0,radius:5,from:Math.PI/2,to:Math.PI*1.5},
  });
  const signalMap=new Map();
  function signalAt(x,z) {
    const key=`${x}:${z}`; if(signalMap.has(key))return signalMap.get(key);
    const root=new THREE.Group();root.position.set(x-10.5,0,z-10.5);root.name='Traffic signals';cityRoot.add(root);
    box(root,0,2.4,0,.22,4.8,.22,'#49616a');
    const heads={};
    for(const [axis,angle]of [['z',0],['x',Math.PI/2]]){
      const head=new THREE.Group();head.position.y=5.7;head.rotation.y=angle;root.add(head);
      box(head,0,0,0,.75,1.85,.6,'#344853');
      heads[axis]={};
      for(const [i,state]of ['red','amber','green'].entries()){
        const mat=new THREE.MeshBasicMaterial({color:'#31433b'});ownMaterials.set(`signal-${key}-${axis}-${state}`,mat);
        heads[axis][state]=add(head,geo('signal-bulb',()=>new THREE.SphereGeometry(1,7,5)),mat,0,.57-i*.57,.34,.19,.19,.08);
      }
    }
    for(const side of [-1,1]){
      box(cityRoot,x+side*9.5,.17,z-side*4, .32,.025,3.3,'#fff4d6');
      box(cityRoot,x+side*4,.17,z+side*9.5,3.3,.025,.32,'#fff4d6');
    }
    const signal={id:key,x,z,root,heads,offset:Math.round(random()*3),states:{x:'red',z:'red'}};
    signalMap.set(key,signal);signals.push(signal);return signal;
  }
  function stopPoints(route,halfLength) {
    const result=[];
    for(const segment of route.segments){
      if(segment.arc)continue;
      const axis=segment.axis,across=axis==='x'?'z':'x',direction=Math.sign(segment.b[axis]-segment.a[axis]);
      const crossRoad=ROAD_CENTRES.reduce((a,b)=>Math.abs(a-segment.a[across])<Math.abs(b-segment.a[across])?a:b);
      if(Math.abs(crossRoad-segment.a[across])>6)continue;
      for(const centre of ROAD_CENTRES){
        const at=centre-direction*(9.5+halfLength);
        const along=(at-segment.a[axis])*direction;
        if(along<.01||along>segment.length-.01)continue;
        const signal=signalAt(axis==='x'?centre:crossRoad,axis==='x'?crossRoad:centre);
        result.push({distance:segment.start+along,axis,signal});
      }
    }
    return result;
  }
  function vehicleModel(kind,color){
    const bus=kind==='bus',root=new THREE.Group(),length=bus?8.4:5.3,width=bus?2.8:2.55,wheels=[];
    box(root,0,bus?1.65:1.05,0,width,bus?2.35:.9,length,color);
    box(root,0,bus?3.5:1.96,bus?0:-.35,width-.28,bus?1.1:.92,bus?length-.35:2.55,color);
    box(root,0,.69,0,width+.14,.22,length-.3,'#4b5b62');
    if(bus){
      for(const side of [-1,1]){
        box(root,side*(width/2+.02),1.45,0,.04,.12,length-.25,'#53626a');
        for(let i=0;i<5;i++)box(root,side*(width/2+.025),2.95,-3.5+i*1.75,.045,1.02,1.28,'#add4df');
      }
      box(root,0,2.95,length/2+.025,width-.55,1.13,.06,'#b5dce4');
      const plate=box(root,0,3.84,length/2+.035,2.9,.5,.06,'#365565');plate.userData.label=color==='#edbd55'?'SCHOOL BUS':'CITY BUS';
      box(root,width/2+.035,1.75,2.2,.05,2.15,1.35,'#4d7180');
    }else{
      box(root,0,2.02,.965,1.95,.62,.045,'#b6dce5');
      box(root,0,2.02,-1.64,1.95,.62,.045,'#a4cbd4');
      for(const side of [-1,1])for(const z of [-.98,.3])box(root,side*1.145,2.02,z,.045,.62,.9,'#b6dce5');
    }
    for(const side of [-1,1]){
      box(root,side*(width*.31),1.15,length/2+.055,.45,.3,.08,'#fff3b9');
      box(root,side*(width*.31),1.15,-length/2-.055,.4,.26,.08,'#c96e67');
      for(const z of [-length*.32,length*.32]){
        const wheel=new THREE.Group();wheel.position.set(side*(width/2+.045),.57,z);root.add(wheel);
        const tyre=add(wheel,geo('tyre',()=>new THREE.CylinderGeometry(.58,.58,.32,10)),'#334854',0,0,0);tyre.rotation.z=Math.PI/2;
        const hub=add(wheel,geo('hub',()=>new THREE.CylinderGeometry(.27,.27,.35,10)),'#d6e2db',0,0,0);hub.rotation.z=Math.PI/2;wheels.push(wheel);
      }
    }
    // Include protruding lights, wheel hubs, and the bumper in traffic clearance.
    return {root,wheels,halfLength:length/2+.095,halfWidth:width/2+.22};
  }
  const specifications=[
    ['school-bus','bus','#edbd55',schoolRoute,0,8.2],
    ['family-car','car','#79b4b2',schoolRoute,schoolRoute.length*.55,9.3],
    ['city-bus','bus','#82acbf',outer,outer.length*.35,8.5],
    ['car-coral','car','#dd927d',inner,inner.length*.06,9.2],
    ['car-blue','car','#8aaccd',inner,inner.length*.32,10.2],
    ['car-cream','car','#e2cb8d',inner,inner.length*.61,9.7],
    ['car-plum','car','#b898bf',outer,outer.length*.08,9.8],
    ['car-green','car','#98bc8d',outer,outer.length*.7,9.1],
  ];
  for(const [id,kind,color,route,at,cruise]of specifications){
    const model=vehicleModel(kind,color),point=route.sample(at+(id==='school-bus'?0:random()*3));
    const vehicle={id,kind,...model,...point,route,distance:route.nearest(point),cruise,speed:0,hold:false,status:'waiting',
      stops:stopPoints(route,model.halfLength),_wait:id==='school-bus'?3:0,_dwelled:new Set(),_last:{x:point.x,z:point.z}};
    vehicle.root.name=id;vehicle.root.position.set(point.x,.09,point.z);vehicle.root.rotation.y=point.heading;cityRoot.add(vehicle.root);vehicles.push(vehicle);
    if(id==='school-bus')vehicle._dwelled.add('academy');
  }
  // Painted centre dashes on active routes leave Town Square's walking area alone.
  const stripePositions=[];
  for(const z of [-110,110,220])for(let x=-200;x<=130;x+=12)if(Math.abs(x%110)>14)stripePositions.push([x,z,3,.2]);
  for(const x of [-110,110])for(let z=-200;z<=240;z+=12)if(Math.abs(z%110)>14)stripePositions.push([x,z,.2,3]);
  const stripeGeometry=new THREE.BufferGeometry(),stripeVertices=[];
  for(const [x,z,w,d]of stripePositions)stripeVertices.push(x-w/2,.17,z-d/2,x-w/2,.17,z+d/2,x+w/2,.17,z+d/2,x-w/2,.17,z-d/2,x+w/2,.17,z+d/2,x+w/2,.17,z-d/2);
  stripeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(stripeVertices,3));stripeGeometry.computeVertexNormals();ownGeometry.set('road-stripes',stripeGeometry);add(cityRoot,stripeGeometry,'#f2dfa1',0,0,0);

  function pedestrianBlock(vehicle,point){
    const axes=rectangleAxes(point),radius=.95;
    const near=p=>{
      const dx=p.x-point.x,dz=p.z-point.z;
      return Math.abs(dx*axes[0].x+dz*axes[0].z)<vehicle.halfLength+radius+1.6
        && Math.abs(dx*axes[1].x+dz*axes[1].z)<vehicle.halfWidth+radius+.9;
    };
    // The explorer is a passenger while this vehicle is held by the ride UI.
    if(!vehicle.hold&&explorer&&lastMode==='city'&&near(explorer))return true;
    return people.some(p=>p.mode==='city'&&near(p));
  }
  function obstructed(vehicle,point){
    if(pedestrianBlock(vehicle,point))return 'waiting for a walker';
    for(const other of vehicles)if(other!==vehicle&&vehicleFootprintsOverlap({...vehicle,...point},other,.55))return 'waiting for traffic';
    return '';
  }
  function turnToward(person,x,z,dt){
    const wanted=Math.atan2(x-person.x,z-person.z);
    person.heading+=Math.atan2(Math.sin(wanted-person.heading),Math.cos(wanted-person.heading))*Math.min(1,dt*8);
  }
  function updatePerson(person,dt,time,paused){
    const same=person.mode===lastMode,near=explorer&&same?distance(person,explorer):Infinity;
    person.root.visible=same&&near<95;
    let moving=false;
    if(!paused){
      person._wait=Math.max(0,person._wait-dt);person._repath-=dt;
      if(person.following&&same&&explorer){
        if(near>3.4&&person._repath<=0){
          const length=near||1,target={x:explorer.x+(person.x-explorer.x)/length*3.1,z:explorer.z+(person.z-explorer.z)/length*3.1};
          person._path=findPath(person,target,world.colliders[person.mode],world.bounds[person.mode],person.radius);person._repath=.85;
        }
        if(near<=3.4)person._path=[];
      }else if(near<4.4){person._path=[];person._wait=.8;}
      else if(!person._path.length&&person._wait<=0){
        person._waypoint=(person._waypoint+1)%person.route.length;
        person._path=findPath(person,person.route[person._waypoint],world.colliders[person.mode],world.bounds[person.mode],person.radius);
        if(!person._path.length)person._wait=1;
      }
      const destination=person._path[0];
      if(destination&&person._wait<=0){
        const gap=distance(person,destination),step=Math.min(gap,dt*(person.following?Math.min(7,person.speed*2.8):person.speed));
        const next=moveWithCollisions(person,(destination.x-person.x)/(gap||1)*step,(destination.z-person.z)/(gap||1)*step,world.colliders[person.mode],world.bounds[person.mode],person.radius);
        moving=distance(person,next)>.001;
        if(moving)turnToward(person,next.x,next.z,dt);
        person.x=next.x;person.z=next.z;
        if(distance(person,destination)<.13){person._path.shift();if(!person._path.length&&!person.following)person._wait=1.1+person._phase*.2;}
        person._stalled=moving?0:person._stalled+dt;
        if(person._stalled>1){person._path=[];person._wait=.8;person._stalled=0;}
      }else if(near<5)turnToward(person,explorer.x,explorer.z,dt);
    }
    person.root.position.x=person.x;person.root.position.z=person.z;person.root.rotation.y=person.heading;
    person.interactable.x=person.x;person.interactable.z=person.z;
    if(person.root.visible)person._model.animate({time:time+person._phase,dt,moving,speaking:person.speaking});
  }
  function updateVehicle(vehicle,dt){
    vehicle.root.visible=lastMode==='city';
    if(vehicle.hold){vehicle.status='on your ride';return;}
    if(vehicle._wait>0){vehicle._wait=Math.max(0,vehicle._wait-dt);vehicle.speed=0;vehicle.status='at a stop';return;}
    let targetSpeed=vehicle.cruise,advanceLimit=Infinity,reason='driving';
    for(const stop of vehicle.stops){
      const ahead=((stop.distance-vehicle.distance)%vehicle.route.length+vehicle.route.length)%vehicle.route.length;
      if(ahead>22||trafficSignalState(simulationTime,stop.axis,stop.signal.offset)==='green')continue;
      targetSpeed=Math.min(targetSpeed,Math.sqrt(12*Math.max(0,ahead-.1)));advanceLimit=Math.min(advanceLimit,ahead);
      if(ahead<2)reason='waiting at the signal';
    }
    const proposed=vehicle.route.sample(vehicle.distance+Math.min(vehicle.cruise*.9,8));
    const upcoming=obstructed(vehicle,proposed);
    if(upcoming){targetSpeed=0;reason=upcoming;}
    const acceleration=targetSpeed<vehicle.speed?10:2.8;
    vehicle.speed+=clamp(targetSpeed-vehicle.speed,-acceleration*dt,acceleration*dt);
    let advance=Math.min(vehicle.speed*dt,Math.max(0,advanceLimit));
    const next=vehicle.route.sample(vehicle.distance+advance),block=obstructed(vehicle,next);
    if(block){vehicle.speed=0;advance=0;reason=block;}
    if(advance>0){
      const previous=vehicle.distance;vehicle.distance=(vehicle.distance+advance)%vehicle.route.length;
      if(vehicle.distance<previous)vehicle._dwelled.clear();
      const point=vehicle.route.sample(vehicle.distance);vehicle.x=point.x;vehicle.z=point.z;vehicle.heading=point.heading;
      if(vehicle.id==='school-bus')for(const [id,location]of [['academy',{x:70,z:-5}],['home',{x:79,z:215}]]){
        if(!vehicle._dwelled.has(id)&&distance(vehicle,location)<1.2){vehicle._wait=3;vehicle._dwelled.add(id);vehicle.speed=0;reason='at a stop';}
      }
      vehicle.wheels.forEach(w=>w.rotation.x+=advance/.58);
    }
    vehicle.status=reason;vehicle.root.position.set(vehicle.x,.09,vehicle.z);vehicle.root.rotation.y=vehicle.heading;
  }
  function update(dt,time=simulationTime,{mode='city',position,paused=false}={}){
    if(disposed)return;
    const delta=finite(dt)?clamp(dt,0,.12):0;
    explorer=position&&[position.x,position.z].every(finite)?position:null;
    if(mode!==lastMode&&companionId)setCompanion(null);
    lastMode=mode;
    for(const person of people)updatePerson(person,delta,finite(time)?time:simulationTime,paused);
    if(!paused){
      // Keep traffic and the passenger itinerary on the same clock on slower
      // devices. Small substeps retain clearance checks without dropping time.
      const steps=Math.max(1,Math.ceil(delta/.05)),step=delta/steps;
      for(let i=0;i<steps;i++){
        simulationTime+=step;
        for(const vehicle of vehicles)updateVehicle(vehicle,step);
      }
    }else for(const vehicle of vehicles)vehicle.root.visible=lastMode==='city';
    for(const signal of signals)for(const axis of ['x','z']){
      const state=trafficSignalState(simulationTime,axis,signal.offset);signal.states[axis]=state;
      for(const [name,bulb]of Object.entries(signal.heads[axis]))bulb.material.color.set(name===state?{red:'#ec7668',amber:'#edc660',green:'#8bc894'}[name]:'#344c48');
    }
  }
  function setCompanion(id){
    const chosen=id==null?null:people.find(person=>person.id===id&&person.mode===lastMode);
    if(id!=null&&!chosen)return false;
    for(const person of people){person.following=person===chosen;if(person.id===companionId||person===chosen){person._path=[];person._wait=0;person._repath=0;}}
    companionId=chosen?.id||null;return true;
  }
  function setVehiclePosition(id,x,z,heading=0){
    const vehicle=vehicles.find(v=>v.id===id);
    if(!vehicle||![x,z,heading].every(finite))return {x:vehicle?.x??0,z:vehicle?.z??0,moved:false,blocked:true};
    const initial=!vehicle.hold,far=distance(vehicle,{x,z})>20;
    vehicle.hold=true;const wanted={x,z,heading};
    // Boarding may reposition the vehicle; ordinary ride steps use the same
    // no-overlap rule as city traffic. The caller follows the returned position.
    // Boarding and driving need the same clearance. A smaller teleport margin
    // can strand both vehicles inside the other's normal stopping envelope.
    const block=(initial||far)?vehicles.some(other=>other!==vehicle&&vehicleFootprintsOverlap({...vehicle,...wanted},other,.55)):obstructed(vehicle,wanted);
    if(block)return {x:vehicle.x,z:vehicle.z,moved:false,blocked:true};
    const moved=distance(vehicle,wanted);vehicle.x=x;vehicle.z=z;vehicle.heading=heading;
    vehicle.root.position.set(x,.09,z);vehicle.root.rotation.y=heading;vehicle.root.visible=lastMode==='city';vehicle.status='on your ride';
    if(!initial&&!far)vehicle.wheels.forEach(w=>w.rotation.x+=moved/.58);
    return {x,z,moved:moved>0,blocked:false};
  }
  function releaseVehicle(id){
    const vehicle=vehicles.find(v=>v.id===id);if(!vehicle)return false;
    vehicle.hold=false;vehicle.distance=vehicle.route.nearest(vehicle);const point=vehicle.route.sample(vehicle.distance);
    vehicle.x=point.x;vehicle.z=point.z;vehicle.heading=point.heading;vehicle.speed=0;vehicle._wait=1.5;
    vehicle.root.position.set(point.x,.09,point.z);vehicle.root.rotation.y=point.heading;return true;
  }
  function dispose(){
    if(disposed)return;disposed=true;setCompanion(null);
    for(const person of people)person.root.removeFromParent();
    for(let i=world.interactables.length-1;i>=0;i--)if(addedInteractions.has(world.interactables[i]))world.interactables.splice(i,1);
    cityRoot.removeFromParent();ownGeometry.forEach(g=>g.dispose());ownMaterials.forEach(m=>m.dispose());characterMaterials.forEach(m=>m.dispose());
  }
  update(0,0,{mode:'city',position:world.spawns.city,paused:true});
  return {people,vehicles,signals,update,setCompanion,setVehiclePosition,releaseVehicle,dispose,get companionId(){return companionId;}};
}
