export function coverGeometry(width, height, frameWidth, position) {
  const frameHeight = frameWidth * 9 / 16, scale = Math.max(1, Math.min(4, position.scale));
  const fit = Math.max(frameWidth / width, frameHeight / height) * scale;
  const w = width * fit, h = height * fit;
  const x = Math.max(-(w - frameWidth) / 2, Math.min((w - frameWidth) / 2, position.x));
  const y = Math.max(-(h - frameHeight) / 2, Math.min((h - frameHeight) / 2, position.y));
  return { width: w, height: h, position: { x, y, scale }, crop: { x: Math.max(0, ((w - frameWidth) / 2 - x) / w), y: Math.max(0, ((h - frameHeight) / 2 - y) / h), width: Math.min(1, frameWidth / w), height: Math.min(1, frameHeight / h) } };
}
export function coverPoint(points) {
  const [a, b] = points;
  return { count: Math.min(points.length, 2), x: b ? (a.x + b.x) / 2 : a?.x || 0, y: b ? (a.y + b.y) / 2 : a?.y || 0, distance: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 };
}
export function moveCover(position, start, next, center) {
  const scale = Math.max(1, Math.min(4, position.scale * (start.distance && next.distance ? next.distance / start.distance : 1)));
  const ratio = scale / position.scale;
  return { scale, x: next.x - center.x - (start.x - center.x - position.x) * ratio, y: next.y - center.y - (start.y - center.y - position.y) * ratio };
}
