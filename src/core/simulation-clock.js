/**
 * Simulation clock independent of rendering frame rate.
 *
 * Real time is supplied by the caller; simulation time advances only when
 * the clock is running. A fixed-size step can be requested while paused.
 */
export class SimulationClock {
  constructor({ time = 0, timeScale = 1, maxDelta = 0.1, paused = false } = {}) {
    this._assertFiniteNonNegative(time, "time");
    this._assertFiniteNonNegative(timeScale, "timeScale");
    if (!Number.isFinite(maxDelta) || maxDelta <= 0) {
      throw new RangeError("maxDelta must be a finite number greater than zero");
    }

    this.time = time;
    this.timeScale = timeScale;
    this.maxDelta = maxDelta;
    this.paused = Boolean(paused);
  }

  _assertFiniteNonNegative(value, name) {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`${name} must be a finite non-negative number`);
    }
  }

  setTimeScale(value) {
    this._assertFiniteNonNegative(value, "timeScale");
    this.timeScale = value;
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  toggle() {
    this.paused = !this.paused;
    return this.paused;
  }

  /** Advance by wall-clock seconds; large frame stalls are capped. */
  tick(realDelta) {
    this._assertFiniteNonNegative(realDelta, "realDelta");
    const delta = this.paused
      ? 0
      : Math.min(realDelta, this.maxDelta) * this.timeScale;
    this.time += delta;
    return delta;
  }

  /** Advance simulation time explicitly, typically from a paused UI. */
  step(simulationDelta = 1 / 60) {
    this._assertFiniteNonNegative(simulationDelta, "simulationDelta");
    this.time += simulationDelta;
    return simulationDelta;
  }

  reset(time = 0) {
    this._assertFiniteNonNegative(time, "time");
    this.time = time;
  }
}
