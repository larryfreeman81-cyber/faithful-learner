// Short, spoken picture tasks for early learners. No reading or timed answers.
const picture = (body, label) => `<svg viewBox="0 0 280 150" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg"><rect width="280" height="150" rx="22" fill="#f1ecd9"/>${body}</svg>`;
const apples = n => picture(Array.from({length:n},(_,i)=>{const x=140+(i-(n-1)/2)*65;return `<path d="M${x} 52q-5-14 6-21" stroke="#7f5937" stroke-width="5" fill="none"/><ellipse cx="${x+12}" cy="41" rx="12" ry="6" fill="#6e9c58"/><path d="M${x} 58c-35-18-37 48-13 58q13 5 26 0c24-10 22-76-13-58" fill="#e58265"/>`;}).join(''),`${n} apples`);
const emojiPicture = (symbol,label) => picture(`<text x="140" y="104" text-anchor="middle" font-size="80">${symbol}</text>`,label);
const task = (id,prompt,choices,choiceIcons,answer,explanation,visual) => ({id,prompt,choices,choiceIcons,answer,explanation,visual});
export const EARLY_LESSONS = {
  math: [
    task('little-one','Count with me. One apple. Tap one.',['1','2'],['●','● ●'],0,'One apple. We counted one.',apples(1)),
    task('little-two','Touch each apple as we count. One, two. How many?',['1','2'],['●','● ●'],1,'Two apples. One, two.',apples(2)),
    task('little-three','One, two, three apples. Tap three.',['3','2'],['● ● ●','● ●'],0,'Three apples. You counted them.',apples(3)),
    task('little-circle','A circle is round. Touch the circle.',['Circle','Triangle'],['●','▲'],0,'A circle is round, with no corners.',picture('<circle cx="140" cy="75" r="45" fill="#70b6c3"/>','A blue circle')),
  ],
  reading: [
    task('little-apple','Listen: apple. Touch the apple.',['Apple','Dog'],['🍎','🐕'],0,'Apple. You listened and found the picture.',emojiPicture('🍎','An apple')),
    task('little-bus','Listen: bus. Which picture is a bus?',['Book','Bus'],['📕','🚌'],1,'Bus. A bus takes people places.',emojiPicture('🚌','A bus')),
    task('little-letter','This is the letter A. Tap the same letter.',['A','M'],['A','M'],0,'A. You found the matching letter.',picture('<text x="140" y="113" text-anchor="middle" font-size="110" font-family="sans-serif" font-weight="800" fill="#316f74">A</text>','The letter A')),
    task('little-book','Find a book for our story. Touch the book.',['Ball','Book'],['🏀','📕'],1,'A book can hold a story. Let’s read together.',emojiPicture('📕','A storybook')),
  ],
  science: [
    task('little-fish','Which animal swims in water?',['Fish','Rabbit'],['🐟','🐇'],0,'A fish swims in water.',emojiPicture('🐟','A fish')),
    task('little-ear','We listen with our ears. Touch the ear.',['Foot','Ear'],['🦶','👂'],1,'Your ears help you hear sounds.',emojiPicture('👂','An ear')),
    task('little-water','Our flower needs a drink. What shall we give it?',['Water','A ball'],['💧','🏀'],0,'Water helps the plant grow.',emojiPicture('🌱','A small plant')),
    task('little-bird','This bird has wings. Touch the bird.',['Turtle','Bird'],['🐢','🐦'],1,'A bird has feathers and wings.',emojiPicture('🐦','A bird')),
  ],
  geography: [
    task('little-home','Where do we go for bedtime?',['Home','Playground'],['🏠','🛝'],0,'We go home for our bedtime story.',emojiPicture('🏠','A home')),
    task('little-school','Where can we find Judah’s classroom?',['School','Zoo'],['🏫','🦒'],0,'Our classroom is in the school.',emojiPicture('🏫','A school')),
    task('little-tree','Touch the tree.',['Car','Tree'],['🚗','🌳'],1,'A tree grows from the ground.',emojiPicture('🌳','A tree')),
    task('little-river','Find the water.',['Water','House'],['🌊','🏠'],0,'A river carries flowing water.',emojiPicture('🌊','Water')),
  ],
};
export function pickEarlyLesson(subject, seed = 1, completedIds = []) {
  const bank = EARLY_LESSONS[subject] || EARLY_LESSONS.math;
  const start = Math.abs(Math.floor(Number(seed) || 0)) % bank.length;
  const rotated=Array.from({length:bank.length},(_,i)=>bank[(start+i)%bank.length]);
  const done=new Set(completedIds);
  return [...rotated.filter(question=>!done.has(question.id)),...rotated.filter(question=>done.has(question.id))].slice(0,3);
}
