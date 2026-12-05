import test from 'node:test';
import assert from 'node:assert/strict';

const recorder = await import('../scripts/record.mjs').catch(() => ({}));
const plan = () => ({
  frontend: 'http://127.0.0.1:4173',
  backend: 'http://127.0.0.1:18080',
  path: '/co/work-standard/work-standard-recipe',
  readySelector: '[role="main"]',
  steps: [
    { id: 'tab', action: 'click', selector: '[role="tab"]' },
    { id: 'order', action: 'fill', selector: '[name="order"]', value: '01' },
    { id: 'pause', action: 'wait', milliseconds: 500 },
  ],
});

test('validates a local declarative recording plan', () => {
  assert.equal(typeof recorder.validateRecordingPlan, 'function');
  assert.doesNotThrow(() => recorder.validateRecordingPlan(plan()));
  const remote = plan();
  remote.path = '//example.invalid/';
  assert.throws(() => recorder.validateRecordingPlan(remote));
  const badAction = plan();
  badAction.steps[0].action = 'evaluate';
  assert.throws(() => recorder.validateRecordingPlan(badAction));
  const duplicate = plan();
  duplicate.steps[1].id = duplicate.steps[0].id;
  assert.throws(() => recorder.validateRecordingPlan(duplicate));
});
