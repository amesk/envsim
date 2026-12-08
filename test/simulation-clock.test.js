import test from "node:test";
import assert from "node:assert/strict";
import { SimulationClock } from "../src/core/simulation-clock.js";

test("advances simulation time using scaled real time", () => {
  const clock = new SimulationClock({ timeScale: 4 });
  assert.equal(clock.tick(0.05), 0.2);
  assert.equal(clock.time, 0.2);
});

test("pause freezes tick but explicit step still advances", () => {
  const clock = new SimulationClock({ paused: true });
  assert.equal(clock.tick(1), 0);
  assert.equal(clock.step(0.25), 0.25);
  assert.equal(clock.time, 0.25);
});

test("caps large real-time stalls", () => {
  const clock = new SimulationClock({ maxDelta: 0.1 });
  assert.equal(clock.tick(2), 0.1);
  assert.equal(clock.time, 0.1);
});

test("supports reset and time-scale changes", () => {
  const clock = new SimulationClock();
  clock.setTimeScale(10);
  clock.tick(0.02);
  clock.reset(5);
  assert.equal(clock.time, 5);
});

test("rejects invalid time values", () => {
  const clock = new SimulationClock();
  assert.throws(() => clock.tick(-1), RangeError);
  assert.throws(() => clock.setTimeScale(Infinity), RangeError);
  assert.throws(() => clock.step(NaN), RangeError);
});
