// Small, self-contained teaching diagrams. They load with the game and remain
// readable without an image service, an account, or an internet media request.
const ink = '#234c45', green = '#4b8a68', gold = '#e5ae43', blue = '#76b5cc', coral = '#d77d67';
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text = (x,y,value,size=21,fill=ink) => `<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-size="${size}" font-weight="650" font-family="system-ui,sans-serif">${esc(value)}</text>`;
const circle = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect = (x,y,w,h,fill,rx=8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const line = (x,y,x2,y2,color=ink,width=3) => `<path d="M${x} ${y}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const arrow = (x,y,x2,y2,color=green) => {
  const length = Math.hypot(x2-x,y2-y)||1,dx=(x2-x)/length,dy=(y2-y)/length;
  return line(x,y,x2,y2,color)+`<path d="M${x2-dx*7-dy*7} ${y2-dy*7+dx*7}L${x2} ${y2}L${x2-dx*7+dy*7} ${y2-dy*7-dx*7}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`;
};
const group = (x,y,markup,scale=1) => `<g transform="translate(${x} ${y}) scale(${scale})">${markup}</g>`;
const dots = (count,x,y,columns=4,fill=gold,spacing=22,r=7) => Array.from({length:count},(_,i)=>circle(x+(i%columns)*spacing,y+Math.floor(i/columns)*spacing,r,fill)).join('');
const apple = (x,y) => group(x,y,`<path d="M0-12C-25-26-28 15-8 22Q0 18 8 22C28 15 25-26 0-12" fill="${coral}"/>${line(0,-10,3,-22,green)}<ellipse cx="10" cy="-20" rx="10" ry="5" fill="${green}"/>`);
const flower = (x,y,color=gold) => group(x,y,`${line(0,5,0,45,green,5)}<ellipse cx="-9" cy="26" rx="12" ry="6" fill="${green}"/>${[-1,0,1].map(i=>circle(i*10,-3,11,color)).join('')}${circle(0,-12,11,color)}${circle(0,8,11,color)}${circle(0,-2,7,'#ffe8a9')}`);
const plant = (x,y) => group(x,y,`${rect(-26,39,52,35,'#c99573',4)}${line(0,39,0,-15,green,6)}<ellipse cx="-13" cy="12" rx="19" ry="9" fill="${green}" transform="rotate(25 -13 12)"/><ellipse cx="14" cy="-4" rx="19" ry="9" fill="${green}" transform="rotate(-25 14 -4)"/>`);
const sun = (x,y,r=21) => circle(x,y,r,gold)+Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return line(x+Math.cos(a)*(r+6),y+Math.sin(a)*(r+6),x+Math.cos(a)*(r+14),y+Math.sin(a)*(r+14),gold,4);}).join('');
const drop = (x,y,scale=1) => group(x,y,`<path d="M0-14C-7-3-13 2-13 10a13 13 0 0026 0C13 2 7-3 0-14" fill="${blue}"/>`,scale);
const child = (x,y,shirt=blue) => group(x,y,`${circle(0,-20,14,'#bd855f')}${rect(-14,-4,28,32,shirt)}${line(-8,28,-10,45,ink,7)}${line(8,28,10,45,ink,7)}${line(-14,4,-23,20,'#bd855f',6)}${line(14,4,23,20,'#bd855f',6)}`);
const book = (x,y) => group(x,y,`<path d="M0-28Q-30-42-60-29V34Q-25 23 0 36Q25 23 60 34V-29Q30-42 0-28" fill="#fff9e5" stroke="${green}" stroke-width="5"/>${line(0,-27,0,35,green)}${[-15,0,15].map(a=>line(-48,a,-14,a,blue)+line(14,a,48,a,blue)).join('')}`);
const compass = () => `${circle(240,76,43,'#e1ead8')}${line(240,37,240,114)}${line(201,76,279,76)}${text(240,25,'NORTH',17)}${text(240,143,'SOUTH',17)}${text(157,82,'WEST',17)}${text(323,82,'EAST',17)}<path d="M240 40l-10 24 10-6 10 6z" fill="${coral}"/>`;
const river = () => `<path d="M216-5C115 38 335 75 210 155" fill="none" stroke="${blue}" stroke-width="55"/>${rect(112,62,252,30,'#d9b67d',3)}${[120,150,180,210,240,270,300,330,360].map(x=>line(x,60,x,94,'#b88d58',2)).join('')}`;
const city = () => `${rect(15,113,450,13,'#d9c8a5',0)}${[55,125,210,295,375].map((x,i)=>`${rect(x,52-i%2*26,49,61+i%2*26,['#88b7b0','#d4b87e','#9dadd0'][i%3],4)}${[0,1].map(c=>[0,1].map(r=>rect(x+9+c*20,64-i%2*26+r*19,11,12,'#fff6d9',1)).join('')).join('')}`).join('')}`;
const island = () => `${rect(0,0,480,156,'#c6e2e8',16)}<ellipse cx="240" cy="85" rx="112" ry="51" fill="#e2cda1"/><ellipse cx="240" cy="76" rx="94" ry="37" fill="#8eb780"/>${group(240,51,plant(0,0),.65)}${[110,370].map(x=>`<path d="M${x-23} 47q12-9 24 0t24 0M${x-23} 117q12-9 24 0t24 0" stroke="#7cb3c9" stroke-width="4" fill="none"/>`).join('')}`;
const map = () => `${rect(87,12,306,133,'#dce8cc',12)}${rect(215,12,22,133,'#e9cd99',0)}${rect(87,72,306,20,'#e9cd99',0)}${rect(275,27,54,34,coral,3)}${circle(151,45,17,green)}${circle(295,118,12,blue)}${text(304,52,'S',21,'white')}${text(149,126,'PARK',17)}${text(355,124,'N ↑',18)}`;
const scene = (drawing,caption) => ({drawing,caption});

