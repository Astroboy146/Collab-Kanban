import { test } from "node:test";
import assert from "node:assert/strict";
import { positionBetween } from "../src/position.js";

test("inserts between two neighbours by averaging", () => {
  assert.equal(positionBetween(1, 2), 1.5);
  assert.equal(positionBetween(1.5, 2), 1.75);
});

test("inserts at the start", () => {
  assert.equal(positionBetween(null, 2), 1);
});

test("inserts at the end", () => {
  assert.equal(positionBetween(3, null), 4);
});

test("first item in an empty list", () => {
  assert.equal(positionBetween(null, null), 1);
});

test("repeated midpoint inserts stay strictly ordered", () => {
  let lo = 1;
  const hi = 2;
  let prev = lo;
  for (let i = 0; i < 10; i++) {
    const p = positionBetween(lo, hi);
    assert.ok(p > lo && p < hi, `expected ${lo} < ${p} < ${hi}`);
    assert.ok(p > prev || i === 0);
    lo = p;
  }
});
