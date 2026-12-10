import test from "node:test";
import assert from "node:assert/strict";
import { adjustCoverTrim, trimTime } from "./videoCoverTrim.js";

test("web duration selector allows later and shorter clips from long videos", () => {
  assert.deepEqual(adjustCoverTrim(120, { start: 0, end: 30 }, "move", 60), { start: 60, end: 90 });
  assert.deepEqual(adjustCoverTrim(120, { start: 60, end: 90 }, "end", 80), { start: 60, end: 80 });
  assert.equal(trimTime(65.5), "1:05.5");
});
test("web segment handles cannot exceed source bounds or the 30-second limit", () => {
  for (const duration of [.2, 10, 90, 300]) for (const mode of ["start", "end", "move"]) for (const value of [-10, 0, 15, 70, 500]) {
    const trim = adjustCoverTrim(duration, { start: 0, end: Math.min(duration, 30) }, mode, value);
    assert.ok(trim.start >= 0 && trim.end <= duration && trim.end > trim.start && trim.end - trim.start <= 30.000001);
  }
});
