import test from "node:test";
import assert from "node:assert/strict";
import { RainGpu } from "../src/weather/rain-gpu.js";

const camera = [0, 1, 0];
const weather = (overrides = {}) => ({
  intensity: 1, windSpeed: 10, windDirection: 90, visibility: 1, ...overrides,
});

test("GPU rain particles are deterministic for a fixed seed", () => {
  const a = new RainGpu({ count: 32, seed: 7 });
  const b = new RainGpu({ count: 32, seed: 7 });
  a.update(0, weather(), camera);
  b.update(0, weather(), camera);
  assert.deepEqual(a.particles, b.particles);
});

test("active particle count follows rain intensity", () => {
  const rain = new RainGpu({ count: 100 });
  rain.update(0, weather({ intensity: 0.35 }), camera);
  assert.equal(rain.activeCount, 35);
});

test("wind advects world-space particles", () => {
  const rain = new RainGpu({ count: 12, seed: 19 });
  rain.update(0, weather(), camera);
  const before = rain.particles.map(p => p.x);
  rain.update(1, weather({ windSpeed: 20, windDirection: 90 }), camera);
  assert.ok(rain.particles.some((p, i) => p.x > before[i]));
});

test("invalid time deltas are rejected", () => {
  const rain = new RainGpu();
  assert.throws(() => rain.update(-0.1, weather(), camera), /dt must be non-negative/);
});

test("rain streaks use a metre-scale length", () => {
  const rain = new RainGpu();
  assert.equal(rain.dropLength, 0.00055);
});

test("fall speed is physical-scale and independent of rain intensity", () => {
  const light = new RainGpu({ count: 8, seed: 23 });
  const heavy = new RainGpu({ count: 8, seed: 23 });
  light.update(0, weather({ intensity: 0.1 }), camera);
  heavy.update(0, weather({ intensity: 1 }), camera);
  const initialY = light.particles[0].y;
  light.update(0.5, weather({ intensity: 0.1 }), camera);
  heavy.update(0.5, weather({ intensity: 1 }), camera);
  assert.deepEqual(light.particles, heavy.particles);
  assert.ok(Math.abs((initialY - light.particles[0].y) - 0.0035) < 1e-9);
});


test("rain is absent when the camera is above the cloud layer", () => {
  const rain = new RainGpu({ count: 24, seed: 31 });
  rain.update(0, weather(), [0, 12, 0], 1.5, 4.4);
  assert.equal(rain.activeCount, 0);
  assert.ok(rain.particles.every(p => p === null));
});

test("rain particles are reset after leaving the cloud layer above", () => {
  const rain = new RainGpu({ count: 24, seed: 41 });
  rain.update(0, weather(), [0, 1, 0], 1.5, 4.4);
  rain.update(0, weather(), [0, 12, 0], 4.4);
  rain.update(0, weather(), [0, 1, 0], 4.4);
  assert.ok(rain.particles.every(p => p.y >= 1 && p.y <= 4.4));
});



test("rain remains visible below the cloud layer", () => {
  const rain = new RainGpu({ count: 100, seed: 53 });
  const observer = [0, 0.1, 0];
  rain.update(0, weather(), observer, 4.4);
  assert.equal(rain.activeCount, 100);
  assert.ok(rain.particles.every(p => p.y >= observer[1] + 0.003 && p.y <= observer[1] + 0.009));
});

test("rain is suppressed above the cloud layer and resumes below it", () => {
  const rain = new RainGpu({ count: 24, seed: 61 });
  rain.update(0, weather(), [0, 12, 0], 4.4);
  assert.equal(rain.activeCount, 0);
  assert.ok(rain.particles.every(p => p === null));
  rain.update(0, weather(), [0, 1, 0], 4.4);
  assert.equal(rain.activeCount, 24);
  assert.ok(rain.particles.every(p => p.y >= 1.003 && p.y <= 1.009));
});
