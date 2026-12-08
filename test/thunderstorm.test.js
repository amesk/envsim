import test from "node:test";
import assert from "node:assert/strict";
import { Thunderstorm } from "../src/weather/thunderstorm.js";

test("disabled storm produces no lightning or thunder", () => {
  const storm = new Thunderstorm();
  assert.deepEqual(storm.update(30), { flash: 0, thunder: [], bolt: null, center: null, radius: 0, strength: 0, windDirection: [0, 1] });
});

test("storm strikes deterministically and queues delayed thunder", () => {
  const a = new Thunderstorm({ seed: 42, minInterval: 1, maxInterval: 1 });
  const b = new Thunderstorm({ seed: 42, minInterval: 1, maxInterval: 1 });
  a.setEnabled(true); b.setEnabled(true);
  const x = a.update(1), y = b.update(1);
  assert.deepEqual(x, y);
  assert.ok(x.flash > 0);
  assert.ok(x.bolt && Array.isArray(x.bolt.segments) && x.bolt.segments.length >= 20);
  assert.ok(x.bolt.segments.some(([a, b]) => a[1] !== b[1]));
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

test("storm cell initializes at the camera and drifts with the wind", () => {
  const storm = new Thunderstorm({ minInterval: 100, maxInterval: 100 });
  storm.setEnabled(true);
  const frame = storm.update(10, {
    cameraPosition: [12, 4, -7],
    windSpeed: 10,
    windDirection: 90,
  });
  assert.ok(frame.center[0] > 12);
  assert.equal(frame.center[1], -7);
  assert.ok(frame.radius > 3.2);
  assert.ok(frame.strength > 0 && frame.strength < 1);
});

test("storm cell reaches mature size after its growth interval", () => {
  const storm = new Thunderstorm({ growthTime: 20, minInterval: 100, maxInterval: 100 });
  storm.setEnabled(true);
  const frame = storm.update(20, { cameraPosition: [0, 0, 0] });
  assert.equal(frame.strength, 1);
  assert.equal(frame.radius, 7.5);
});

test("disabling and re-enabling starts a fresh storm cell", () => {
  const storm = new Thunderstorm({ minInterval: 100, maxInterval: 100 });
  storm.setEnabled(true);
  storm.update(20, { cameraPosition: [5, 0, 8] });
  storm.setEnabled(false);
  assert.equal(storm.cellCenter, null);
  assert.equal(storm.cellStrength, 0);
  storm.setEnabled(true);
  const frame = storm.update(1, { cameraPosition: [-2, 0, 3] });
  assert.deepEqual(frame.center, [-2, 3]);
  assert.ok(frame.strength > 0);
});

test("lightning geometry is deterministic, branched and reaches below ground level", () => {
  const a = new Thunderstorm({ seed: 123, minInterval: 1, maxInterval: 1 });
  const b = new Thunderstorm({ seed: 123, minInterval: 1, maxInterval: 1 });
  a.setEnabled(true); b.setEnabled(true);
  const env = { cameraPosition: [0, 0, 0], cloudBottom: 2, cloudTop: 8 };
  const x = a.update(1, env);
  const y = b.update(1, env);
  assert.deepEqual(x.bolt, y.bolt);
  assert.ok(x.bolt.topPosition[1] >= 5.72 && x.bolt.topPosition[1] <= 7.52);
  const branchSegments = x.bolt.segments.filter(([, , weight]) => weight < 1);
  assert.ok(branchSegments.length >= 12);
  assert.ok(x.bolt.segments.some(([, end]) => end[1] <= -1.5));
  assert.ok(x.bolt.segments.every(([start, end]) =>
    [...start, ...end].every(Number.isFinite)
  ));
});
