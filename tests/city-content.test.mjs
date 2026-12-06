import test from 'node:test';
import assert from 'node:assert/strict';
import { AGE_BANDS, profileAge, normalizeAge, DISCOVERIES, VALID_DISCOVERY_IDS,
  getDiscovery, discoveriesForVenue, STORIES, getStory } from '../game/city-content.js';

test('profile ages follow the user’s choices and unknown names have a safe neutral default', () => {
  assert.deepEqual(AGE_BANDS, { Asher: 7, Joseph: 5, Caleb: 3 });
  assert.equal(profileAge('Asher'), 7);
  assert.equal(profileAge('Joseph'), 5);
  assert.equal(profileAge('Caleb'), 3);
  for (const unknown of ['toString', '__proto__', '', null, undefined]) assert.equal(profileAge(unknown), 5);
  for (const [age, expected] of [[3,3], [4,5], [5,5], [6,7], [7,7], [NaN,5], [undefined,5]]) assert.equal(normalizeAge(age), expected);
});

test('all 26 requested stations have separate usable age forms and no single answer-position pattern', () => {
  const expected = [
    'museum-fossils','museum-space','museum-inventions','museum-art','museum-earth','museum-history',
    'cityhall-vote','cityhall-services','cityhall-listening','cafe-study','cafe-music',
    'clinic-heart','clinic-lungs','clinic-bones','police-crossing','police-help',
    'fire-equipment','fire-exit','zoo-elephant','zoo-giraffe','zoo-penguin','zoo-tiger','zoo-tortoise','zoo-habitats','monument','park-birds',
  ];
  assert.deepEqual(DISCOVERIES.map(item => item.id).sort(), expected.sort());
  assert.equal(new Set(VALID_DISCOVERY_IDS).size, 32);
  for (const special of ['basketball','music','homework','story','school-day','transport']) assert.ok(VALID_DISCOVERY_IDS.includes(special));
  for (const age of [3,5,7]) {
    const positions = new Set();
    for (const item of DISCOVERIES) {
      const discovery = getDiscovery(item.id, age);
      assert.equal(discovery.ageBand, age);
      assert.equal(discovery.choices.length, age === 3 ? 2 : 3, item.id);
      assert.equal(new Set(discovery.choices).size, discovery.choices.length, item.id);
      assert.ok(Number.isInteger(discovery.answer) && discovery.answer >= 0 && discovery.answer < discovery.choices.length, item.id);
      assert.ok(discovery.prompt.length > 5 && discovery.explanation.length > 5, item.id);
      assert.equal(discovery.choiceIcons.length, age === 3 ? 2 : 0, item.id);
      positions.add(discovery.answer);
    }
    assert.equal(positions.size, age === 3 ? 2 : 3);
  }
  for (const item of DISCOVERIES) assert.equal(new Set([3,5,7].map(age => getDiscovery(item.id, age).prompt)).size, 3, item.id);
});

test('every preschool choice keeps a labeled self-contained picture, including after answer rotation', () => {
  for (const item of DISCOVERIES) {
    const discovery = getDiscovery(item.id, 3);
    for (let i = 0; i < discovery.choices.length; i++) {
      const svg = discovery.choiceIcons[i];
      assert.match(svg, /^<svg /, item.id);
      assert.match(svg, /viewBox="0 0 80 80"/, item.id);
      assert.ok(svg.includes(discovery.choices[i].replace(/&/g,'&amp;').replace(/"/g,'&quot;')), item.id);
      assert.doesNotMatch(svg, /<script|<foreignObject|(?:href|src)=/i, item.id);
    }
    assert.match(discovery.visual, /^<svg /, item.id);
    assert.match(discovery.visual, /<title>/, item.id);
    assert.doesNotMatch(discovery.visual, /<script|<foreignObject|(?:href|src)=/i, item.id);
  }
});

test('evidence-based activities preserve the correct meaning through varied choice positions', () => {
  const expected = [
    ['museum-fossils',7,/moved across/],
    ['museum-space',7,/reflect/i],
    ['museum-art',5,/three|3/i],
    ['cityhall-vote',5,/tree/i],
    ['cafe-study',7,/two|2/i],
    ['clinic-heart',5,/pump|moves blood/i],
    ['zoo-elephant',7,/mouth/i],
    ['zoo-tortoise',7,/body|ribs|backbone/i],
    ['monument',7,/No; real history/],
    ['park-birds',7,/Step back/],
  ];
  for (const [id, age, meaning] of expected) {
    const discovery = getDiscovery(id, age);
    assert.match(discovery.choices[discovery.answer], meaning, id);
  }
  assert.match(getDiscovery('zoo-penguin').fact, /African|southern African/);
  assert.match(getDiscovery('zoo-penguin').fact, /not always mean snow/);
  assert.match(getDiscovery('clinic-heart').fact, /does not check anyone’s health/);
  assert.equal(getDiscovery('monument').fiction, true);
});

test('factual galleries include source URLs and fictional activities identify their setting', () => {
  const officialHosts = new Set(['www.nps.gov','home.nps.gov','science.nasa.gov','www.uspto.gov','www.nga.gov','www.usgs.gov','www.gov.uk',
    'www.nhlbi.nih.gov','www.niams.nih.gov','www.nhtsa.gov','www.missingkids.org','www.fdnysmart.org','www.usfa.fema.gov',
    'animals.sandiegozoo.org','sandiegozoowildlifealliance.org']);
  for (const item of DISCOVERIES) {
    if (!item.fiction) assert.ok(item.sourceUrls.length, item.id);
    for (const source of item.sourceUrls) {
      const url = new URL(source);
      assert.equal(url.protocol, 'https:');
      assert.ok(officialHosts.has(url.hostname), source);
    }
  }
  assert.equal(discoveriesForVenue('museum',3).length, 6);
  assert.equal(discoveriesForVenue('zoo',7).length, 6);
  assert.deepEqual(discoveriesForVenue('unknown'), []);
  assert.equal(getDiscovery('unknown'), null);
});

test('presentation changes cannot mutate question choices, picture arrays, or source records', () => {
  const original = getDiscovery('museum-fossils',3);
  const copy = getDiscovery('museum-fossils',3);
  copy.choices.reverse(); copy.choiceIcons.reverse(); copy.sourceUrls.length = 0;
  assert.deepEqual(getDiscovery('museum-fossils',3), original);
});

test('three original stories have age-adjusted paragraphs and independent reader copies', () => {
  assert.equal(STORIES.length,3);
  assert.equal(new Set(STORIES.map(story => story.id)).size,3);
  for (const story of STORIES) {
    for (const age of [3,5,7]) {
      const result = getStory(story.id,age);
      assert.equal(result.fiction,true);
      assert.equal(result.ageBand,age);
      assert.equal(result.paragraphs.length,age);
      assert.ok(result.paragraphs.every(paragraph => typeof paragraph === 'string' && paragraph.length > 20));
      result.paragraphs.pop();
      assert.equal(getStory(story.id,age).paragraphs.length,age);
    }
  }
  assert.equal(getStory('missing'),null);
});
