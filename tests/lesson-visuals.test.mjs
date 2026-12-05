import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS } from '../game/content.js';
import { getLessonVisual, getLessonHint } from '../game/lesson-visuals.js';

test('all 48 learning questions have a self-contained, described teaching visual', () => {
  const questions=Object.values(LESSONS).flatMap(levels=>Object.values(levels).flat());
  assert.equal(questions.length,48);
  for(const question of questions) {
    const graphic=getLessonVisual(question.id),hint=getLessonHint(question.id);
    assert.match(graphic,/<svg[^>]+role="img"[^>]+aria-label="[^"]+"/u,question.id);
    assert.match(graphic,/<figcaption>[^<]+<\/figcaption>/u,question.id);
    assert.ok(hint.length>15,question.id);
    assert.doesNotMatch(graphic,/<(?:script|image|foreignObject)\b|https?:|NaN|undefined/u,question.id);
  }
});
