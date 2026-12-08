/**
 * Deterministic thunderstorm event model.
 * Time and delays are simulation seconds; lightning is visual, thunder is queued
 * using a distance / speed-of-sound approximation.
 */
export class Thunderstorm {
  constructor({ seed = 0x7a11d3, minInterval = 5, maxInterval = 13 } = {}) {
    this.state = seed >>> 0;
    this.minInterval = minInterval;
    this.maxInterval = maxInterval;
    this.enabled = false;
    this.elapsed = 0;
    this.nextStrike = this.randomRange(minInterval, maxInterval);
    this.flash = 0;
    this.flashAge = 0;
    this.pendingThunder = [];
    this.lastStrike = null;
    this.bolt = null;
  }

  random() {
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 0x100000000;
  }

  randomRange(a, b) { return a + this.random() * (b - a); }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.flash = 0;
      this.flashAge = 0;
      this.pendingThunder.length = 0;
      this.bolt = null;
    }
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError("dt must be non-negative");
    if (!this.enabled) return { flash: 0, thunder: [], bolt: null };

    this.elapsed += dt;
    this.flash = 0;
    this.flashAge += dt;
    if (this.elapsed >= this.nextStrike) {
      this.elapsed = 0;
      this.flashAge = 0;
      const distanceKm = this.randomRange(0.8, 8.0);
      const intensity = this.randomRange(0.55, 1.0);
      this.flash = intensity;
      this.lastStrike = { distanceKm, intensity };\n      const x = this.randomRange(0.28, 0.72);\n      let px = x;\n      this.bolt = Array.from({ length: 10 }, (_, i) => {\n        const y = 0.04 + i * 0.085;\n        px += this.randomRange(-0.055, 0.055);\n        return [Math.max(0.05, Math.min(0.95, px)), y];\n      });
      this.pendingThunder.push({ delay: distanceKm * 1000 / 343, intensity, distanceKm });
      this.nextStrike = this.randomRange(this.minInterval, this.maxInterval);
    }

    // A short multi-pulse flash, with a rapid main stroke and weaker return stroke.
    if (this.flashAge < 0.055) this.flash = Math.max(this.flash, this.lastStrike?.intensity ?? 0);
    else if (this.flashAge < 0.11) this.flash = Math.max(this.flash, (this.lastStrike?.intensity ?? 0) * 0.12);
    else if (this.flashAge < 0.16) this.flash = Math.max(this.flash, (this.lastStrike?.intensity ?? 0) * 0.48);
    else if (this.flashAge < 0.24) this.flash = Math.max(this.flash, (this.lastStrike?.intensity ?? 0) * 0.06);
    else this.flash = 0;

    const thunder = [];
    this.pendingThunder = this.pendingThunder.filter(event => {
      event.delay -= dt;
      if (event.delay <= 0) { thunder.push(event); return false; }
      return true;
    });
    return { flash: this.flash, thunder, bolt: this.bolt };
  }
}
