// Each child chooses their own level; names never imply an age or ability.
export const PROFILES = [
  { id: 'Asher', color: '#f4b443', description: 'Golden jacket · your own adventure' },
  { id: 'Joseph', color: '#4d9de0', description: 'Blue jacket · your own adventure' },
  { id: 'Caleb', color: '#59b88c', description: 'Green jacket · your own adventure' },
];

export const SUBJECTS = [
  { id: 'reading', label: 'Reading', icon: '📖' },
  { id: 'math', label: 'Math', icon: '➕' },
  { id: 'science', label: 'Science', icon: '🌱' },
  { id: 'geography', label: 'Our world', icon: '🧭' },
];

// A lesson can select a short sequence from these banks. Correct-answer indexes
// are zero based. Explanations remain visible even when speech is unavailable.
export const LESSONS = {
  reading: {
    starter: [
      { id: 'reading-starter-01', prompt: 'Which word begins with the letter B?', choices: ['Sun', 'Ball', 'Cat'], answer: 1, explanation: 'Ball begins with B. Say the first sound slowly: b-all.' },
      { id: 'reading-starter-02', prompt: 'Which word rhymes with cat?', choices: ['Hat', 'Dog', 'Cup'], answer: 0, explanation: 'Cat and hat have the same ending sound: at.' },
      { id: 'reading-starter-03', prompt: 'Which word names something you can read?', choices: ['Shoe', 'Leaf', 'Book'], answer: 2, explanation: 'A book has words or pictures that tell us something.' },
      { id: 'reading-starter-04', prompt: 'Which letter begins the word moon?', choices: ['S', 'M', 'T'], answer: 1, explanation: 'Moon begins with M. You can hear the m sound at the beginning.' },
      { id: 'reading-starter-05', prompt: 'Which word is the opposite of big?', choices: ['Small', 'Tall', 'Wide'], answer: 0, explanation: 'Big and small are opposites. They describe different sizes.' },
      { id: 'reading-starter-06', prompt: 'Which sentence begins with a capital letter?', choices: ['we play at school.', 'we Play at school.', 'We play at school.'], answer: 2, explanation: 'The first word of a sentence begins with a capital letter: We.' },
    ],
    explorer: [
      { id: 'reading-explorer-01', prompt: 'One child, two ___ . Which word completes the sentence?', choices: ['Childs', 'Children', 'Childes'], answer: 1, explanation: 'Children is the plural of child. This word changes in a special way.' },
      { id: 'reading-explorer-02', prompt: 'In “The rabbit hops,” which word names the animal?', choices: ['Rabbit', 'The', 'Hops'], answer: 0, explanation: 'Rabbit names the animal. Hops tells us what the rabbit does.' },
      { id: 'reading-explorer-03', prompt: 'Which word tells us that a walk already happened?', choices: ['Walking', 'Walk', 'Walked'], answer: 2, explanation: 'Walked describes an action in the past. The ending -ed often tells us an action already happened.' },
      { id: 'reading-explorer-04', prompt: 'Which mark belongs at the end of “Where is Axel”?', choices: ['A comma: ,', 'A question mark: ?', 'A full stop: .'], answer: 1, explanation: 'This sentence asks a question, so it ends with a question mark.' },
      { id: 'reading-explorer-05', prompt: 'Maya planted a seed. Then she watered it. What did Maya do after planting?', choices: ['She watered the seed.', 'She picked a flower.', 'She opened a book.'], answer: 0, explanation: 'The word then helps show the order. Maya planted first and watered next.' },
      { id: 'reading-explorer-06', prompt: 'Which word means almost the same thing as tiny?', choices: ['Heavy', 'Loud', 'Small'], answer: 2, explanation: 'Tiny means very small. Words with similar meanings are called synonyms.' },
    ],
  },
  math: {
    starter: [
      { id: 'math-starter-01', prompt: 'You have 3 apples and get 2 more. How many apples now?', choices: ['4', '5', '6'], answer: 1, explanation: 'Start at 3 and count two more: 4, 5. Three plus two is five.' },
      { id: 'math-starter-02', prompt: 'There are 8 blocks. You put 3 away. How many are left?', choices: ['5', '6', '11'], answer: 0, explanation: 'Eight minus three is five. Count back from eight three times: 7, 6, 5.' },
      { id: 'math-starter-03', prompt: 'Which number comes just after 9?', choices: ['8', '11', '10'], answer: 2, explanation: 'The numbers go 8, 9, 10, 11. Ten comes just after nine.' },
      { id: 'math-starter-04', prompt: 'What is 4 + 4?', choices: ['6', '8', '9'], answer: 1, explanation: 'Four and four make eight. Adding a number to itself is called doubling.' },
      { id: 'math-starter-05', prompt: 'Which shape has 3 straight sides?', choices: ['Triangle', 'Square', 'Circle'], answer: 0, explanation: 'A triangle has three straight sides and three corners.' },
      { id: 'math-starter-06', prompt: 'Which number is the largest?', choices: ['2', '4', '7'], answer: 2, explanation: 'Seven is larger than four and two. It comes later when we count upward.' },
    ],
    explorer: [
      { id: 'math-explorer-01', prompt: 'What is 6 × 4?', choices: ['20', '24', '28'], answer: 1, explanation: 'Six groups of four make 24: 4, 8, 12, 16, 20, 24.' },
      { id: 'math-explorer-02', prompt: 'Share 36 counters equally among 6 children. How many each?', choices: ['6', '5', '9'], answer: 0, explanation: 'Thirty-six divided by six is six. Six groups of six make 36.' },
      { id: 'math-explorer-03', prompt: 'What is one quarter of 12?', choices: ['4', '6', '3'], answer: 2, explanation: 'A quarter is one of four equal parts. Twelve shared into four equal groups gives three in each.' },
      { id: 'math-explorer-04', prompt: 'What is 23 + 19?', choices: ['32', '42', '44'], answer: 1, explanation: 'Add 20 to 23 to get 43, then subtract one. The answer is 42.' },
      { id: 'math-explorer-05', prompt: 'What comes next: 3, 6, 9, 12, ___?', choices: ['15', '14', '18'], answer: 0, explanation: 'Each number is three more than the last. Twelve plus three is fifteen.' },
      { id: 'math-explorer-06', prompt: 'How many minutes are in one hour?', choices: ['100', '30', '60'], answer: 2, explanation: 'One hour is sixty minutes. Half an hour is thirty minutes.' },
    ],
  },
  science: {
    starter: [
      { id: 'science-starter-01', prompt: 'What do most green plants need to grow?', choices: ['Paint and paper', 'Sunlight and water', 'Plastic and glue'], answer: 1, explanation: 'Green plants use light, water, and air to make food. They also need nutrients and suitable conditions.' },
      { id: 'science-starter-02', prompt: 'Axel is an axolotl. Which animal group does he belong to?', choices: ['Amphibians', 'Birds', 'Insects'], answer: 0, explanation: 'An axolotl is an amphibian, a kind of salamander. Axolotls usually keep their gills and live in water.' },
      { id: 'science-starter-03', prompt: 'Which body part helps us hear sounds?', choices: ['Knees', 'Elbows', 'Ears'], answer: 2, explanation: 'Our ears detect sounds. The brain helps us make sense of what we hear.' },
      { id: 'science-starter-04', prompt: 'Which of these is a living thing?', choices: ['A stone', 'A tree', 'A chair'], answer: 1, explanation: 'A tree is alive. It grows and needs water, air, and suitable conditions.' },
      { id: 'science-starter-05', prompt: 'What happens when ice warms enough?', choices: ['It melts into water.', 'It becomes wood.', 'It turns into a rock.'], answer: 0, explanation: 'Ice is frozen water. When it warms enough, it melts and becomes liquid water.' },
      { id: 'science-starter-06', prompt: 'Which action helps keep the park clean?', choices: ['Drop a wrapper on the grass.', 'Leave a bottle beside a tree.', 'Put litter in the correct bin.'], answer: 2, explanation: 'Put litter in the correct bin. A clean park is safer for people and animals.' },
    ],
    explorer: [
      { id: 'science-explorer-01', prompt: 'What makes day and night happen on Earth?', choices: ['The Moon hides the Sun every night.', 'Earth rotates.', 'The Sun turns off.'], answer: 1, explanation: 'Earth rotates. Places facing the Sun have daylight, while places turned away have night.' },
      { id: 'science-explorer-02', prompt: 'Water vapor is water in which state?', choices: ['Gas', 'Solid', 'Liquid'], answer: 0, explanation: 'Water vapor is a gas. Liquid water can evaporate into water vapor in the air.' },
      { id: 'science-explorer-03', prompt: 'How can a bee help a flowering plant?', choices: ['By making its roots longer', 'By turning leaves into soil', 'By carrying pollen between flowers'], answer: 2, explanation: 'Bees can carry pollen from one flower to another. This helps many plants make seeds.' },
      { id: 'science-explorer-04', prompt: 'Which material is usually attracted to a magnet?', choices: ['Dry wood', 'Iron', 'Glass'], answer: 1, explanation: 'Iron is attracted to a magnet. Many steel objects contain iron and are attracted too.' },
      { id: 'science-explorer-05', prompt: 'Which part of a plant usually takes in water from the soil?', choices: ['Roots', 'Petals', 'Fruit'], answer: 0, explanation: 'Roots take in water and nutrients from the soil and help hold a plant in place.' },
      { id: 'science-explorer-06', prompt: 'Which is a fair way to compare how seeds grow in light and shade?', choices: ['Change the seeds, soil, and water too.', 'Give only the sunny seeds water.', 'Use the same kind of seed, soil, and water.'], answer: 2, explanation: 'Keep other conditions as similar as possible and change the light. This makes the comparison more useful.' },
    ],
  },
  geography: {
    starter: [
      { id: 'geography-starter-01', prompt: 'What can help you find places in Wonder City?', choices: ['A spoon', 'A map', 'A pillow'], answer: 1, explanation: 'A map shows where places are and can help you choose a route.' },
      { id: 'geography-starter-02', prompt: 'Which direction is opposite north?', choices: ['South', 'East', 'West'], answer: 0, explanation: 'North and south are opposite directions. East and west are another opposite pair.' },
      { id: 'geography-starter-03', prompt: 'What is a river?', choices: ['A tall building', 'A road for cars', 'A natural flowing stream of water'], answer: 2, explanation: 'A river is flowing water in a natural channel. It may flow toward a lake, another river, or the sea.' },
      { id: 'geography-starter-04', prompt: 'Which place usually has many buildings and streets?', choices: ['An ocean', 'A city', 'A desert dune'], answer: 1, explanation: 'A city is a place where many people live and work, with buildings, streets, and shared spaces.' },
      { id: 'geography-starter-05', prompt: 'What is a bridge built to help us do?', choices: ['Cross something such as a river', 'Make the Sun brighter', 'Turn a hill into sand'], answer: 0, explanation: 'A bridge carries people or vehicles across something such as water, a valley, or another road.' },
      { id: 'geography-starter-06', prompt: 'What do we call a very large area of salty water?', choices: ['A playground', 'A hill', 'An ocean'], answer: 2, explanation: 'An ocean is a very large body of salty water. Oceans cover most of Earth’s surface.' },
    ],
    explorer: [
      { id: 'geography-explorer-01', prompt: 'Which direction is opposite east?', choices: ['North', 'West', 'South'], answer: 1, explanation: 'East and west are opposite directions. A compass can help us find directions.' },
      { id: 'geography-explorer-02', prompt: 'What does a map key explain?', choices: ['The map’s symbols', 'The current time', 'How old each tree is'], answer: 0, explanation: 'A map key, also called a legend, explains the symbols and colors used on a map.' },
      { id: 'geography-explorer-03', prompt: 'What is an island?', choices: ['A road through a city', 'A hill beside a road', 'Land surrounded by water'], answer: 2, explanation: 'An island is an area of land surrounded by water.' },
      { id: 'geography-explorer-04', prompt: 'Which word names a very large land area such as Africa?', choices: ['Neighborhood', 'Continent', 'Street'], answer: 1, explanation: 'Africa is a continent, one of Earth’s very large land areas.' },
      { id: 'geography-explorer-05', prompt: 'Which description is about weather?', choices: ['It is raining here today.', 'This region usually has dry summers.', 'Winter is usually colder than summer here.'], answer: 0, explanation: 'Weather describes conditions at a particular time and place. Climate describes patterns over many years.' },
      { id: 'geography-explorer-06', prompt: 'Why is a map’s scale useful?', choices: ['It tells you every building’s color.', 'It makes every journey the same length.', 'It helps you estimate real distances.'], answer: 2, explanation: 'A scale connects a distance on the map with a distance in the real world.' },
    ],
  },
};
