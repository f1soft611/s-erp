import test from 'node:test';
import assert from 'node:assert/strict';

const composition = await import('../scripts/compose.mjs').catch(() => ({}));
const makeScenario = () => ({
  title: '작업표준서 등록',
  viewport: { width: 1920, height: 1080 },
  shots: [{
    source: 'media/capture.webm',
    sourceStart: 10,
    sourceEnd: 16,
    speed: 2,
    title: '배합비 입력',
    caption: '원료와 투입순서를 입력합니다.',
    clicks: [{ time: 12, x: 960, y: 540 }],
  }],
});

test('creates a timed composition with the recorded click and caption', () => {
  assert.equal(typeof composition.compose, 'function');
  const html = composition.compose(makeScenario());
  assert.match(html, /data-duration="3"/);
  assert.match(html, /src="media\/capture\.webm"/);
  assert.match(html, /data-from="10"/);
  assert.match(html, /data-rate="2"/);
  assert.match(html, /data-start="1"/);
  assert.match(html, /배합비 입력/);
  assert.match(html, /원료와 투입순서를 입력합니다/);
});

test('rejects invalid click times and non-local recording paths', () => {
  assert.equal(typeof composition.compose, 'function');
  const invalidClick = makeScenario();
  invalidClick.shots[0].clicks[0].time = 17;
  assert.throws(() => composition.compose(invalidClick), RangeError);
  const remote = makeScenario();
  remote.shots[0].source = 'https://example.invalid/video.mp4';
  assert.throws(() => composition.compose(remote), RangeError);
});

test('escapes captions and rejects empty shot lists', () => {
  assert.equal(typeof composition.compose, 'function');
  const input = makeScenario();
  input.shots[0].caption = '<script>alert(1)</script>';
  assert.doesNotMatch(composition.compose(input), /<script>alert/);
  assert.throws(() => composition.compose({ ...input, shots: [] }), RangeError);
});

test('highlights a recorded element during its source-time interval', () => {
  const input = makeScenario();
  input.shots[0].highlights = [{ start: 11, end: 14, x: 320, y: 180, width: 640, height: 360 }];
  const html = composition.compose(input);
  assert.match(html, /class="highlight"[^>]*left:200px;top:112.5px;width:400px;height:225px/);
  assert.match(html, /class="highlight"[^>]*data-start="0.5"[^>]*data-duration="1.5"/);
  input.shots[0].highlights[0].width = 1800;
  assert.throws(() => composition.compose(input), RangeError);
});

test('places subsequent shots after earlier edited durations', () => {
  const input = makeScenario();
  input.shots.push({ ...input.shots[0], title: '공정 선택', sourceStart: 20, sourceEnd: 24, speed: 1, clicks: [] });
  const html = composition.compose(input);
  assert.match(html, /data-duration="7"/);
  assert.match(html, /class="shot" data-start="3" data-duration="4"/);
});

test('draws a timed arrow between recorded viewport points', () => {
  const input = makeScenario();
  input.shots[0].arrows = [{ start: 11, end: 14, x1: 320, y1: 180, x2: 960, y2: 540 }];
  const html = composition.compose(input);
  assert.match(html, /class="arrow"[^>]*data-start="0.5"[^>]*data-duration="1.5"/);
  assert.match(html, /x1="200" y1="112.5" x2="600" y2="337.5"/);
  input.shots[0].arrows[0].x2 = 2000;
  assert.throws(() => composition.compose(input), RangeError);
});
