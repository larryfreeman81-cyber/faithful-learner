import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS } from '../game/content.js';
import { chooseLessonQuestions, questionReadout } from '../game/learning.js';

const bank = LESSONS.reading.starter;
function randomFromSeed(seed) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
}

test('a short lesson prioritizes questions the child has not learned yet', () => {
  const learned = bank.slice(0, 3).map(question => question.id);
  const selected = chooseLessonQuestions(bank, learned, { previousIds: bank.slice(3).map(question => question.id), random: randomFromSeed(42) });
  assert.equal(selected.length, 3);
  assert.deepEqual(new Set(selected.map(question => question.id)), new Set(bank.slice(3).map(question => question.id)));
});

test('after learning all questions, successive practice lessons use the other half of the bank', () => {
  const completedIds = bank.map(question => question.id), previousIds = bank.slice(0, 3).map(question => question.id);
  const thirdLesson = chooseLessonQuestions(bank, completedIds, { previousIds, random: randomFromSeed(3) });
  assert.deepEqual(new Set(thirdLesson.map(question => question.id)), new Set(bank.slice(3).map(question => question.id)));
  const fourthLesson = chooseLessonQuestions(bank, completedIds, { previousIds: thirdLesson.map(question => question.id), random: randomFromSeed(4) });
  assert.deepEqual(new Set(fourthLesson.map(question => question.id)), new Set(previousIds));
});

test('choice shuffling preserves the correct answer and identity for every educational question', () => {
  let changedOrder = 0;
  for (const subject of Object.values(LESSONS)) for (const level of Object.values(subject)) {
    const selected = chooseLessonQuestions(level, [], { count: level.length, random: randomFromSeed(98765) });
    for (const question of selected) {
      const original = level.find(candidate => candidate.id === question.id);
      assert.equal(question.choices[question.answer], original.choices[original.answer], `wrong answer after shuffling ${question.id}`);
      assert.deepEqual(new Set(question.choices), new Set(original.choices));
      assert.equal(question.prompt, original.prompt);
      assert.equal(question.explanation, original.explanation);
      if (question.choices.some((choice, index) => choice !== original.choices[index])) changedOrder++;
    }
  }
  assert.ok(changedOrder > 20, 'choice positions should actually vary rather than retaining a fixed answer pattern');
});

test('the source bank and earlier lessons are not mutated by future selections', () => {
  const frozen = bank.map(question => Object.freeze({ ...question, choices: Object.freeze(question.choices.slice()) }));
  Object.freeze(frozen);
  const original = JSON.stringify(frozen);
  const lesson = chooseLessonQuestions(frozen, [], { random: randomFromSeed(21) });
  const earlier = JSON.stringify(lesson);
  chooseLessonQuestions(frozen, [], { random: randomFromSeed(99), previousIds: lesson.map(question => question.id) });
  assert.equal(JSON.stringify(frozen), original);
  assert.equal(JSON.stringify(lesson), earlier);
  lesson[0].choices[0] = 'Changed only in this lesson';
  assert.equal(JSON.stringify(frozen), original);
});

test('a small or damaged bank still yields unique usable questions without padding repeats', () => {
  const damaged = [bank[0], bank[0], null, { ...bank[1], answer: 8 }, { ...bank[2], choices: ['same', 'same'] }, bank[3]];
  const selected = chooseLessonQuestions(damaged, [], { count: 10, random: randomFromSeed(7) });
  assert.equal(selected.length, 2);
  assert.equal(new Set(selected.map(question => question.id)).size, 2);
  assert.deepEqual(chooseLessonQuestions(bank, [], { count: 0 }), []);
  assert.deepEqual(chooseLessonQuestions(undefined, []), []);
});

test('automatic question readout includes the full prompt and every displayed choice in order', () => {
  const question = chooseLessonQuestions(LESSONS.math.starter, [], { count: 1, random: randomFromSeed(54) })[0];
  const text = questionReadout(question);
  assert.ok(text.startsWith(question.prompt));
  assert.ok(text.includes(`The first choice is: ${question.choices[0]}`));
  assert.ok(text.includes(`The second choice is: ${question.choices[1]}`));
  assert.ok(text.includes(`The third choice is: ${question.choices[2]}`));
  assert.ok(text.indexOf('The first choice') < text.indexOf('The second choice'));
  assert.ok(text.indexOf('The second choice') < text.indexOf('The third choice'));
  assert.equal(questionReadout(null), '');
});
