import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../game/world.js';
import { findPath } from '../game/navigation.js';
import { createPopulation, trafficSignalState, vehicleFootprintsOverlap } from '../game/population.js';

function fixture(t, seed = 3) {
  const world = createWorld(), before = [...world.interactables];
  const population = createPopulation(world, { seed });
  t.after(() => { population.dispose(); world.dispose(); });
  return { world, population, before };
}
const separation = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function open(world, point, mode, radius) {
  const bounds = world.bounds[mode];
  return point.x >= bounds.minX + radius && point.x <= bounds.maxX - radius
    && point.z >= bounds.minZ + radius && point.z <= bounds.maxZ - radius
    && world.colliders[mode].every(c => Math.abs(point.x - c.x) >= c.w / 2 + radius - 1e-7
      || Math.abs(point.z - c.z) >= c.d / 2 + radius - 1e-7);
}
function snapshot(population) {
  return {
    people: population.people.map(p => ({id:p.id,x:p.x,z:p.z,speed:p.speed,lines:p.lines,scale:p.root.scale.toArray()})),
    vehicles: population.vehicles.map(v => ({id:v.id,x:v.x,z:v.z})),
    signals: population.signals.map(s => s.offset),
  };
}

test('city neighbours are reachable, distinct, local interactions across the school and venues', t => {
  const {world,population,before} = fixture(t);
  assert.ok(population.people.length >= 20);
  assert.equal(new Set(population.people.map(p => p.id)).size, population.people.length);
  assert.equal(new Set(population.people.map(p => p.mode)).size, Object.keys(world.scenes).length);
  for (const p of population.people) {
    assert.equal(p.root.parent, world.scenes[p.mode]);
    assert.ok(open(world,p,p.mode,p.radius), `${p.name} must stand outside walls`);
    assert.ok(findPath(world.spawns[p.mode],p,world.colliders[p.mode],world.bounds[p.mode],.75).length,
      `${p.name} must be reachable by the explorer`);
    assert.ok(p.route.every(point => open(world,point,p.mode,p.radius)), `${p.name} has a blocked stroll endpoint`);
    assert.equal(p.interactable.action, `person:${p.id}`);
    assert.equal(p.interactable.radius,4);
    assert.ok(p.lines.length >= 3 && p.lines.every(line => typeof line === 'string' && line.length > 20));
  }
  population.dispose();
  assert.deepEqual(world.interactables,before,'disposing the population preserves every world-owned interaction');
  assert.ok(population.people.every(p => p.root.parent === null));
  assert.ok(population.vehicles.every(v => v.root.parent?.parent === null));
});

test('the same day seed reproduces neighbours and traffic, while another day varies them', t => {
  const a=fixture(t,'day-4').population,b=fixture(t,'day-4').population,c=fixture(t,'day-5').population;
  assert.deepEqual(snapshot(a),snapshot(b));
  assert.notDeepEqual(snapshot(a),snapshot(c));
  for(let i=0;i<200;i++)for(const p of [a,b])p.update(.05,i*.05,{mode:'city',position:{x:0,z:18}});
  assert.deepEqual(snapshot(a),snapshot(b));
});

test('walking remains finite, collision safe, and synchronized with conversation positions', t => {
  const {world,population}=fixture(t);
  const start=new Map(population.people.map(p=>[p.id,{x:p.x,z:p.z}]));
  const moved=new Set();
  for(let i=0;i<1200;i++){
    population.update(.05,i*.05,{mode:'city',position:{x:0,z:18}});
    for(const p of population.people){
      assert.ok([p.x,p.z,p.heading].every(Number.isFinite),p.id);
      assert.ok(open(world,p,p.mode,p.radius),`${p.id} entered a collider`);
      assert.equal(p.root.position.x,p.x);assert.equal(p.root.position.z,p.z);
      assert.equal(p.interactable.x,p.x);assert.equal(p.interactable.z,p.z);
      if(separation(p,start.get(p.id))>1)moved.add(p.id);
    }
  }
  assert.equal(moved.size,population.people.length,'every neighbour has a usable stroll route');
  for(const p of population.people)p.root.traverse(node=>{
    assert.ok([...node.position.toArray(),...node.scale.toArray(),...node.quaternion.toArray()].every(Number.isFinite));
  });
  const before=snapshot(population);
  for(let i=0;i<30;i++)population.update(.05,80+i,{mode:'city',position:{x:0,z:18},paused:true});
  assert.deepEqual(snapshot(population),before,'a paused activity cannot drift people or traffic');
});

