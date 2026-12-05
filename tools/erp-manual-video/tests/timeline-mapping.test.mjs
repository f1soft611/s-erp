import test from 'node:test';
import assert from 'node:assert/strict';

const modulePath = '../scripts/timeline-mapping.mjs';
const mapping = await import(modulePath).catch(() => ({}));

test('maps a recorded click to the displayed footage and edited time', () => {
  assert.equal(typeof mapping.mapClick, 'function');
  const result = mapping.mapClick(
    { time: 12, x: 800, y: 450 },
    { sourceStart: 10, sourceEnd: 15, outputStart: 4, speed: 2 },
    { viewportWidth: 1600, viewportHeight: 900, left: 100, top: 200, width: 1200, height: 675 },
  );
  assert.deepEqual(result, { time: 5, x: 700, y: 537.5 });
});

test('rejects events outside the clip or viewport and nonpositive speed', () => {
  assert.equal(typeof mapping.mapClick, 'function');
  const clip = { sourceStart: 10, sourceEnd: 15, outputStart: 4, speed: 1 };
  const frame = { viewportWidth: 1600, viewportHeight: 900, left: 100, top: 200, width: 1200, height: 675 };
  for (const event of [
    { time: 9.9, x: 0, y: 0 },
    { time: 15, x: 0, y: 0 },
    { time: 12, x: -1, y: 0 },
    { time: 12, x: 1600, y: 0 },
    { time: 12, x: 0, y: 900 },
    { time: Number.NaN, x: 0, y: 0 },
  ]) {
    assert.throws(() => mapping.mapClick(event, clip, frame), RangeError);
  }
  assert.throws(() => mapping.mapClick({ time: 12, x: 1, y: 1 }, { ...clip, speed: 0 }, frame), RangeError);
  assert.throws(() => mapping.mapClick({ time: 12, x: 1, y: 1 }, clip, { ...frame, height: 600 }), RangeError);
});
