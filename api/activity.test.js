import test from 'node:test';
import assert from 'node:assert/strict';
import { activitySqlExpression, normalizeActivity } from './activity.js';

test('numbered activity labels remain distinct even when topic words overlap', () => {
  assert.equal(normalizeActivity('Activity 2: QR Code'), 'activity_2');
  assert.equal(normalizeActivity('Activity 3: Email'), 'activity_3');
  assert.equal(normalizeActivity('Activity 4: Data Privacy'), 'activity_4');
  assert.notEqual(normalizeActivity('Activity 2: QR Code'), normalizeActivity('Activity 4: QR Code')); // explicit number wins
  assert.notEqual(normalizeActivity('Activity 3: Data Privacy'), normalizeActivity('Activity 4: Data Privacy'));
});

test('topic aliases still identify older unnumbered records', () => {
  assert.equal(normalizeActivity('QR Code'), 'activity_2');
  assert.equal(normalizeActivity('Email security'), 'activity_3');
  assert.equal(normalizeActivity('Data Privacy'), 'activity_4');
  assert.equal(normalizeActivity('MFA'), 'activity_1');
});

test('SQL activity matching checks numbered identities before aliases', () => {
  const expression = activitySqlExpression('activity');
  assert.match(expression, /activity_2/);
  assert.match(expression, /activity_3/);
  assert.match(expression, /activity_4/);
  assert.ok(expression.indexOf("THEN 'activity_2'") < expression.indexOf("~* '(qr|quish|social)'"));
});