test('a walking companion approaches safely and stays in its own scene when the explorer leaves', t => {
  const {world,population}=fixture(t);
  const p=population.people.find(p=>p.id==='noah'),target={x:26,z:35};
  population.update(0,0,{mode:'city',position:target});
  assert.equal(population.setCompanion('noah'),true);
  let previous={x:p.x,z:p.z};
  for(let i=0;i<200;i++){
    population.update(.05,i*.05,{mode:'city',position:target});
    assert.ok(separation(previous,p)<=.351,'following may walk, not teleport');
    assert.ok(open(world,p,p.mode,p.radius));previous={x:p.x,z:p.z};
  }
  assert.ok(separation(p,target)<3.5);
  assert.equal(population.companionId,'noah');
  population.update(.05,11,{mode:'museum',position:world.spawns.museum});
  assert.equal(population.companionId,null);assert.equal(p.following,false);
  assert.equal(p.root.parent,world.scenes.city);assert.equal(p.root.visible,false);
  assert.equal(population.setCompanion('noah'),false,'a friend in another scene cannot be silently teleported');
});

test('signals never release conflicting directions and include an all-red clearance', () => {
  let allRed=false;
  for(let t=0;t<36;t+=.05){
    const x=trafficSignalState(t,'x'),z=trafficSignalState(t,'z');
    assert.ok(!(x==='green'&&z==='green'));
    if(x==='red'&&z==='red')allRed=true;
  }
  assert.ok(allRed);
  assert.equal(trafficSignalState(NaN,'x'),'green');
});

test('six minutes of traffic obey stop lines, keep separate footprints, and progress around roads', t => {
  const {world,population}=fixture(t);
  const travelled=new Map(population.vehicles.map(v=>[v.id,0]));
  const roads=world.mapFeatures.filter(feature=>feature.type==='road');
  const onRoad=p=>roads.some(r=>Math.abs(p.x-r.x)<=r.w/2&&Math.abs(p.z-r.z)<=r.d/2);
  for(const v of population.vehicles)for(let at=0;at<v.route.length;at+=.5){
    const p=v.route.sample(at);
    assert.ok(Math.abs(p.x)>35||Math.abs(p.z)>45,'traffic must stay out of Town Square paths');
    assert.ok(p.x<150,'traffic must not enter the river');
    assert.ok([-220,-110,0,110,220].some(centre=>Math.abs(p.x-centre)<=8||Math.abs(p.z-centre)<=8),`${v.id} left a road`);
    for(const forward of [-v.halfLength,v.halfLength])for(const sideways of [-v.halfWidth,v.halfWidth]){
      const corner={x:p.x+Math.sin(p.heading)*forward+Math.cos(p.heading)*sideways,
        z:p.z+Math.cos(p.heading)*forward-Math.sin(p.heading)*sideways};
      assert.ok(onRoad(corner),`${v.id} swings over the curb near ${p.x},${p.z}`);
    }
  }
  for(let i=0;i<7200;i++){
    const old=new Map(population.vehicles.map(v=>[v.id,v.distance]));
    population.update(.05,i*.05,{mode:'city',position:{x:0,z:18}});
    for(const v of population.vehicles){
      const advance=(v.distance-old.get(v.id)+v.route.length)%v.route.length;
      travelled.set(v.id,travelled.get(v.id)+advance);
      assert.ok([v.x,v.z,v.heading,v.speed].every(Number.isFinite));
      for(const stop of v.stops){
        const ahead=(stop.distance-old.get(v.id)+v.route.length)%v.route.length;
        if(ahead>1e-5&&ahead<advance-1e-5)assert.equal(stop.signal.states[stop.axis],'green',`${v.id} crossed a red stop line`);
      }
    }
    for(let a=0;a<population.vehicles.length;a++)for(let b=a+1;b<population.vehicles.length;b++){
      assert.equal(vehicleFootprintsOverlap(population.vehicles[a],population.vehicles[b],0),false,
        `vehicle collision at ${i*.05}s: ${population.vehicles[a].id}/${population.vehicles[b].id}`);
    }
  }
  for(const v of population.vehicles)assert.ok(travelled.get(v.id)>v.route.length,`${v.id} became permanently stuck`);
});

