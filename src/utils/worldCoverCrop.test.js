import test from "node:test";
import assert from "node:assert/strict";
import { coverGeometry, coverPoint, moveCover } from "./worldCoverCrop.js";

test("web image and video crops stay inside the source and preserve 16:9", () => {
  for (const [width, height] of [[1920, 1080], [1080, 1920], [960, 764]]) for (const scale of [1, 2, 4]) {
    const { crop } = coverGeometry(width, height, 560, { x: 9999, y: -9999, scale });
    assert.ok(crop.x >= 0 && crop.y >= 0 && crop.x + crop.width <= 1.000001 && crop.y + crop.height <= 1.000001);
    assert.ok(Math.abs(width * crop.width / (height * crop.height) - 16 / 9) < 1e-10);
  }
});

test("web pinch and wheel zoom preserve the point under the pointer", () => {
  const position = { x: 10, y: 20, scale: 1.5 }, center = { x: 300, y: 200 };
  const start = coverPoint([{ x: 320, y: 160 }, { x: 420, y: 160 }]);
  const next = coverPoint([{ x: 300, y: 160 }, { x: 440, y: 160 }]);
  const moved = moveCover(position, start, next, center);
  assert.ok(Math.abs((start.x - center.x - position.x) / position.scale - (next.x - center.x - moved.x) / moved.scale) < 1e-10);
  assert.ok(Math.abs((start.y - center.y - position.y) / position.scale - (next.y - center.y - moved.y) / moved.scale) < 1e-10);
});
