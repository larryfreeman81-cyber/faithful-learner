/** Lesson selection and speech text, independent of UI state and browser APIs. */

function shuffled(items, random) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    let value;
    try { value = random(); } catch { value = .5; }
    if (typeof value !== 'number' || !Number.isFinite(value)) value = .5;
    const j = Math.floor(Math.max(0, Math.min(1 - Number.EPSILON, value)) * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function validQuestion(question) {
  return question && typeof question.id === 'string' && question.id.length > 0 &&
    typeof question.prompt === 'string' && question.prompt.trim().length > 0 &&
    Array.isArray(question.choices) && question.choices.length >= 2 &&
    question.choices.every(choice => typeof choice === 'string' && choice.trim().length > 0) &&
    new Set(question.choices).size === question.choices.length &&
    Number.isInteger(question.answer) && question.answer >= 0 && question.answer < question.choices.length;
}

/**
 * Unlearned questions come first. Within both unlearned and learned questions,
 * avoid the previous lesson when the bank has enough alternatives. The caller
 * remembers returned IDs per profile/subject/level for the next lesson.
 *
 * Question order and choice order are shuffled without changing question IDs or
 * the correct answer. A supplied RNG makes the selection reproducible in tests.
 * Every returned question owns its choices array; the bank is never mutated.
 */
export function chooseLessonQuestions(bank, completedIds, { previousIds = [], random = Math.random, count = 3 } = {}) {
  const seenIds = new Set();
  const questions = (Array.isArray(bank) ? bank : []).filter(question => {
    if (!validQuestion(question) || seenIds.has(question.id)) return false;
    seenIds.add(question.id); return true;
  });
  const completed = new Set(Array.isArray(completedIds) ? completedIds : []);
  const previous = new Set(Array.isArray(previousIds) ? previousIds : []);
  const rng = typeof random === 'function' ? random : Math.random;
  const limit = typeof count === 'number' && Number.isFinite(count) ? Math.max(0, Math.min(questions.length, Math.floor(count))) : Math.min(3, questions.length);
  const groups = [[], [], [], []];
  for (const question of questions) {
    const group = (completed.has(question.id) ? 2 : 0) + (previous.has(question.id) ? 1 : 0);
    groups[group].push(question);
  }
  const selected = groups.flatMap(group => shuffled(group, rng)).slice(0, limit);
  return selected.map(question => {
    const choices = shuffled(question.choices.map((text, index) => ({ text, correct: index === question.answer })), rng);
    return { ...question, choices: choices.map(choice => choice.text), answer: choices.findIndex(choice => choice.correct) };
  });
}

/**
 * Read every choice so a child need not read the answer buttons to participate.
 * Ordinal labels avoid a synthesizer pronouncing the letter A as the article
 * "a", while matching the choices' visible top-to-bottom order.
 */
export function questionReadout(question) {
  if (!question || typeof question.prompt !== 'string') return '';
  const prompt = question.prompt.trim();
  const ordinal = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
  const choices = Array.isArray(question.choices) ? question.choices : [];
  const options = choices.map((choice, index) => {
    if (typeof choice !== 'string' || !choice.trim()) return '';
    const text = choice.trim();
    return `The ${ordinal[index] || String(index + 1)} choice is: ${text}${/[.!?]$/.test(text) ? '' : '.'}`;
  }).filter(Boolean);
  return [prompt, ...options].filter(Boolean).join(' ');
}
