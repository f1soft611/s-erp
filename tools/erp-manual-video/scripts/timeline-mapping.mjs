export function mapClick(event, clip, frame) {
  const values = [
    event?.time, event?.x, event?.y,
    clip?.sourceStart, clip?.sourceEnd, clip?.outputStart, clip?.speed,
    frame?.viewportWidth, frame?.viewportHeight, frame?.left, frame?.top, frame?.width, frame?.height,
  ];
  if (
    !values.every(Number.isFinite)
    || clip.sourceStart < 0 || clip.sourceEnd <= clip.sourceStart || clip.outputStart < 0 || clip.speed <= 0
    || event.time < clip.sourceStart || event.time >= clip.sourceEnd
    || frame.viewportWidth <= 0 || frame.viewportHeight <= 0 || frame.width <= 0 || frame.height <= 0
    || event.x < 0 || event.x >= frame.viewportWidth || event.y < 0 || event.y >= frame.viewportHeight
    || Math.abs(frame.width / frame.viewportWidth - frame.height / frame.viewportHeight) > 1e-6
  ) {
    throw new RangeError('Click, clip or uncropped footage rectangle is invalid');
  }
  return {
    time: clip.outputStart + (event.time - clip.sourceStart) / clip.speed,
    x: frame.left + event.x * frame.width / frame.viewportWidth,
    y: frame.top + event.y * frame.height / frame.viewportHeight,
  };
}
