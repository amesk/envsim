import test from "node:test";
import assert from "node:assert/strict";
import { RainField } from "../src/weather/rain-field.js";

const clearWeather = { intensity: 0, windSpeed: 0, windDirection: 0, visibility: 1 };

test("rain field is deterministic for a fixed seed", () => {
  const a = new RainField({ seed: 123 }), b = new RainField({ seed: 123 });
  const weather = { ...clearWeather, intensity: 1 };
  a.update(0.5, weather); b.update(0.5, weather);
  assert.deepEqual(a.drops, b.drops);
});

test("rain intensity controls particle population", () => {
  const rain = new RainField();
  rain.update(1, { ...clearWeather, intensity: 1 });
  assert.ok(rain.drops.length > 0);
  rain.update(0, clearWeather);
  assert.equal(rain.drops.length, 0);
});

test("wind changes particle trajectories", () => {
  const a = new RainField({ seed: 7 }), b = new RainField({ seed: 7 });
  const calm = { ...clearWeather, intensity: 1 };
  const windy = { ...calm, windSpeed: 80, windDirection: 90 };
  a.update(0.1, calm); b.update(0.1, windy);
  assert.notDeepEqual(a.drops, b.drops);
});

test("rejects negative time steps", () => {
  assert.throws(() => new RainField().update(-0.1, clearWeather), RangeError);
});
