/** Original activities and illustrations. Factual references were checked on
 * 2026-12-06. The town, its residents, votes, monument, and stories are fictional.
 * Clinic activities explain anatomy only; they never diagnose a child. */
export const AGE_BANDS = Object.freeze({ Asher: 7, Joseph: 5, Caleb: 3 });
export function profileAge(name) { return Object.hasOwn(AGE_BANDS, name) ? AGE_BANDS[name] : 5; }
export function normalizeAge(age = 5) { return typeof age === 'number' && Number.isFinite(age) ? age < 4 ? 3 : age < 6 ? 5 : 7 : 5; }

const escape = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const DRAW = {
  shell:'<path d="M16 56C2 22 40 4 64 22c24 24-5 49-25 35-16-11 2-30 14-20 8 7-2 17-8 10" fill="#eacb8f"/><path d="m20 58-9 8 25-2"/>',
  ball:'<circle cx="40" cy="40" r="27" fill="#82bfcc"/><path d="M19 22q23 12 42 0M16 55q24-16 48 0M40 13q-17 27 0 54" fill="none"/>',
  moon:'<circle cx="40" cy="40" r="26" fill="#d8dfdb"/><circle cx="31" cy="29" r="6" fill="#b2c2bf" stroke="none"/><circle cx="49" cy="47" r="9" fill="#b2c2bf" stroke="none"/>',
  sun:'<circle cx="40" cy="40" r="18" fill="#f3c568"/><path d="M40 5v9m0 52v9M5 40h9m52 0h9M15 15l7 7m36 36 7 7M15 65l7-7m36-36 7-7" fill="none"/>',
  wheel:'<path d="M13 22h45l-4 30H22z" fill="#dfaa7a"/><path d="M58 22h10"/><circle cx="26" cy="60" r="8" fill="#678995"/><circle cx="51" cy="60" r="8" fill="#678995"/>',
  box:'<path d="m14 24 25-12 27 13v37L39 72 14 59z" fill="#d5ad7f"/><path d="m14 24 25 12 27-11M39 36v36" fill="none"/>',
  triangle:'<path d="M40 12 70 65H10z" fill="#dc9d88"/>',
  circle:'<circle cx="40" cy="40" r="27" fill="#8fbdd0"/>',
  rock:'<path d="m12 51 12-29 30-7 15 25-8 23-37 3z" fill="#9ba8a7"/><path d="m23 35 8 4m14-12 6 5m-5 19 10 4m-23 3 3-8" stroke="#f1dfc5" stroke-width="6"/>',
  pot:'<path d="M23 17h34v8c0 7 11 12 11 25 0 19-56 19-56 0 0-13 11-18 11-25z" fill="#d89c76"/><path d="M24 37h32M18 51h44" stroke="#f6d89c" stroke-width="5"/>',
  tree:'<path d="M35 42h10v30H35z" fill="#b28562"/><circle cx="40" cy="30" r="24" fill="#8fbd80"/><circle cx="24" cy="39" r="15" fill="#8fbd80"/><circle cx="55" cy="39" r="15" fill="#8fbd80"/>',
  bench:'<path d="M12 29h56v15H12zM10 49h60v9H10z" fill="#d7a876"/><path d="M18 58v14M62 58v14" stroke-width="6"/>',
  book:'<path d="M40 22C27 12 13 16 8 19v43c14-5 24-1 32 5 8-6 18-10 32-5V19c-5-3-19-7-32 3z" fill="#91b9cc"/><path d="M40 22v45M17 31l14 2m-14 8 14 2m18-10 14-2m-14 12 14-2" fill="none"/>',
  ear:'<path d="M29 57c-25-21-10-49 12-48 25 0 33 29 16 43-9 8-3 20-17 20-8 0-11-6-11-15z" fill="#e2b18c"/><path d="M29 35c-3-20 26-19 25-1-1 10-15 8-13 20" fill="none"/>',
  speaker:'<path d="M12 32h15l22-18v52L27 48H12z" fill="#d49d99"/><path d="M58 27q15 13 0 26m8-35q24 22 0 44" fill="none"/>',
  person:'<circle cx="40" cy="19" r="12" fill="#bf8e6b"/><path d="M27 36h26v24H27z" fill="#87b9bf"/><path d="M28 37 15 53m37-16 13 16M33 60v15m14-15v15" fill="none" stroke-width="7"/>',
  together:'<circle cx="27" cy="17" r="10" fill="#bf8e6b"/><circle cx="57" cy="35" r="8" fill="#bf8e6b"/><path d="M19 32h17v27H19z" fill="#79acb2"/><path d="M50 47h15v17H50z" fill="#edbc66"/><path d="m35 37 15 14M22 59v16m12-16v16M53 64v11m9-11v11" fill="none" stroke-width="5"/>',
  apple:'<path d="M40 26C8 5 4 54 26 67c8 5 10 0 14 0s8 5 16 0c22-13 18-62-16-41z" fill="#d58a7c"/><path d="M40 27V10m1 9q20 0 18-13-15-1-18 13" fill="#8eb979"/>',
  drum:'<ellipse cx="40" cy="28" rx="27" ry="12" fill="#f2dca8"/><path d="M13 28v27c0 17 54 17 54 0V28" fill="#87b8c0"/><ellipse cx="40" cy="28" rx="27" ry="12" fill="#f2dca8"/><path d="m21 40 10 19 10-19 10 19 10-19M14 9l23 10m28-10L43 19" fill="none"/>',
  clap:'<path d="m16 48 6-28 7 2-2 18 8-29 7 2-6 31 10-24 6 3-9 30 12-12 7 6-20 22H26z" fill="#d7a883"/><path d="m56 12 7-7m0 20h12M46 8V1" fill="none"/>',
  water:'<path d="M40 8C32 24 15 41 15 53c0 28 50 28 50 0 0-12-17-29-25-45z" fill="#84c7d7"/><path d="M26 52q0 12 13 13" fill="none" stroke="#f4fcff"/>',
  heart:'<path d="M40 66C2 44 3 14 24 12c9-1 14 5 16 10 2-5 7-11 16-10 21 2 22 32-16 54z" fill="#82b8ce"/><path d="m12 39 15 0 7-13 11 27 7-14h16" fill="none" stroke="#fff3de" stroke-width="4"/>',
  lungs:'<path d="M37 12v22m6-22v22M40 29l-11 9m11-9 11 9" fill="none" stroke="#c89090" stroke-width="6"/><path d="M32 23C13 25 8 48 12 63c5 10 24 7 24-7V31zM48 23c19 2 24 25 20 40-5 10-24 7-24-7V31z" fill="#dfa8a6"/>',
  bone:'<path d="M20 17c-13-9-22 7-9 15 3 2 7 2 10 0l27 27c-2 3-2 7 0 10 8 13 24 4 15-9 13 1 15-19 1-19-4 0-7 2-9 5L29 20c5-2 6-6 4-10-6-12-23-3-13 7z" fill="#f3e5c2"/>',
  foot:'<path d="M30 10h21v35l18 11v15H18V58l12-17z" fill="#a8b9ca"/>',
  helmet:'<path d="M14 42c0-38 52-38 52 0l8 10H6z" fill="#eab85f"/><path d="M35 12h10v31H35z" fill="#d8906c"/><path d="M16 53v11h48V53" fill="none"/>',
  outside:'<path d="M9 65V27h35v38z" fill="#b3cdbf"/><path d="M17 34h17v31H17z" fill="#fff7df"/><path d="M28 49h40m-10-10 10 10-10 10" fill="none" stroke="#477d68" stroke-width="6"/>',
  home:'<path d="m8 32 32-23 32 23v38H8z" fill="#d8b68c"/><path d="M30 47h20v23H30z" fill="#7ea8bb"/><path d="M8 32h64"/>',
  elephant:'<ellipse cx="38" cy="41" rx="27" ry="20" fill="#9eaeb5"/><circle cx="57" cy="28" r="18" fill="#aab8bd"/><ellipse cx="46" cy="30" rx="12" ry="15" fill="#c3cdd0"/><path d="M69 33v21q0 17-12 13" fill="none" stroke="#9eaeb5" stroke-width="12"/><path d="M20 52v19m28-19v19" stroke-width="10"/><circle cx="63" cy="25" r="2" fill="#294942"/>',
  giraffe:'<path d="M21 51h27V18h17v38H48v17H38V59H28v14H18V54z" fill="#e8c078"/><ellipse cx="59" cy="13" rx="14" ry="9" fill="#e8c078"/><path d="m53 8-2-6m11 5 3-5"/><path d="M52 26h8m-8 13h8M24 52l9 2" stroke="#a37755" stroke-width="7"/><circle cx="65" cy="12" r="2"/>',
  penguin:'<ellipse cx="40" cy="41" rx="23" ry="32" fill="#465763"/><ellipse cx="40" cy="49" rx="15" ry="21" fill="#fff5db"/><circle cx="32" cy="25" r="5" fill="white"/><circle cx="48" cy="25" r="5" fill="white"/><circle cx="33" cy="25" r="2"/><circle cx="47" cy="25" r="2"/><path d="m33 33 7 8 7-8zM20 72h17m6 0h17" fill="#e1ab5c" stroke="#b98e51" stroke-width="5"/>',
  tiger:'<ellipse cx="38" cy="46" rx="29" ry="19" fill="#e7ac6c"/><circle cx="61" cy="28" r="16" fill="#e7ac6c"/><path d="M15 40l8 14m5-24 7 23m8-22 4 17m7-28 8 8M21 61v12m28-12v12" fill="none" stroke="#58616a" stroke-width="6"/><circle cx="66" cy="26" r="2"/><path d="M68 35h5"/>',
  tortoise:'<path d="M12 51c0-45 51-45 51 0z" fill="#92ad77"/><path d="m25 26 13 16 13-16M15 48h47M38 42v8" fill="none"/><ellipse cx="69" cy="45" rx="9" ry="8" fill="#b3bd86"/><path d="M23 53v12m30-12v12" stroke-width="10"/><circle cx="72" cy="43" r="2"/>',
  bird:'<ellipse cx="34" cy="44" rx="23" ry="17" fill="#a4c2ce"/><circle cx="54" cy="30" r="15" fill="#a4c2ce"/><path d="m67 29 10 5-11 5M12 42 3 28l3 24" fill="#e9b65e"/><path d="m28 38 13 8-15 7M27 61v10m17-10v10" fill="none"/><circle cx="59" cy="27" r="2"/>',
  paw:'<ellipse cx="40" cy="52" rx="20" ry="16" fill="#ac8f78"/><circle cx="16" cy="33" r="9" fill="#ac8f78"/><circle cx="32" cy="20" r="9" fill="#ac8f78"/><circle cx="50" cy="21" r="9" fill="#ac8f78"/><circle cx="66" cy="35" r="9" fill="#ac8f78"/>',
};
function iconSvg(name, label = name) { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" role="img" aria-label="${escape(label)}"><g stroke="#34544e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${DRAW[name] || DRAW.book}</g></svg>`; }
const placed = (name,x,y,size=80) => `<g transform="translate(${x} ${y}) scale(${size/80})">${DRAW[name] || DRAW.book}</g>`;
const text = (label,x,y,size=15) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${size}" font-weight="700" fill="#34544e" stroke="none">${escape(label)}</text>`;
function diagram(label,body) { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 210" role="img" aria-label="${escape(label)}"><title>${escape(label)}</title><rect width="360" height="210" rx="20" fill="#f0f3e7"/><g stroke="#34544e" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`; }
const VISUALS = {
  fossils:diagram('A shell impression and a footprint preserved in rock',placed('rock',34,20,145)+placed('shell',67,48,75)+placed('rock',199,34,130)+placed('paw',230,58,65)+text('CLUES FROM LONG AGO',180,190)),
  space:diagram('Sunlight travels from the Sun to the Moon; sizes are not to scale',placed('sun',25,41,115)+placed('moon',231,57,90)+'<path d="M145 95h69m-11-9 11 9-11 9" stroke="#dcae4c" stroke-width="5" fill="none"/>'+text('SUNLIGHT',180,132)+text('A MODEL — NOT TO SCALE',180,190,11)),
  inventions:diagram('A box on a cart with wheels beside a box without wheels',placed('box',33,36,105)+placed('wheel',205,32,115)+text('LIFT',85,176)+text('ROLL',265,176)),
  art:diagram('A repeating pattern of three triangles and three circles',[0,1,2,3,4,5].map((n)=>placed(n%2?'circle':'triangle',19+n*54,62,50)).join('')+text('LOOK FOR THE REPEATING UNIT',180,176,12)),
  earth:diagram('A speckled rock and a simplified mineral model labeled quartz and feldspar',placed('rock',20,40,120)+'<circle cx="258" cy="104" r="58" fill="#d4ccc0"/><path d="m211 70 26-13 17 23-15 23zM265 111l27-21 15 31-15 29z" fill="#e8ded0"/><path d="m254 69 22-8 11 22-20 9zM220 115l23-7 15 30-23 17z" fill="#d5b3a1"/><path d="M141 103h38m-9-8 9 8-9 8M241 31l-8 42M246 173l-8-39" fill="none"/>'+text('QUARTZ',242,24,12)+text('FELDSPAR',260,188,12)+text('ROCK',80,178)+text('MINERAL MODEL',80,198,10)),
  history:diagram('A pottery vessel and a broken pottery fragment, both artifacts made by people',placed('pot',48,30,120)+'<path d="m236 62 63 10-16 62-50-22z" fill="#d89c76"/><path d="m238 88 53 8" fill="none" stroke="#f6d89c" stroke-width="7"/>'+text('WHOLE POT',105,176)+text('A FRAGMENT',270,176)+text('ARTIFACTS MADE BY PEOPLE',180,202,11)),
  vote:diagram('Five pretend votes: three for a tree and two for a bench',placed('tree',26,19,65)+placed('bench',26,114,65)+[0,1,2].map(n=>`<circle cx="${142+n*65}" cy="50" r="20" fill="#9bc492"/>`).join('')+[0,1].map(n=>`<circle cx="${142+n*65}" cy="145" r="20" fill="#e2ba83"/>`).join('')+text('ONE TOKEN FOR EACH PERSON',180,201,11)),
  services:diagram('A community library and shared reading books','<path d="m51 80 125-54 125 54v85H51z" fill="#d2c2a2"/><path d="M70 92h212"/><path d="M87 93v69m44-69v69m88-69v69m44-69v69" stroke="#faf0d5" stroke-width="15"/>'+placed('book',145,88,66)+text('COMMUNITY LIBRARY',180,191)),
  listening:diagram('One child speaks while two others listen',placed('person',34,83,83)+placed('person',137,83,83)+placed('person',241,83,83)+'<path d="M39 20h116v49H85L69 82V69H39z" fill="#fff6d7"/>'+text('MY IDEA',97,52,14)+placed('ear',175,25,39)+placed('ear',280,25,39)),
  study:diagram('Six apples arranged in two rows of three',[0,1,2,3,4,5].map(n=>placed('apple',67+(n%3)*83,14+Math.floor(n/3)*83,66)).join('')+text('COUNT AND SHARE',180,198)),
  music:diagram('A pattern: drum, clap, drum, clap, then a question mark',placed('drum',22,57,57)+placed('clap',88,57,57)+placed('drum',154,57,57)+placed('clap',220,57,57)+text('?',310,107,39)+text('TAP • CLAP • TAP • CLAP',180,180,13)),
  heart:diagram('A blue cartoon heart symbol with arrows showing a circulation loop',placed('heart',125,53,100)+'<path d="M225 74c76-17 65 99-4 91m8-10-8 10 13 6M130 74c-76-17-65 99 4 91m-8-101 4 10-13 2" fill="none" stroke="#6c9fb5" stroke-width="7"/>'+text('A HEART SYMBOL · BLOOD MOVES',180,193,11)),
  lungs:diagram('A simplified pair of lungs connected to an airway',placed('lungs',100,14,155)+'<path d="M53 73h42m-9-8 9 8-9 8M266 120h41m-10-8 10 8-10 8" fill="none" stroke="#78aebf" stroke-width="5"/>'+text('AIR IN',56,51,12)+text('AIR OUT',300,154,12)+text('A SIMPLE BODY MODEL',180,195,12)),
  bones:diagram('A simplified rib cage around a heart symbol','<path d="M180 28v140m0-115c-83-31-83 27 0 18m0 0c-79-17-79 35 0 20m0 0c-66-15-66 35 0 19m0-57c83-31 83 27 0 18m0 0c79-17 79 35 0 20m0 0c66-15 66 35 0 19" fill="none" stroke="#b2a382" stroke-width="9"/>'+placed('heart',156,65,48)+text('RIBS HELP PROTECT ORGANS',180,194,12)),
  crossing:diagram('An adult and child wait at a crossing; a car has stopped','<rect x="0" y="100" width="360" height="110" fill="#8a9da6" stroke="none"/>'+[0,1,2,3,4].map(n=>`<rect x="122" y="${105+n*22}" width="52" height="12" fill="#fff5d9" stroke="none"/>`).join('')+placed('together',109,22,72)+'<rect x="239" y="129" width="89" height="40" rx="10" fill="#c79485"/><circle cx="255" cy="171" r="10" fill="#526970"/><circle cx="309" cy="171" r="10" fill="#526970"/>'+text('WAIT WITH YOUR GROWN-UP',180,19,11)),
  help:diagram('A child tells a trusted grown-up about a broken playground gate',placed('together',30,63,112)+'<path d="M206 61v99m104-99v99M207 74h103m-103 26 103 24M207 142h103" fill="none" stroke="#c09970" stroke-width="8"/>'+text('TELL A TRUSTED GROWN-UP',180,192,12)),
  equipment:diagram('Firefighter helmet, protective boots, and clothing',placed('helmet',21,50,95)+placed('foot',134,69,80)+'<path d="m246 44-25 26 17 18 12-12v73h58V76l12 12 17-18-25-26z" fill="#c5ae7a"/><path d="M249 115h60" stroke="#f6db82" stroke-width="9"/>'+text('EQUIPMENT FOR TRAINED HELPERS',180,190,11)),
  exit:diagram('A family practices leaving a house for an outside meeting place',placed('home',18,52,105)+placed('tree',234,12,105)+placed('together',239,107,72)+'<path d="M129 126h89m-12-10 12 10-12 10" fill="none" stroke="#5b987d" stroke-width="7"/>'+text('PRACTICE WITH YOUR GROWN-UP',180,197,11)),
  elephant:diagram('An elephant uses its trunk near water',placed('elephant',60,18,165)+'<ellipse cx="271" cy="155" rx="57" ry="19" fill="#a4d7df"/>'+text('LOOK AT THE TRUNK',180,198)),
  giraffe:diagram('A giraffe reaches leaves high on a tree',placed('tree',200,7,167)+placed('giraffe',56,15,170)+text('COMPARE THE HEIGHTS',180,198)),
  penguin:diagram('An African penguin on a rocky shore beside water','<path d="M0 126q85-32 175 0t185 0v84H0z" fill="#a4d6df" stroke="none"/><path d="m24 157 23-62 62-15 41 75z" fill="#bbc2b6"/>'+placed('penguin',55,24,117)+text('SHORE AND WATER',258,185,12)),
  tiger:diagram('A tiger’s stripes among bands of grass and shade',[0,1,2,3,4,5,6].map(n=>`<path d="m${25+n*48} 185 14-139" stroke="#a0ba84" stroke-width="18"/>`).join('')+placed('tiger',81,37,186)+text('STRIPES BREAK UP AN OUTLINE',180,203,11)),
  tortoise:diagram('A tortoise with a shell attached to its body',placed('tortoise',76,18,190)+text('THE SHELL IS PART OF THE BODY',180,196,11)),
  habitat:diagram('A habitat provides suitable food, water, shelter, and space',placed('apple',24,23,65)+placed('water',133,23,65)+placed('tree',247,23,65)+'<rect x="24" y="122" width="288" height="54" rx="14" fill="#d8e7c5" stroke-dasharray="7 5"/>'+text('FOOD',57,110,11)+text('WATER',165,110,11)+text('SHELTER',280,110,11)+text('ROOM TO MOVE',168,155,14)),
  monument:diagram('An imaginary monument to Wonder City helpers','<path d="M95 173h171v18H95zM116 130h130v43H116z" fill="#b9beb0"/>'+placed('person',140,18,90)+placed('book',164,67,57)+text('OUR CITY HELPERS',181,154,11)+text('FICTIONAL WONDER CITY MONUMENT',180,208,10)),
  birds:diagram('Three birds sit on a branch while a visitor watches from a distance','<path d="M18 120h286" fill="none" stroke="#b28d67" stroke-width="11"/>'+placed('bird',25,58,66)+placed('bird',112,58,66)+placed('bird',199,58,66)+text('WATCH QUIETLY • GIVE THEM SPACE',180,188,11)),
};
const SOURCE = {
  fossils:'https://www.nps.gov/subjects/fossils/what-is-a-fossil.htm',
  moon:'https://science.nasa.gov/moon/moonlight/',
  inventions:'https://www.uspto.gov/kids/lets-start-creating',
  art:'https://www.nga.gov/educational-resources/elements-art/elements-art-shape',
  earth:'https://www.usgs.gov/news/science-snippet/earthword-rock-vs-mineral',
  minerals:'https://www.usgs.gov/science/science-explorer/minerals/minerals-101',
  history:'https://www.nps.gov/subjects/archeology/people-places-artifacts.htm',
  artifacts:'https://www.nps.gov/subjects/archeology/artifacts.htm',
  context:'https://www.nps.gov/subjects/archeology/about-archeology.htm',
  council:'https://www.gov.uk/understand-how-your-council-works',
  meetings:'https://www.gov.uk/understand-how-your-council-works/decision-making',
  heart:'https://www.nhlbi.nih.gov/health/heart', lungs:'https://www.nhlbi.nih.gov/health/lungs',
  bones:'https://www.niams.nih.gov/health-topics/educational-resources/health-lesson-learning-about-bones',
  crossing:'https://www.nhtsa.gov/road-safety/pedestrian-safety',
  help:'https://www.missingkids.org/theissues/nonfamily',
  equipment:'https://www.fdnysmart.org/protective-gear/',
  fire:'https://www.usfa.fema.gov/prevention/home-fires/at-risk-audiences/children/',
  elephant:'https://animals.sandiegozoo.org/animals/elephant',
  giraffe:'https://animals.sandiegozoo.org/animals/giraffe',
  penguin:'https://animals.sandiegozoo.org/animals/african-penguin',
  swimming:'https://sandiegozoowildlifealliance.org/story-hub/zoonooz/picture-a-penguin',
  tiger:'https://animals.sandiegozoo.org/animals/tiger',
  tortoise:'https://animals.sandiegozoo.org/animals/turtle-and-tortoise',
  habitat:'https://www.nps.gov/teachers/classrooms/basics-of-habitat.htm',
  birds:'https://www.nps.gov/articles/000/idkt_feedingwildlife.htm',
  birdWatching:'https://home.nps.gov/articles/000/wildlifewatching.htm',
};
const q = (prompt,choices,answer,explanation,icons=[]) => ({prompt,choices,answer,explanation,choiceIcons:icons.map((name,index)=>iconSvg(name,choices[index]))});
const catalog=[];
function station(id,venue,title,description,visual,fact,sources,variants,fiction=false) {
  // Vary the correct position across the gallery while keeping each picture
  // attached to its label. UI-level shuffling can still vary repeat visits.
  const arranged = Object.fromEntries(Object.entries(variants).map(([age, variant]) => {
    const offset = catalog.length % variant.choices.length;
    const rotate = values => values.slice(offset).concat(values.slice(0, offset));
    return [age, { ...variant, choices: rotate(variant.choices),
      answer: (variant.answer - offset + variant.choices.length) % variant.choices.length,
      choiceIcons: variant.choiceIcons.length ? rotate(variant.choiceIcons) : [] }];
  }));
  catalog.push({id,venue,title,description,icon:visual,visual:VISUALS[visual],fact,sourceUrls:sources.map(key=>SOURCE[key]),variants:arranged,fiction});
}

station('museum-fossils','museum','Clues in stone','Compare a shell print and an ancient footprint.','fossils','Fossils preserve evidence of earlier living things. A preserved footprint can show an animal’s activity without preserving its body.',['fossils'],{
  3:q('Find the shell print.',['Shell print','Toy ball'],0,'You matched the curved shell print.',['shell','ball']),
  5:q('Which museum object is a clue about life long ago?',['A new toy ball','A shell preserved in rock','A paper ticket'],1,'The shell in rock is evidence of an earlier living thing.'),
  7:q('The rock has a fossil footprint. What can this evidence tell us?',['The animal’s exact color','The animal’s name','An animal moved across this place'],2,'A footprint records an action. It cannot by itself tell us an animal’s color or name.'),
});
station('museum-space','museum','Follow the moonlight','Trace the arrow from the Sun toward the Moon.','space','The Moon is visible because its surface reflects sunlight. This illustration is a simplified model; sizes and distances are not to scale.',['moon'],{
  3:q('Point to the gray Moon beside the bright Sun.',['Moon','Sun'],0,'That gray round shape is our Moon model.',['moon','sun']),
  5:q('Follow the arrow. Where does the Moon’s light come from?',['A streetlamp','The Sun','A battery'],1,'Sunlight reaches the Moon and some of that light is reflected toward us.'),
  7:q('Our Moon model is bright, but the Moon is not a lamp. Why can we see it?',['It reflects sunlight','It switches on at bedtime','Earth’s shadow makes light'],0,'The Moon reflects some sunlight. It does not produce its own light like the Sun.'),
});
station('museum-inventions','museum','Build a better helper','Compare a box with a little wheeled cart.','inventions','Inventors can start by noticing a problem, trying possible solutions, testing them, and making improvements. For our cart comparison, use the same load and route so only the cart changes.',['inventions'],{
  3:q('Which helper has wheels for rolling?',['A plain box','A little cart'],1,'The round wheels help the cart roll.',['box','wheel']),
  5:q('You want to move three boxes across the room. Which idea helps them roll?',['A paper hat','A flat book','A cart with wheels'],2,'The cart supports the boxes and its wheels can roll.'),
  7:q('How could we fairly compare two toy carts?',['Use the same load and route for both','Give only one cart a heavy load','Choose the brightest color without testing'],0,'Keeping the load and route the same makes the test more useful. Then we can notice which design works better.'),
});
station('museum-art','museum','Shapes tell a story','Study the triangle-and-circle pattern.','art','Artists can arrange shapes, lines, and colors to make a picture. A repeating pattern uses a unit more than once.',['art'],{
  3:q('Find the shape with three corners.',['Triangle','Circle'],0,'A triangle has three corners.',['triangle','circle']),
  5:q('Count the triangles in the picture. How many are there?',['Two','Three','Four'],1,'There are three triangles, each followed by a circle.'),
  7:q('The pattern is triangle, circle, triangle, circle. Which shape comes after the last circle?',['Square','Circle','Triangle'],2,'The repeating unit is triangle then circle. Another unit begins with a triangle.'),
});
station('museum-earth','museum','A rock’s tiny pieces','Look closely at the speckles in the rock model.','earth','Many rocks contain several minerals. Quartz and feldspar are minerals named in our simplified model. Looking at grain colors, sizes, and other properties helps us compare rock samples.',['earth','minerals'],{
  3:q('Find the speckled rock.',['A ball','A rock'],1,'You found the rock with little speckles.',['ball','rock']),
  5:q('Our rock label names quartz and feldspar. What are they?',['Minerals','Clouds','Pieces of cloth'],0,'Quartz and feldspar are minerals that can be found together in a rock.'),
  7:q('Which notes would help compare two rock samples?',['Which one I wish were treasure','The colors and sizes of the grains I can see','An animal name I guessed'],1,'Record what you can observe. Grain size and color are useful clues; a wish or guess is not an observation.'),
});
station('museum-history','museum','A pot from the past','Compare a whole pottery vessel with a broken piece.','history','An old object made or changed by people, such as this pot, is called an artifact. Archaeologists study artifacts and places to investigate earlier lives. An object’s location and surrounding evidence matter.',['history','context','artifacts'],{
  3:q('Which picture shows a pot?',['Pot','Ball'],0,'A pot is a container people can make and use.',['pot','ball']),
  5:q('This old pot was made by people. What do we call a human-made object studied from the past?',['A cloud','A fossil footprint','An artifact'],2,'The pot is an artifact. Archaeologists study artifacts and their surroundings.'),
  7:q('We have one broken piece of a pot. Can that piece alone tell us its owner’s name?',['Yes, every pot has the same owner','No; we need more evidence','Yes, its color gives a name'],1,'A fragment can provide clues, but we should not invent details that the evidence does not show.'),
});
station('cityhall-vote','cityhall','Count every voice','Try a pretend vote for the town square.','vote','This fictional Wonder City vote gives each of five participants one token. Three chose a tree and two chose a bench. Real civic rules vary by place.',['meetings'],{
  3:q('Find the tree picture on our voting board.',['Tree','Bench'],0,'That is the tree choice. Each token shows one pretend vote.',['tree','bench']),
  5:q('There are three tree votes and two bench votes. Which has more?',['The bench','The tree','They are equal'],1,'Three is one more than two. The tree has more tokens.'),
  7:q('How should we count this pretend vote fairly?',['Count only our friends’ tokens','Let one person add lots of tokens','Count each person’s token once'],2,'This game’s rule gives every participant one token. We count every token once and explain the result.'),
},true);
station('cityhall-services','cityhall','Places we share','Find a community service on the city plan.','services','Local governments often organize shared services and public places. Their responsibilities differ between places; Wonder City’s council is fictional.',['council'],{
  3:q('Where can we share and borrow books?',['The library','A tree'],0,'The library is our city’s shared place for books.',['book','tree']),
  5:q('Which place helps many neighbors borrow books?',['A private sock drawer','A volcano','The public library'],2,'The public library is a shared community resource.'),
  7:q('Neighbors need a quiet place to read together. Which proposal fits that need?',['Remove all the books','Improve the community library','Paint a racing stripe on a bin'],1,'A library proposal responds to the neighbors’ need. Good plans connect a problem with a useful response.'),
},true);
station('cityhall-listening','cityhall','Listen, then decide','Help the pretend council hear each idea.','listening','In this fictional meeting, neighbors take turns, explain their needs, and listen before comparing ideas.',['meetings'],{
  3:q('A friend is telling an idea. What helps you hear it?',['Shout over the friend','Listen'],1,'Listening lets the friend finish an idea. Your turn comes too.',['speaker','ear']),
  5:q('How can every neighbor share an idea?',['Take turns speaking and listening','All shout at once','Hide everyone’s notes'],0,'Taking turns gives each person a chance to explain.'),
  7:q('One neighbor wants shade and another wants room to play. What should the council do first?',['Ignore one neighbor','Choose before hearing the reasons','Ask about both needs and compare possible plans'],2,'Understanding the reasons can help people find a plan that serves more than one need.'),
},true);
station('cafe-study','cafe','A table for thinking','Count six apples and imagine sharing them.','study','Wonder City’s cafe has a fictional study table where friends can count, read, and work together.',[],{
  3:q('Find an apple for our counting game.',['Book','Apple'],1,'You found the apple. We can point to one apple at a time.',['book','apple']),
  5:q('There are three apples in each of two rows. How many apples altogether?',['Five','Three','Six'],2,'Count each apple once: one, two, three, four, five, six.'),
  7:q('Share these six apples equally among three friends. How many does each friend receive?',['Two','Three','Six'],0,'Give one to each friend, then one more to each. Each friend receives two apples.'),
},true);
station('cafe-music','cafe','Keep the little beat','Listen, tap, and notice a repeating rhythm.','music','The cafe’s original music game uses a repeating drum-and-clap pattern. You can change the pace while keeping the pattern.',[],{
  3:q('Find the drum.',['Drum','Book'],0,'You found the drum. Try one gentle tap.',['drum','book']),
  5:q('Drum, clap, drum, clap. What comes next?',['Another clap','A drum tap','A book'],1,'The pattern repeats drum then clap, so the next sound is a drum tap.'),
  7:q('We keep the drum-clap pattern but play it more slowly. What changes?',['The order of the two sounds','The number of drum shapes','The time between the beats'],2,'A slower pace leaves more time between beats while the repeating order can stay the same.'),
},true);
station('clinic-heart','clinic','A body’s moving pump','Follow arrows around a simple heart model.','heart','The heart moves blood through the body. Blood carries oxygen and nutrients to body tissues. This pretend clinic explains anatomy; it does not check anyone’s health.',['heart'],{
  3:q('Find the heart picture.',['Heart','Foot'],0,'This picture stands for a heart. A real heart helps move blood.',['heart','foot']),
  5:q('What does the heart help do?',['Grow shoes','Pump blood','Hold a sandwich'],1,'The heart pumps blood around the body.'),
  7:q('Follow the loop of arrows. Why does blood need to keep moving beyond the heart?',['Only the heart needs oxygen','Blood only needs to move once','It carries oxygen and nutrients to tissues'],2,'Body tissues need supplies. Circulating blood carries oxygen and nutrients to them.'),
});
station('clinic-lungs','clinic','Follow a breath','Look at the two lungs in our simple model.','lungs','Air enters the lungs when we breathe in. Oxygen passes into blood and carbon dioxide passes from blood into the lungs to be breathed out.',['lungs'],{
  3:q('Find the pair of lungs.',['Lungs','Book'],0,'You found the two lungs in our picture.',['lungs','book']),
  5:q('When we breathe in, air enters which organs?',['Our knees','Our lungs','Our hair'],1,'Air enters the lungs through the airways.'),
  7:q('Oxygen enters the lungs, but your toes need oxygen too. What happens next?',['All the oxygen stays inside the lungs','Air travels through food in the stomach','It moves into the blood'],2,'Oxygen moves from air in the lungs into blood. Blood carries it onward through the body.'),
});
station('clinic-bones','clinic','The body’s framework','Look at the ribs around our heart model.','bones','Bones support the body and work with muscles for movement. Some bones protect organs; ribs help shield the heart and lungs. Bones are living tissue.',['bones'],{
  3:q('Find the bone picture.',['A bone','An apple'],0,'Bones are part of the framework inside our bodies.',['bone','apple']),
  5:q('What do the ribs help protect?',['Shoes and socks','The heart and lungs','A lunchbox'],1,'The ribs surround and help protect the heart and lungs.'),
  7:q('A child grows taller. Why can the bones grow too, unlike the museum’s stone model?',['Bones keep exactly the same size','Anything hard must be nonliving','Bones are living tissue that grows and changes'],2,'Living bone tissue changes as the body grows. It is not a collection of dead stone sticks.'),
});
station('police-crossing','police','A careful crossing','Look at the grown-up, child, crossing, and car.','crossing','Young children should cross streets with a responsible older helper, follow signals, and wait for traffic to stop. Keep watching for traffic while crossing.',['crossing'],{
  3:q('Who helps a little child cross the road?',['The child alone','Their grown-up'],1,'Stay with your grown-up at a crossing.',['person','together']),
  5:q('What should you do at the crossing with your grown-up?',['Run straight out','Chase a ball','Stop, look, and wait until it is safe'],2,'Stay with your grown-up. Check traffic and signals before crossing.'),
  7:q('The walk signal is on, but a car is still moving across the crossing. What should you do?',['Wait with your grown-up for a safe stop','Assume every driver has seen you','Close your eyes and hurry'],0,'A signal is not enough if a vehicle is still moving across your path. Wait and keep checking.'),
});
station('police-help','police','Describe what you noticed','Practice telling a trusted grown-up about a problem.','help','When something worries a child, telling a trusted adult can help. This game uses a pretend broken playground gate, not a real emergency.',['help'],{
  3:q('Who can you ask when you need help?',['A trusted grown-up','A toy bird'],0,'Tell a grown-up you trust that you need help.',['together','bird']),
  5:q('You notice a broken playground gate. What is a helpful first step?',['Climb on it','Tell your trusted grown-up','Keep it secret'],1,'Tell your grown-up and stay away from the broken part.'),
  7:q('What information helps a grown-up understand the broken-gate problem?',['A made-up story','Only your favorite color','What you saw and where you saw it'],2,'Clear observations help: say what happened and where. You do not need to guess details.'),
});
station('fire-equipment','fire','Tools for trained helpers','Match protective equipment to its job.','equipment','Firefighters use specialized protective equipment. A helmet helps protect the head; other equipment protects other parts of the body. Gear does not make someone invincible.',['equipment'],{
  3:q('Find the firefighter’s helmet.',['Helmet','Boot'],0,'The helmet is worn on the head.',['helmet','foot']),
  5:q('Which body part does the helmet help protect?',['Toes','The head','The lunchbox'],1,'A firefighter’s helmet helps protect the head.'),
  7:q('Why does a firefighter use several kinds of protective equipment?',['A helmet makes all danger disappear','The colors are the only important part','Different equipment helps protect different body parts'],2,'Helmets, clothing, gloves, and other equipment have different jobs. Using them requires training.'),
});
station('fire-exit','fire','Practice getting outside','Follow the pretend family to its meeting place.','exit','Families can practice two ways out and choose an outside meeting place. Once outside during a fire, stay outside and never return for belongings. Young children need an adult’s escape plan and help.',['fire'],{
  3:q('In our family practice, where do we go with our grown-up?',['Outside together','Hide inside'],0,'Practice going outside with your grown-up to your meeting place.',['outside','home']),
  5:q('You reached the outside meeting place. What should you do?',['Go back for a toy','Stay outside with your family','Hide under a bed'],1,'Stay outside. Do not go back inside for a toy or anything else.'),
  7:q('What should a family decide before practicing an escape?',['Where to hide the alarm','How to block the doors','Two possible ways out and an outside meeting place'],2,'Plan more than one way out with your grown-up, and agree where to meet outside.'),
});
station('zoo-elephant','zoo','An elephant’s useful trunk','Watch the long trunk in the picture.','elephant','An elephant’s trunk combines its nose and upper lip. It helps with smelling, breathing, and handling things. To drink, an elephant can take water into its trunk and pour it into its mouth.',['elephant'],{
  3:q('Which picture has a long trunk?',['Elephant','Bird'],0,'The elephant has a long trunk.',['elephant','bird']),
  5:q('Which part helps the elephant pick up a branch?',['A wing','Its trunk','A shell'],1,'An elephant can use its trunk to grasp and lift things.'),
  7:q('Watch an elephant drink. Where does water from its trunk go next?',['Straight through the trunk into its stomach','It stays in the trunk for digestion','Into its mouth'],2,'The elephant takes water partway into its trunk, then pours it into its mouth.'),
});
station('zoo-giraffe','zoo','Reach the leafy branches','Compare the giraffe’s height with the tree.','giraffe','Giraffes have long necks and legs. They eat plant material, including leaves, and can use their tongues to grasp food.',['giraffe'],{
  3:q('Which animal can reach the high leaves in our picture?',['A penguin','A giraffe'],1,'The tall giraffe reaches toward the leaves.',['penguin','giraffe']),
  5:q('What helps a giraffe reach leaves high in a tree?',['Its long neck and tall legs','A pair of wings','A tiny shell'],0,'Its height brings the giraffe’s head close to high leaves.'),
  7:q('A giraffe and a much shorter animal stand beside a tall tree. What can the giraffe reach more easily?',['Roots below the ground','Leaves high above the ground','Grass at ground level'],1,'A tall neck and legs give the giraffe access to leaves beyond a shorter animal’s reach.'),
});
station('zoo-penguin','zoo','A bird beside the sea','Meet an African penguin on a rocky coast.','penguin','Penguins are birds with feathers. Their wings help them move through water. African penguins live along southern African coasts, so a penguin habitat does not always mean snow and ice.',['penguin','swimming'],{
  3:q('Find the black-and-white penguin.',['Penguin','Giraffe'],0,'That is our penguin. It can move on land and swim.',['penguin','giraffe']),
  5:q('What covers a penguin’s body?',['Fur like a cat','Feathers','Leaves'],1,'A penguin is a bird and has feathers.'),
  7:q('A penguin has wings but does not fly through the air. What do its stiff wings help it do?',['Fly above the coast','Walk without using its feet','Move through water'],2,'Penguins use their wings in swimming. The shape works differently from the wings of an airborne bird.'),
});
station('zoo-tiger','zoo','Stripes among the shadows','Notice how the tiger’s pattern meets the grasses.','tiger','A tiger’s stripes can make its outline harder to notice among long grass or wooded surroundings. This is camouflage.',['tiger'],{
  3:q('Find the striped tiger.',['Tiger','Tortoise'],0,'The tiger’s coat has dark stripes.',['tiger','tortoise']),
  5:q('What pattern can you see on the tiger?',['Big blue circles','Dark stripes','A plain green square'],1,'The dark stripes repeat across the tiger’s coat.'),
  7:q('Why might stripes help a tiger among grasses and shadows?',['They hide it equally well against every background','They make its shape easier to see in the grass','They break up the outline of its body'],2,'The striped pattern can make the body’s outline less obvious in those surroundings. It is not magic invisibility.'),
});
station('zoo-tortoise','zoo','A shell that belongs to you','Look at the tortoise’s shell and sturdy legs.','tortoise','A tortoise’s shell is part of its body and is connected to its backbone and ribs. It cannot take the shell off like a backpack.',['tortoise'],{
  3:q('Find the animal with a shell.',['Elephant','Tortoise'],1,'The tortoise has a shell over its body.',['elephant','tortoise']),
  5:q('Is a tortoise’s shell a backpack it can take off?',['No, it is part of its body','Yes, it leaves the shell at night','Yes, it swaps with a friend'],0,'The shell is attached to the tortoise’s body.'),
  7:q('Why can a tortoise not crawl out of its shell?',['It only needs to become older first','It is connected to the backbone and ribs','The shell is a loose cover it keeps choosing to wear'],1,'The shell is part of the animal’s skeleton, not a separate house.'),
});
station('zoo-habitats','zoo','Make a suitable home','Find food, water, shelter, and room in the picture.','habitat','An animal’s habitat must provide suitable resources such as food, water, shelter, and space. Different animals need different arrangements of these resources.',['habitat'],{
  3:q('Which picture shows water?',['Water','A dry rock'],0,'Animals need suitable water in their habitat.',['water','rock']),
  5:q('Which set belongs in a suitable animal habitat?',['Only balloons','Food, water, shelter, and room','Only a bright sign'],1,'An animal needs resources and space that suit the way it lives.'),
  7:q('A new animal area looks pretty but has no suitable shelter. Is the design finished?',['Yes, pretty colors are enough','Yes, animals never need shelter','No, the animal’s needs must guide the design'],2,'A good-looking space is not enough. The habitat must meet the animal’s needs.'),
});
station('monument','city','Remember the helpers','Read a plaque on an imaginary town monument.','monument','The Helpers Monument belongs to the fictional world of Wonder City. It is an invented tribute to people who share knowledge and care for their neighbors.',[],{
  3:q('What is the helper holding?',['A book','A ball'],0,'The helper in our pretend monument holds a book.',['book','ball']),
  5:q('Which plaque explains this pretend monument?',['Apples cost two coins','Thank you, city helpers','Keep all books closed'],1,'The plaque says who this imaginary monument thanks.'),
  7:q('The label says this monument and its story are fictional. Can it prove a real historical event happened?',['Yes, every statue proves its story','Yes, because it is tall','No; real history needs evidence from real sources'],2,'An invented monument can tell a story, but it is not evidence that a real event happened.'),
},true);
station('park-birds','park','Quiet bird watchers','Notice three birds without disturbing them.','birds','Watch wild birds from a safe distance. Do not chase, touch, or feed them. Give them more space if they react to your presence.',['birds','birdWatching'],{
  3:q('Find the little bird.',['Bird','Ball'],0,'We can watch the bird quietly with our grown-up.',['bird','ball']),
  5:q('How can we enjoy watching these birds?',['Chase them','Watch quietly and give them space','Offer our snacks'],1,'Quiet watching from a distance lets birds carry on with their own activities.'),
  7:q('A bird stops what it was doing and moves away as you approach. What should you do?',['Follow it more closely','Make a loud call','Step back and give it more room'],2,'Its reaction is a reason to increase your distance. Watching should not disturb the bird.'),
});

export const DISCOVERIES = catalog;
export const VALID_DISCOVERY_IDS = Object.freeze([...catalog.map(item=>item.id),'basketball','music','homework','story','school-day','transport']);
export function getDiscovery(id,age=5) {
  const source=catalog.find(item=>item.id===id); if(!source)return null;
  const ageBand=normalizeAge(age), variant=source.variants[ageBand];
  return {id:source.id,venue:source.venue,title:source.title,description:source.description,icon:source.icon,visual:source.visual,fact:source.fact,sourceUrls:source.sourceUrls.slice(),fiction:source.fiction,ageBand,...variant,choices:variant.choices.slice(),choiceIcons:variant.choiceIcons.slice()};
}
export function discoveriesForVenue(venue,age=5) { return catalog.filter(item=>item.venue===venue).map(item=>getDiscovery(item.id,age)); }

export const STORIES = [
  {id:'lost-duck',title:'The Duck Beside the Bridge',fiction:true,variants:{
    3:['A little duck waited beside a bridge. Axel stayed close to his grown-up.','They watched quietly. Soon, the duck’s family paddled around the bend.','The duck joined its family. Axel waved softly and went home for a story.'],
    5:['Axel and his friends walked beside the pond with their grown-up. A little duck waited near the bridge.','“Shall we chase it toward the others?” one friend asked. Axel shook his head. “Let’s watch from here.”','They stood quietly on the path. Ripples spread across the water, and a family of ducks came around the bend.','The little duck paddled over to join them. The friends had helped by leaving it room.','At home, Axel drew the bridge and the ripples. “Sometimes careful watching is the best thing to do,” he said.'],
    7:['One afternoon, Axel and his friends stopped at Wonder City’s pond with their grown-up. A duck stood beside the bridge, apart from the others.','“It must be lost,” someone said. Axel looked again. They did not actually know why it was waiting there.','Their grown-up suggested staying on the path and watching quietly. They gave the duck plenty of space.','For a moment, nothing happened. The friends noticed small rings on the water and the shadow of a branch.','Then more ducks paddled around the bend. The waiting duck stepped into the pond and joined them.','“Our first guess was not the whole story,” Axel said. The friends were glad they had watched instead of rushing toward the bird.','That evening, they drew two pictures: what they had first guessed, and what they had really seen. Both pictures reminded them to be patient observers.'],
  }},
  {id:'building-bridge',title:'The Bridge for Everyone',fiction:true,variants:{
    3:['Three friends built a pretend bridge with blocks. Their toy cart needed to cross.','The first bridge tipped. They tried wider feet and tested again.','The cart rolled across. Each friend added a block, and all three cheered.'],
    5:['In the classroom, three friends wanted a toy cart to cross a pretend river. They had blocks, cardboard, and a little patience.','The first bridge was tall and narrow. When the cart reached the middle, the bridge tipped over.','They looked at the pieces. “Let’s give it a wider base,” one friend suggested. Another held the cardboard while they rebuilt.','This time, they tested with the same cart and the same little load. The bridge stayed up.','Nobody had built it alone. At story time, each friend described the idea another person had contributed.'],
    7:['A pretend river crossed the classroom floor, drawn on a long sheet of blue paper. Three friends decided their toy cart needed a bridge.','One friend wanted a high arch. Another wanted a straight path. The third worried that the cart would slip from a narrow edge.','They listened to each concern and built a first version. It looked impressive, but the cart made it wobble.','Instead of calling the attempt a failure, they used it as information. The base needed to be wider, and the path needed to be steadier.','They changed one part at a time, testing the same cart and load after each change. This helped them notice which ideas worked.','At last, the cart crossed. Their bridge had a broad base, a steady path, and room for each friend’s idea.','Before going home, they left a little sign: “Built by people who listened, tried, and tried again.” The sign was as important to them as the bridge.'],
  }},
  {id:'sharing-music',title:'A Song with Room for Everyone',fiction:true,variants:{
    3:['Axel tapped a small drum. A friend clapped along.','Another friend wanted a quieter beat. They slowed down and listened.','Tap, clap, tap, clap. Everyone had a turn, and the little song felt complete.'],
    5:['The cafe had a little music corner. Axel chose a drum, and his friend chose to clap.','They began with a pattern: tap, clap, tap, clap. A third friend watched from the study table.','“May I join with a softer sound?” the friend asked. They made room for a gentle knee tap.','They took turns leading. When someone needed a pause, they all stopped together and smiled.','Their song was simple, but everyone had helped make it. They carried the quiet rhythm home in their memories.'],
    7:['At the cafe’s music corner, three friends wanted to make one piece of music. They had a small drum, their hands, and a table for writing patterns.','Axel suggested a steady drum-clap pattern. One friend liked a quicker pace, while another preferred a quieter sound.','They first played all their ideas at once. It was difficult to hear what anyone was doing.','Then they agreed on a plan: a shared pattern, a comfortable volume, and a turn for each person to lead.','The music became easier to follow. During one section, they left a beat silent and listened to the space it made.','A friend at the study table asked for a quieter ending. The musicians listened and finished with soft taps.','At home, Axel remembered the song’s best part: everyone had been heard. The music belonged to the whole little group.'],
  }},
];
export function getStory(id,age=5) { const story=STORIES.find(item=>item.id===id);return story?{id:story.id,title:story.title,fiction:true,ageBand:normalizeAge(age),paragraphs:story.variants[normalizeAge(age)].slice()}:null; }
