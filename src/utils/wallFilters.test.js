import test from "node:test";
import assert from "node:assert/strict";
import { readWallFilters, writeWallFilters, mergeWallPages, toggleWallFilter } from "./wallFilters.js";
import { DEFAULT_WALL_FILTERS } from "../data/wallFilters.js";

test("filter URLs roundtrip combined selections and keep unrelated state", () => {
  const filters = { type: "looking_for", topic: "services", rightNow: true, scope: "nearby", sort: "popular", location: "Dubai", near: "Dubai" };
  const params = writeWallFilters(new URLSearchParams("filter=travel&city=Paris&compose=note&q=plumber"), filters);
  assert.deepEqual(readWallFilters(params), filters);
  assert.equal(params.get("compose"), "note");
  assert.equal(params.get("q"), "plumber");
  assert.equal(params.has("filter"), false);
  assert.equal(params.has("city"), false);
});
test("reset removes active filter URL state", () => {
  const params = writeWallFilters(new URLSearchParams("type=offering&topic=work&scope=city&location=Dubai&sort=popular&near=Dubai"), DEFAULT_WALL_FILTERS);
  assert.equal(params.toString(), "");
  assert.deepEqual(readWallFilters(params), DEFAULT_WALL_FILTERS);
});
test("location links and invalid option values are handled safely", () => {
  assert.equal(readWallFilters(new URLSearchParams("city=Paris")).scope, "custom");
  assert.equal(readWallFilters(new URLSearchParams("sort=invalid&type=invalid&topic=invalid")).sort, "popular");
});
test("page merging preserves server popularity order and replaces duplicates", () => {
  const posts = mergeWallPages([{ id: "old", text: "popular" }, { id: "new", text: "recent" }], [{ id: "new", text: "updated" }, { id: "share-old" }]);
  assert.deepEqual(posts.map((post) => post.id), ["old", "new", "share-old"]);
  assert.equal(posts[1].text, "updated");
});

test("Right now, post type and topic toggle independently with legacy URL support", () => {
  let filters = toggleWallFilter(DEFAULT_WALL_FILTERS, "right_now", "type");
  filters = toggleWallFilter(filters, "need_help", "type");
  filters = toggleWallFilter(filters, "meet_people", "topic");
  assert.deepEqual([filters.rightNow, filters.type, filters.topic], [true, "need_help", "meet_people"]);
  filters = toggleWallFilter(filters, "question", "type");
  assert.deepEqual([filters.rightNow, filters.type, filters.topic], [true, "need_help,question", "meet_people"]);
  filters = toggleWallFilter(filters, "right_now", "type");
  assert.deepEqual([filters.rightNow, filters.type, filters.topic], [false, "need_help,question", "meet_people"]);
  assert.equal(readWallFilters(new URLSearchParams("type=right_now")).rightNow, true);
  assert.equal(readWallFilters(new URLSearchParams("type=right_now")).type, "all");
});

test("multi selections roundtrip and deselect without changing other switches", () => {
  let filters = readWallFilters(new URLSearchParams("type=need_help,question&topic=meet_people,food&rightNow=true"));
  filters = toggleWallFilter(filters, "need_help", "type");
  assert.equal(filters.type, "question");
  assert.equal(filters.topic, "meet_people,food");
  assert.equal(filters.rightNow, true);
  filters = toggleWallFilter(filters, "meet_people", "topic");
  assert.equal(filters.topic, "food");
  assert.deepEqual(readWallFilters(writeWallFilters(new URLSearchParams(), filters)), filters);
  assert.equal(readWallFilters(new URLSearchParams("type=bad,question,question&topic=bad,food")).type, "question");
});
