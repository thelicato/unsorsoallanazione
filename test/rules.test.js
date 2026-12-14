import assert from 'node:assert/strict';
import test from 'node:test';
import { createMatcher, tokenize } from '../public/rules.js';

const peace = { id: 'peace', phrase: 'Pace', drink: '1 sorso' };
const italy = { id: 'italy', phrase: 'l’Italia', drink: '2 sorsi' };

test('normalizes punctuation and accents without matching substrings', () => {
  assert.deepEqual(tokenize('L’ITALIA, più forte!'), ['l', 'italia', 'piu', 'forte']);
  const match = createMatcher([peace, italy]);
  assert.deepEqual(match('capace, l\'Italia', { final: true }), [{ rule: italy, count: 1 }]);
});

test('counts distinct repetitions without repeating confirmed partial matches', () => {
  const match = createMatcher([peace]);
  assert.deepEqual(match('pace', { now: 0 }), []);
  assert.deepEqual(match('pace', { now: 120 }), []);
  assert.deepEqual(match('pace pace', { now: 240 }), [{ rule: peace, count: 1 }]);
  assert.deepEqual(match('pace pace', { final: true, now: 300 }), [{ rule: peace, count: 1 }]);
  assert.deepEqual(match('pace', { final: true, now: 1200 }), [{ rule: peace, count: 1 }]);
});

test('matches phrases across final segments and skips completed matches in the tail', () => {
  const year = { id: 'year', phrase: 'buon anno', drink: '1 sorso' };
  const long = { id: 'long', phrase: 'un nuovo anno insieme', drink: '1 sorso' };
  const match = createMatcher([year, long]);
  assert.deepEqual(match('vi auguro buon', { final: true }), []);
  assert.deepEqual(match('anno', { final: true }), [{ rule: year, count: 1 }]);
  assert.deepEqual(match('a tutti', { final: true }), []);
});

test('discards partial matches revised before confirmation', () => {
  const match = createMatcher([peace]);
  assert.deepEqual(match('pace', { now: 0 }), []);
  assert.deepEqual(match('pesce', { now: 200 }), []);
  assert.deepEqual(match('pesce', { final: true, now: 800 }), []);
});
