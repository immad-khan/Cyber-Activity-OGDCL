import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadSharedActivity(fakeDocument) {
  const storage = new Map();
  const window = {
    sessionStorage: {
      getItem: (key) => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, String(value)),
    },
  };
  const context = vm.createContext(fakeDocument ? { window, document: fakeDocument } : { window });
  vm.runInContext(fs.readFileSync(new URL('../public/activity-common.js', import.meta.url), 'utf8'), context);
  return { api: window.CyberActivity, storage };
}

const makeQuestions = (count, prefix = 'Question') => Array.from({ length: count }, (_, index) => ({
  question: `${prefix} ${index + 1}`,
  options: ['A', 'B', 'C', 'D'],
  correct: 0,
}));

const signature = (questions) => JSON.stringify(questions.map((question) => question.question));

test('shared scoring keeps Guardian at 150 with five 20-mark answers', () => {
  const { api } = loadSharedActivity();
  assert.deepEqual({ ...api.SCORING }, {
    video_completion: 50,
    quiz_correct: 20,
    question_count: 5,
    max_score: 150,
  });
  assert.equal(api.getLevelForScore(50).name, 'Aware');
  assert.equal(api.getLevelForScore(150).name, 'Guardian');
  assert.equal(api.getLevelForScore(999).name, 'Guardian');
  assert.equal(api.getScorePercentage(150), 100);
  assert.equal(api.getScorePercentage(-10), 0);
});

test('all level thresholds use the same ordered table', () => {
  const { api } = loadSharedActivity();
  assert.deepEqual(JSON.parse(JSON.stringify(api.SECURITY_LEVELS.map((level) => [level.name, level.threshold]))), [
    ['Beginner', 0], ['Aware', 30], ['Cautious', 60],
    ['Secure', 90], ['Expert', 120], ['Guardian', 150],
  ]);
  for (const level of api.SECURITY_LEVELS) {
    assert.equal(api.getLevelForScore(level.threshold).name, level.name);
  }
});

test('a pool larger than five supplies exactly five unique questions per attempt', () => {
  const { api } = loadSharedActivity();
  const pool = makeQuestions(9, 'Admin');
  const selected = api.selectQuizQuestions(pool, makeQuestions(5, 'Fallback'));
  assert.equal(selected.length, 5);
  assert.equal(new Set(selected.map((question) => question.question)).size, 5);
  assert.ok(selected.every((question) => pool.includes(question)));
  assert.equal(pool.length, 9, 'selection must not mutate the admin pool');
});

test('an exactly-five pool is still eligible for randomized attempt ordering', () => {
  const { api } = loadSharedActivity();
  const pool = makeQuestions(5, 'Admin');
  const selected = api.selectQuizQuestions(pool, []);
  assert.equal(selected.length, 5);
  assert.deepEqual(
    selected.map((question) => question.question).sort(),
    pool.map((question) => question.question).sort(),
  );

  const manager = api.createQuizManager(pool, 'five_question_activity');
  manager.setPool(pool);
  const first = manager.nextAttempt();
  const retake = manager.nextAttempt();
  assert.notEqual(signature(first), signature(retake));
});

test('quiz manager keeps the active attempt stable and randomizes the next retake', () => {
  const { api } = loadSharedActivity();
  const manager = api.createQuizManager(makeQuestions(5, 'Fallback'), 'test_activity');
  manager.setPool(makeQuestions(8, 'Admin'));
  const first = manager.nextAttempt();
  const firstSignature = signature(first);
  manager.setPool(makeQuestions(8, 'Admin').reverse());
  assert.equal(signature(first), firstSignature, 'changing the pool must not mutate an existing attempt');
  const second = manager.nextAttempt();
  assert.equal(second.length, 5);
  assert.notEqual(signature(second), firstSignature);
});

test('quiz next button is self-paced, labelled for the last question, and click-safe', () => {
  const fakeButton = {
    style: {},
    disabled: false,
    textContent: '',
    className: '',
    type: '',
    listeners: {},
    addEventListener(type, handler) { this.listeners[type] = handler; },
  };
  const fakeDocument = {
    createElement(tag) {
      assert.equal(tag, 'button');
      return fakeButton;
    },
    // Minimal surface so activity-common.js browser init stays quiet under test.
    querySelector: () => null,
    querySelectorAll: () => [],
    readyState: 'complete',
    addEventListener: () => {},
  };
  const { api } = loadSharedActivity(fakeDocument);

  let advances = 0;
  const nextButton = api.createQuizNextButton({ onAdvance: () => { advances += 1; } });
  assert.equal(nextButton, fakeButton);
  assert.equal(fakeButton.textContent, 'Next Question →');
  fakeButton.listeners.click();
  fakeButton.listeners.click();
  assert.equal(advances, 1, 'double-click must advance only once');
  assert.equal(fakeButton.disabled, true);

  api.createQuizNextButton({ isLast: true, onAdvance: () => {} });
  assert.equal(fakeButton.textContent, 'See Results →');

  const { api: apiWithoutDocument } = loadSharedActivity();
  assert.equal(apiWithoutDocument.createQuizNextButton({ onAdvance: () => {} }), null);
});

test('invalid or insufficient pools cannot produce a partial participant attempt', () => {
  const { api } = loadSharedActivity();
  assert.equal(api.selectQuizQuestions([], []).length, 0);
  assert.equal(api.selectQuizQuestions(makeQuestions(2), []).length, 0);
  const toppedUp = api.selectQuizQuestions(makeQuestions(2, 'Admin'), makeQuestions(5, 'Fallback'));
  assert.equal(toppedUp.length, 5);
  assert.equal(new Set(toppedUp.map((question) => question.question)).size, 5);
});
