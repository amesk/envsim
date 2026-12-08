import test from "node:test";
import assert from "node:assert/strict";
import { Thunderstorm } from "../src/weather/thunderstorm.js";

test("disabled storm produces no lightning or thunder", () => {
  const storm = new Thunderstorm();
  assert.deepEqual(storm.update(30), { flash: 0, thunder: [], bolt: null });
});

test("storm strikes deterministically and queues delayed thunder", () => {
  const a = new Thunderstorm({ seed: 42, minInterval: 1, maxInterval: 1 });
  const b = new Thunderstorm({ seed: 42, minInterval: 1, maxInterval: 1 });
  a.setEnabled(true); b.setEnabled(true);
  const x = a.update(1), y = b.update(1);
  assert.deepEqual(x, y);
  assert.ok(x.flash > 0);
  assert.ok(Array.isArray(x.bolt) && x.bolt.length >= 2);
  assert.equal(x.thunder.length, 0);
  assert.ok(a.pendingThunder[0].delay > 0);
});

test("thunder arrives after its distance-based sound delay", () => {
  const storm = new Thunderstorm({ seed: 7, minInterval: 1, maxInterval: 1 });
  storm.setEnabled(true);
  storm.update(1);
  storm.nextStrike = Number.MAX_SAFE_INTEGER;
  const delay = storm.pendingThunder[0].delay;
  const early = storm.update(delay / 2);
  assert.equal(early.thunder.length, 0);
  const late = storm.update(delay);
  assert.equal(late.thunder.length, 1);
});

test("disabling a storm clears pending thunder", () => {
  const storm = new Thunderstorm({ minInterval: 1, maxInterval: 1 });
  storm.setEnabled(true); storm.update(1);
  storm.setEnabled(false);
  assert.equal(storm.pendingThunder.length, 0);
  assert.equal(storm.update(10).flash, 0);
  assert.equal(storm.update(0).bolt, null);
});
