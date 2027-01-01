// Preserve every sampled pointer movement when the browser coalesces touch events.
export function readPointerDelta(event, previous) {
  const end = { x: Number(event?.clientX), y: Number(event?.clientY) };
  if (!Number.isFinite(end.x) || !Number.isFinite(end.y) ||
      !Number.isFinite(previous?.x) || !Number.isFinite(previous?.y)) {
    return { dx: 0, dy: 0, last: end };
  }
  let x = previous.x, y = previous.y, dx = 0, dy = 0;
  let samples = [];
  try {
    const coalesced = event.getCoalescedEvents?.();
    if (Array.isArray(coalesced)) samples = coalesced;
  } catch {}
  if (!samples.length) samples = [event];
  for (const sample of samples) {
    const sx = Number(sample?.clientX), sy = Number(sample?.clientY);
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;
    dx += sx - x;
    dy += sy - y;
    x = sx;
    y = sy;
  }
  // Some implementations omit the parent event from the coalesced list.
  dx += end.x - x;
  dy += end.y - y;
  return { dx, dy, last: end };
}