test('traffic yields before reaching an explorer and resumes when the crossing is clear', t => {
  const {population}=fixture(t),car=population.vehicles.find(v=>v.id==='car-coral');
  const crossing=car.route.sample(car.distance+12),start={x:car.x,z:car.z};
  for(let i=0;i<140;i++){
    population.update(.05,i*.05,{mode:'city',position:crossing});
    assert.ok(separation(car,crossing)>car.halfLength+1,'the vehicle reached the explorer');
  }
  assert.equal(car.speed,0);assert.equal(car.status,'waiting for a walker');
  const stopped=car.distance;
  for(let i=0;i<120;i++)population.update(.05,7+i*.05,{mode:'city',position:{x:0,z:18}});
  assert.ok(car.distance>stopped+5);assert.ok(separation(car,start)>5);
});

test('boarding preserves an occupied stop and held rides retain coordinates and ignore their own passenger', t => {
  const {population}=fixture(t),bus=population.vehicles.find(v=>v.id==='school-bus'),car=population.vehicles.find(v=>v.id==='family-car');
  const original={x:car.x,z:car.z};
  const blocked=population.setVehiclePosition(car.id,bus.x,bus.z,bus.heading);
  assert.equal(blocked.blocked,true);assert.equal(blocked.moved,false);
  assert.deepEqual({x:car.x,z:car.z},original);
  const placed=population.setVehiclePosition(car.id,70,215,-Math.PI/2);
  assert.equal(placed.blocked,false);assert.equal(car.hold,true);
  for(let i=0;i<40;i++)population.update(.05,i*.05,{mode:'city',position:{x:car.x,z:car.z}});
  assert.deepEqual({x:car.x,z:car.z},{x:70,z:215});
  assert.equal(population.setVehiclePosition(car.id,69.7,215,-Math.PI/2).blocked,false,'passenger position must not stop their own ride');
  assert.equal(population.releaseVehicle(car.id),true);assert.equal(car.hold,false);
  const invalid=population.setVehiclePosition(car.id,NaN,0,0);
  assert.equal(invalid.blocked,true);assert.ok([invalid.x,invalid.z].every(Number.isFinite));
});

// Exercise the public ride-home contract in the same order as the game loop:
// move the passenger vehicle, then advance residents and ordinary traffic.
// The initial family-car case catches a smaller boarding clearance trapping
// both the car and the departing school bus inside their stopping envelopes.
const journeys=[
  {seed:1,warmup:0,dt:1/30},{seed:1,warmup:0,dt:.12},
  {seed:9,warmup:0,dt:1/30},{seed:9,warmup:0,dt:.12},
  {seed:3,warmup:20,dt:.12},{seed:3,warmup:60,dt:1/30},
];
for(const vehicleId of ['family-car','school-bus'])for(const scenario of journeys){
  test(`${vehicleId} arrives with live traffic: seed ${scenario.seed}, departure ${scenario.warmup}s, frame ${scenario.dt.toFixed(3)}s`,t=>{
    const {population}=fixture(t,scenario.seed),dt=scenario.dt;
    for(let time=0;time<scenario.warmup;time+=dt)population.update(dt,time,{mode:'city',position:{x:0,z:18}});
    const vehicle=population.vehicles.find(v=>v.id===vehicleId);
    const route=[{x:105,z:-5},{x:105,z:215},{x:79,z:215}];
    let position={x:70,z:-12},boarded=false,index=0,time=0,wait=0,longestWait=0;
    while(time<80&&index<route.length){
      if(!boarded){
        const result=population.setVehiclePosition(vehicleId,70,-5,Math.PI/2);
        if(!result.blocked){boarded=true;position={x:result.x,z:result.z};}
      }else{
        const target=route[index],dx=target.x-vehicle.x,dz=target.z-vehicle.z,gap=Math.hypot(dx,dz);
        if(gap<.3)index++;
        else{
          const step=Math.min(gap,dt*(vehicleId==='school-bus'?12:14));
          const result=population.setVehiclePosition(vehicleId,vehicle.x+dx/gap*step,vehicle.z+dz/gap*step,Math.atan2(dx,dz));
          position={x:result.x,z:result.z};
          wait=result.blocked?wait+dt:0;longestWait=Math.max(longestWait,wait);
        }
      }
      population.update(dt,time+scenario.warmup,{mode:'city',position});time+=dt;
      for(const other of population.vehicles)if(other!==vehicle){
        assert.equal(vehicleFootprintsOverlap(vehicle,other,0),false,`${vehicleId} collided with ${other.id}`);
      }
    }
    assert.equal(index,route.length,`${vehicleId} stayed stuck at ${vehicle.x},${vehicle.z}`);
    assert.ok(longestWait<15,'a traffic queue must clear instead of becoming a deadlock');
    assert.ok(separation(vehicle,route.at(-1))<.3,'the vehicle must reach the home stop itself');
    population.releaseVehicle(vehicleId);
  });
}