const pictures = {
  'math-starter-01': scene(apple(100,69)+apple(150,69)+apple(200,69)+text(250,82,'+',34)+apple(305,69)+apple(355,69),'Count the apples in both groups.'),
  'math-starter-02': scene(Array.from({length:8},(_,i)=>rect(44+i*49,48,34,44,i<5?blue:'#d8ddd4',5)+(i>=5?line(43+i*49,95,78+i*49,40,coral,4):'')).join(''),'The crossed blocks have been put away. Count what remains.'),
  'math-starter-03': scene(line(65,92,420,92,blue,5)+[8,9,'?',11].map((n,i)=>circle(90+i*100,92,7,green)+text(90+i*100,65,n,32)).join(''),'Follow the numbers from left to right.'),
  'math-starter-04': scene(dots(4,118,57,2,gold,30,11)+text(240,87,'+',36)+dots(4,310,57,2,blue,30,11),'Two equal groups. Count all the dots.'),
  'math-starter-05': scene(`<path d="M86 112l44-78 44 78z" fill="${gold}"/>${rect(217,39,75,75,blue,1)}${circle(379,76,40,coral)}`,'Trace around each shape and count its straight sides.'),
  'math-starter-06': scene([2,4,7].map((n,i)=>rect(103+i*120,115-n*12,42,n*12,[blue,gold,green][i],4)+text(124+i*120,143,n)).join(''),'Compare the three towers.'),
  'math-explorer-01': scene(Array.from({length:6},(_,i)=>rect(48+i*66,38,56,72,'#e6ead8')+dots(4,65+i*66,58,2,green,20,6)).join(''),'Six groups, with four counters in each group.'),
  'math-explorer-02': scene(Array.from({length:6},(_,i)=>rect(43+i*67,25,61,101,'#e4ecdf')+dots(6,59+i*67,46,2,blue,21,6)).join(''),'Thirty-six counters shared equally into six groups.'),
  'math-explorer-03': scene(Array.from({length:4},(_,i)=>rect(57+i*94,32,83,90,i===0?'#f2daa3':'#e6ecdf')+dots(3,79+i*94,72,3,green,20,7)).join(''),'A quarter is one of four equal groups.'),
  'math-explorer-04': scene(rect(63,35,114,77,'#deead9')+text(120,65,'20 + 3',25)+text(120,98,'23',27)+text(240,87,'+',36)+rect(303,35,114,77,'#f2dfb7')+text(360,65,'10 + 9',25)+text(360,98,'19',27),'Add the tens. Then add the ones.'),
  'math-explorer-05': scene([3,6,9,12,'?'].map((n,i)=>text(62+i*89,100,n,31)+(i<4?arrow(80+i*89,57,123+i*89,57)+text(102+i*89,36,'+3',16):'')).join(''),'Look for the same change between each pair of numbers.'),
  'math-explorer-06': scene(circle(240,78,61,'#edf0df')+Array.from({length:12},(_,i)=>{const a=i*Math.PI/6-Math.PI/2;return circle(240+Math.cos(a)*49,78+Math.sin(a)*49,3,green);}).join('')+line(240,78,240,38,ink,5)+line(240,78,269,92,ink,4)+text(112,85,'5 minutes',18)+arrow(166,81,181,81)+text(359,85,'one full turn',18),'Each space between number marks is five minutes.'),
  'reading-starter-01': scene(text(115,105,'B b',64)+circle(315,76,42,gold)+`<path d="M278 56q38 20 74 40M312 35q-17 44 12 82" stroke="#fff8e5" stroke-width="7" fill="none"/>`,'Listen for the first sound in each word.'),
  'reading-starter-02': scene(text(125,89,'c',44)+text(163,89,'at',44,green)+text(284,89,'h',44)+text(323,89,'at',44,green)+line(141,102,184,102,gold,6)+line(301,102,344,102,gold,6),'Say the words aloud. Listen to their endings.'),
  'reading-starter-03': scene(book(240,78),'Pictures and words can tell a story.'),
  'reading-starter-04': scene(circle(123,77,42,gold)+circle(144,61,37,'#f4f3e5')+text(298,92,'moon',47),'Say moon slowly. Listen to its beginning.'),
  'reading-starter-05': scene(circle(165,77,47,blue)+circle(322,100,23,blue)+line(91,126,379,126,'#d4d9c5',3),'These objects have the same shape but different sizes.'),
  'reading-starter-06': scene(text(240,78,'We play at school.',33)+line(102,94,136,94,gold,6)+text(240,127,'Look at the first letter.',18),'Every sentence begins with a capital letter.'),
  'reading-explorer-01': scene(child(120,81)+arrow(193,73,239,73)+child(302,81,gold)+child(358,81,green)+text(120,148,'one',18)+text(332,148,'more than one',18),'The word changes when there is more than one child.'),
  'reading-explorer-02': scene(group(128,85,`${circle(0,0,28,'#e7cbb0')}<ellipse cx="-9" cy="-38" rx="9" ry="28" fill="#e7cbb0"/><ellipse cx="13" cy="-40" rx="9" ry="28" fill="#e7cbb0"/>${circle(-9,-6,3,ink)}${circle(10,-6,3,ink)}${circle(0,6,4,coral)}`)+text(307,79,'The rabbit hops.',25)+text(307,114,'Who?    Does what?',18),'Find the word that names who is doing the action.'),
  'reading-explorer-03': scene(arrow(55,84,428,84)+['BEFORE','NOW','LATER'].map((n,i)=>text(110+i*130,56,n,20)+circle(110+i*130,84,8,i===0?gold:green)).join(''),'Look for the word that tells about an action in the past.'),
  'reading-explorer-04': scene(rect(75,24,330,70,'#e2ebdc',22)+text(240,68,'Where is Axel ___',29)+text(174,137,'?',34)+text(240,137,'.',34)+text(306,137,',',34),'Listen to the sentence. Is someone asking something?'),
  'reading-explorer-05': scene(plant(130,59)+drop(338,38,.8)+plant(335,59)+arrow(202,75,267,75)+text(130,146,'FIRST',18)+text(335,146,'THEN',18),'Follow the events in order: planting, then watering.'),
  'reading-explorer-06': scene(circle(165,81,38,'#b5c6c1')+circle(322,111,10,'#b5c6c1')+text(240,149,'Compare the size.',19),'Choose the word with a similar meaning.'),
  'science-starter-01': scene(sun(106,42)+plant(241,60)+drop(371,46)+arrow(145,59,197,76)+arrow(331,61,287,76),'Look at what reaches the growing plant.'),
  'science-starter-02': scene(rect(42,25,396,105,'#d0e8ed',18)+group(240,78,`${[-1,1].map(side=>`<path d="M${side*32} -8l${side*28}-21M${side*32} 0l${side*34} 0M${side*32} 8l${side*28} 21" stroke="#d58da8" stroke-width="7" stroke-linecap="round"/>`).join('')}<ellipse rx="40" ry="30" fill="#eab5c9"/>${circle(-14,-4,5,ink)}${circle(14,-4,5,ink)}<path d="M-8 10q8 8 16 0" fill="none" stroke="${ink}" stroke-width="3"/>`),'Real axolotls live in water and usually keep their feathery gills.'),
  'science-starter-03': scene(`<path d="M264 35c-62-18-78 51-43 65 13 6 10 34 29 24 18-9 8-20 25-33 27-21 15-49-11-56" fill="#e0b092" stroke="#996c53" stroke-width="4"/><path d="M258 58c-32-17-45 25-24 27l12 10" fill="none" stroke="#996c53" stroke-width="5"/>${[0,1,2].map(i=>`<path d="M${132+i*25} ${52-i*10}q22 ${23+i*10} 0 ${46+i*20}" stroke="${blue}" stroke-width="4" fill="none"/>`).join('')}`,'Sound travels to a part of your body that helps you hear.'),
  'science-starter-04': scene(rect(103,74,15,47,'#b58b62',3)+circle(110,53,34,green)+circle(240,104,25,'#afbab0')+rect(344,77,56,11,gold,2)+line(351,88,351,120,ink,5)+line(392,88,392,120,ink,5)+rect(344,39,56,33,gold,3),'Which one grows and needs water?'),
  'science-starter-05': scene(rect(100,46,66,65,'#b0d8e4',7)+line(110,56,145,56,'#f8fdff',5)+arrow(207,79,274,79)+drop(352,68,1.8)+sun(240,26,10),'Warming can change frozen water into liquid water.'),
  'science-starter-06': scene(rect(112,85,35,20,coral,2)+arrow(181,89,263,89)+rect(302,40,69,87,green,7)+rect(296,31,81,10,ink,3)+text(337,94,'↻',38,'#fff8df'),'Look for the place where litter belongs.'),
  'science-explorer-01': scene(sun(110,78,28)+arrow(156,78,213,78,gold)+circle(303,78,53,blue)+`<path d="M303 25a53 53 0 010 106z" fill="#385767"/><path d="M275 37l-14 22 19 11 11 27 12-16V25z" fill="${green}"/>`+text(267,146,'DAY',16)+text(338,146,'NIGHT',16),'One side faces the Sun while the other side faces away.'),
  'science-explorer-02': scene(rect(90,35,300,92,'#e4f0ee',12)+[[118,60],[184,99],[244,53],[315,103],[365,62]].map(([x,y])=>circle(x,y,9,blue)+arrow(x+13,y,x+27,y,green)).join(''),'Gas particles spread out and move through the space around them.'),
  'science-explorer-03': scene(flower(104,85)+flower(375,85,coral)+group(240,65,`<ellipse cx="-7" cy="-12" rx="18" ry="12" fill="#c4e1e5"/><ellipse cx="12" cy="-12" rx="18" ry="12" fill="#c4e1e5"/><ellipse rx="24" ry="16" fill="${gold}"/>${line(-8,-14,-8,14,ink,5)}${line(7,-14,7,14,ink,5)}${circle(22,-3,3,ink)}`)+arrow(139,82,195,69)+arrow(282,69,338,82)+dots(3,285,99,3,gold,13,3),'A visiting bee can carry pollen between flowers.'),
  'science-explorer-04': scene(`<path d="M80 42v40a38 38 0 0076 0V42" fill="none" stroke="${coral}" stroke-width="24"/>${rect(68,26,24,22,blue,0)}${rect(144,26,24,22,blue,0)}${rect(245,55,42,43,'#a6b8bd',3)}${rect(320,55,42,43,'#c8a57e',3)}${rect(395,55,42,43,'#c7e6e6',3)}${text(266,130,'IRON',15)}${text(341,130,'WOOD',15)}${text(416,130,'GLASS',15)}`,'A magnet pulls on some materials, including iron.'),
  'science-explorer-05': scene(rect(50,84,380,65,'#dbbf9d',6)+line(240,86,240,32,green,6)+`<path d="M240 85v45m0-28l-34 24m34-13l28 25m-28-10l-18 18" stroke="#9e714d" stroke-width="5" fill="none"/><ellipse cx="226" cy="48" rx="22" ry="10" fill="${green}"/><ellipse cx="255" cy="32" rx="22" ry="10" fill="${green}"/>${drop(158,101,.6)}${drop(322,111,.6)}`,'Look below the soil for the parts that take in water.'),
  'science-explorer-06': scene(plant(126,64)+plant(354,64)+sun(56,30,12)+rect(287,10,132,24,'#9eafb5',4)+drop(177,27,.55)+drop(405,43,.55)+text(126,153,'LIGHT',17)+text(354,153,'SHADE',17),'Use matching seeds, soil, and water. Change only the light.'),
  'geography-starter-01': scene(map(),'Find a place, then follow the streets that connect to it.'),
  'geography-starter-02': scene(compass(),'Look across the center to find an opposite direction.'),
  'geography-starter-03': scene(`<path d="M192-5C65 35 396 88 229 161" fill="none" stroke="${blue}" stroke-width="60"/>${arrow(206,31,232,42,'#f3fcfd')}${arrow(268,93,246,113,'#f3fcfd')}`,'A river flows through a natural channel in the land.'),
  'geography-starter-04': scene(city(),'Look at the buildings, streets, and shared spaces.'),
  'geography-starter-05': scene(river(),'The bridge connects the two river banks.'),
  'geography-starter-06': scene(island(),'The great area of water around the land is salty.'),
  'geography-explorer-01': scene(compass(),'Follow the line through the center to the opposite direction.'),
  'geography-explorer-02': scene(group(-20,0,map(),.83)+circle(358,38,10,green)+text(414,44,'park',17)+rect(348,64,20,20,coral,3)+text(414,80,'school',17)+circle(358,112,10,blue)+text(414,118,'water',17),'The key matches each map symbol with its meaning.'),
  'geography-explorer-03': scene(island(),'Follow the shoreline. Water surrounds the land on every side.'),
  'geography-explorer-04': scene(`<path d="M203 14l58-4 34 22 32 12-8 20-31 3-6 21-17 18-13 31-19 10-11-31-15-29-29-12-16-25 11-25z" fill="${green}"/>${text(240,83,'AFRICA',18,'#fffbe9')}`,'Africa is one of Earth’s large continents.'),
  'geography-explorer-05': scene(circle(210,48,27,'#a8c3ca')+circle(247,37,35,'#a8c3ca')+circle(285,51,26,'#a8c3ca')+rect(192,48,110,24,'#a8c3ca',6)+[212,246,280].map((x,i)=>drop(x,101+i%2*9,.58)).join('')+text(240,151,'HERE, TODAY',17),'Weather tells us what is happening at a place now.'),
  'geography-explorer-06': scene(group(25,-3,map(),.77)+line(326,45,440,45,ink,5)+line(326,36,326,54)+line(383,36,383,54)+line(440,36,440,54)+text(326,80,'0',17)+text(383,80,'1',17)+text(440,80,'2 km',17)+text(381,123,'MAP SCALE',17),'Use the scale to connect map distance with real distance.'),
};

export function getLessonVisual(questionId) {
  const picture = pictures[questionId];
  if (!picture) return '';
  return `<figure class="lesson-visual"><svg viewBox="0 0 480 160" role="img" aria-label="${esc(picture.caption)}"><rect width="480" height="160" rx="16" fill="#f4f3e5"/>${picture.drawing}</svg><figcaption>${esc(picture.caption)}</figcaption></figure>`;
}

export function getLessonHint(questionId) {
  return pictures[questionId]?.caption || 'Look at each choice and take your time.';
}
