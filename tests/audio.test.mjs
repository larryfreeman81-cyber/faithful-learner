import test from 'node:test';
import assert from 'node:assert/strict';
import { createCityAudio, KEYBOARD_NOTES, CITY_RADIO_STATIONS } from '../game/audio.js';

class Parameter {
  constructor(){this.value=1;this.events=[];}
  setValueAtTime(value,time){this.events.push(['set',value,time]);}
  linearRampToValueAtTime(value,time){this.events.push(['linear',value,time]);}
  exponentialRampToValueAtTime(value,time){this.events.push(['exponential',value,time]);}
  cancelScheduledValues(time){this.events.push(['cancel',time]);}
}
class Node {
  constructor(){this.connections=[];this.disconnected=false;}
  connect(node){this.connections.push(node);}
  disconnect(){this.disconnected=true;this.connections=[];}
}
class FakeAudioContext {
  static instances=[];
  constructor(){this.currentTime=5;this.state='suspended';this.destination={};this.oscillators=[];this.gains=[];this.resumeCount=0;FakeAudioContext.instances.push(this);}
  createGain(){const node=new Node();node.gain=new Parameter();this.gains.push(node);return node;}
  createOscillator(){
    const node=new Node();node.frequency=new Parameter();node.stops=[];
    node.start=time=>{node.started=time;};node.stop=time=>{node.stops.push(time??this.currentTime);};
    this.oscillators.push(node);return node;
  }
  async resume(){this.resumeCount++;this.state='running';}
  async close(){this.state='closed';}
}
function contextFixture(t, getEnabled=()=>true){
  const old=globalThis.window;FakeAudioContext.instances=[];
  globalThis.window={AudioContext:FakeAudioContext};
  const audio=createCityAudio({getEnabled});
  t.after(async()=>{await audio.dispose();if(old===undefined)delete globalThis.window;else globalThis.window=old;});
  return audio;
}

test('music waits for an explicit unlock and handles an unavailable audio device', async t=>{
  const audio=contextFixture(t);
  assert.equal(FakeAudioContext.instances.length,0);
  assert.equal(audio.note(0),false);assert.equal(audio.playTune('garden'),false);
  assert.equal(FakeAudioContext.instances.length,0,'playback must not create audio outside a gesture');
  assert.equal(await audio.unlock(),true);
  const ctx=FakeAudioContext.instances[0];assert.equal(ctx.resumeCount,1);assert.equal(ctx.gains[0].gain.value,.18);
  assert.equal(await audio.unlock(),true);assert.equal(ctx.resumeCount,1);
  globalThis.window={};const unsupported=createCityAudio();
  assert.equal(await unsupported.unlock(),false);assert.equal(unsupported.note(0),false);await unsupported.dispose();
});

test('keyboard and a sung pattern schedule correct ascending notes and reject malformed input', async t=>{
  const audio=contextFixture(t);await audio.unlock();const ctx=FakeAudioContext.instances[0];
  assert.equal(KEYBOARD_NOTES.length,8);assert.ok(KEYBOARD_NOTES.every((key,i)=>!i||key.frequency>KEYBOARD_NOTES[i-1].frequency));
  for(const invalid of [-1,8,1.2,NaN,'0'])assert.equal(audio.note(invalid),false);
  assert.equal(audio.playPattern([0,1,2,4,5]),true);
  const notes=ctx.oscillators;
  assert.deepEqual(notes.map(n=>n.frequency.events[0][1]),[0,1,2,4,5].map(i=>KEYBOARD_NOTES[i].frequency));
  for(let i=1;i<notes.length;i++)assert.ok(Math.abs(notes[i].started-notes[i-1].started-.46)<1e-8);
  assert.equal(audio.playPattern([0,'1']),false);assert.equal(audio.playPattern([]),false);
  assert.equal(audio.playPattern(new Array(25).fill(0)),false);
  assert.equal(audio.playTune('toString'),false);
});

test('each radio station lasts through a short ride without cutting its opening notes', async t=>{
  const audio=contextFixture(t);await audio.unlock();const ctx=FakeAudioContext.instances[0];
  assert.equal(CITY_RADIO_STATIONS.length,4);
  for(const station of CITY_RADIO_STATIONS){
    const first=ctx.oscillators.length;assert.equal(audio.playTune(station.id),true);
    const notes=ctx.oscillators.slice(first);assert.ok(notes.length<=48);
    assert.ok(station.duration>=20&&station.duration<=30,`${station.id} must have a useful listening duration`);
    assert.equal(audio.tune,station.id);assert.equal(audio.playing,true);
    assert.ok(notes.every(n=>n.stops.length===1&&!n.disconnected),'scheduling later phrases must preserve earlier notes');
    const end=notes.at(-1).stops[0]-notes[0].started;
    assert.ok(Math.abs(end-station.duration)<.15,'displayed station duration should match the audio clock');
    assert.ok(notes.some(n=>n.type==='sine')&&notes.some(n=>n.type==='triangle'),'phrases change their gentle voicing');
  }
});

test('stopping or disabling sound cancels future notes and disconnects every live voice', async t=>{
  let enabled=true;const audio=contextFixture(t,()=>enabled);await audio.unlock();const ctx=FakeAudioContext.instances[0];
  audio.playTune('sunrise');const scheduled=[...ctx.oscillators];
  assert.ok(scheduled.at(-1).started>ctx.currentTime+20);
  assert.equal(audio.stop(),scheduled.length);assert.equal(audio.playing,false);assert.equal(audio.tune,null);
  assert.ok(scheduled.every(n=>n.stops.at(-1)===ctx.currentTime&&n.disconnected&&n.onended===null));
  audio.note(2);enabled=false;
  assert.equal(audio.note(4),false);assert.equal(audio.playing,false);
  assert.equal(await audio.unlock(),false);
  enabled=true;assert.equal(await audio.unlock(),true);assert.equal(audio.bell(),true);
  assert.equal(audio.stop(),2);
});

test('rapid keyboard presses stay bounded, completed notes release nodes, and disposal closes the device', async t=>{
  const audio=contextFixture(t);await audio.unlock();const ctx=FakeAudioContext.instances[0];
  for(let i=0;i<70;i++)assert.equal(audio.note(i%8),true);
  assert.equal(ctx.oscillators.filter(n=>!n.disconnected).length,48);
  const live=ctx.oscillators.filter(n=>!n.disconnected);
  for(const node of live)node.onended();
  assert.equal(audio.playing,false);assert.ok(live.every(n=>n.disconnected));
  audio.playPattern([0,2,4]);assert.equal(await audio.dispose(),true);
  assert.equal(ctx.state,'closed');assert.equal(audio.playing,false);
  assert.equal(audio.note(0),false);assert.equal(await audio.unlock(),false);
});
