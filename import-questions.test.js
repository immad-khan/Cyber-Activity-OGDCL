import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateAndNormalize,
  normalizeModuleMcqs,
  mergeModuleMcqs
} from './import-questions.js';

const makeQuestions = (count, prefix = 'Question') => Array.from({ length: count }, (_, index) => ({
  question: `${prefix} ${index + 1}?`,
  options: ['Alpha', 'Beta', 'Gamma', 'Delta'],
  correct: index % 4,
  explanation: `Explanation ${index + 1}`
}));

test('accepts a bare module map and normalizes whitespace/fields', () => {
  const normalized = validateAndNormalize({
    activity_1: makeQuestions(5).map((q, i) => (i === 0 ? { ...q, question: `  ${q.question}  `, extra: 'drop me' } : q))
  });
  assert.equal(normalized.activity_1.length, 5);
  assert.equal(normalized.activity_1[0].question, 'Question 1?');
  assert.deepEqual(Object.keys(normalized.activity_1[0]), ['question', 'options', 'correct', 'explanation']);
});

test('accepts the { moduleMcqs } wrapped format', () => {
  const normalized = validateAndNormalize({ moduleMcqs: { activity_2: makeQuestions(6) } });
  assert.equal(normalized.activity_2.length, 6);
});

test('rejects activities with fewer than 5 questions', () => {
  assert.throws(() => normalizeModuleMcqs('activity_1', makeQuestions(4)), /at least 5 questions/);
});

test('rejects unknown module ids', () => {
  assert.throws(() => validateAndNormalize({ activity_9: makeQuestions(5) }), /Unknown module "activity_9"/);
});

test('rejects empty question text, short options and out-of-range correct index', () => {
  const base = makeQuestions(5);
  assert.throws(
    () => normalizeModuleMcqs('activity_1', [{ ...base[0], question: '  ' }, ...base.slice(1)]),
    /"question" is empty/
  );
  assert.throws(
    () => normalizeModuleMcqs('activity_1', [{ ...base[0], options: ['Only one'] }, ...base.slice(1)]),
    /at least 2 options/
  );
  assert.throws(
    () => normalizeModuleMcqs('activity_1', [{ ...base[0], correct: 4 }, ...base.slice(1)]),
    /"correct" must be an option index/
  );
});

test('rejects duplicate question text within a module', () => {
  const dupes = makeQuestions(5);
  dupes[3] = { ...dupes[3], question: dupes[0].question };
  assert.throws(() => normalizeModuleMcqs('activity_1', dupes), /duplicate question/);
});

test('merge replaces only the modules present in the incoming file', () => {
  const existing = { index: makeQuestions(5, 'Index'), activity_1: makeQuestions(5, 'Old') };
  const incoming = { activity_1: makeQuestions(7, 'New') };
  const merged = mergeModuleMcqs(existing, incoming);
  assert.equal(merged.activity_1.length, 7);
  assert.equal(merged.activity_1[0].question, 'New 1?');
  assert.deepEqual(merged.index, existing.index);
});

test('the shipped mcq-questions.json validates (all modules, >= 5 activity questions)', async () => {
  const { default: shipped } = await import('./mcq-questions.json', { with: { type: 'json' } });
  const normalized = validateAndNormalize(shipped);
  for (const moduleId of ['activity_1', 'activity_2', 'activity_3', 'activity_4']) {
    assert.ok(normalized[moduleId].length >= 5, `${moduleId} should have at least 5 questions`);
  }
});
