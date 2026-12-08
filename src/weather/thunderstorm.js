/**
 * Deterministic moving thunderstorm cell and lightning event model.
 * World coordinates and radius use Cloudscape kilometres; wind is m/s.
 */
export class Thunderstorm {
  constructor({ seed = 0x7a11d3, minInterval = 5, maxInterval = 13, growthTime = 45 } = {}) {
    this.state = seed >>> 0;
    this.minInterval = minInterval;
    this.maxInterval = maxInterval;
    this.growthTime = growthTime;
    this.enabled = false;
    this.elapsed = 0;
    this.cellAge = 0;
    this.cellCenter = null;
    this.cellRadius = 3.2;
    this.cellStrength = 0;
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
    const next = Boolean(enabled);
    if (next && !this.enabled) {
      this.cellAge = 0;
      this.cellCenter = null;
      this.cellStrength = 0;
      this.cellRadius = 3.2;
      this.lastStrike = null;
      this.bolt = null;
      this.pendingThunder.length = 0;
      this.flash = 0;
      this.flashAge = 0;
      this.elapsed = 0;
      this.nextStrike = this.randomRange(this.minInterval, this.maxInterval);
    }
    this.enabled = next;
    if (!this.enabled) {
      this.flash = 0;
      this.flashAge = 0;
      this.pendingThunder.length = 0;
      this.bolt = null;
      this.lastStrike = null;
      this.cellCenter = null;
      this.cellStrength = 0;
      this.cellAge = 0;
    }
  }

  update(dt, environment = {}) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError("dt must be non-negative");
    if (!this.enabled) return { flash: 0, thunder: [], bolt: null, center: null, radius: 0, strength: 0, windDirection: [0, 1] };

    const camera = environment.cameraPosition;
    if (!this.cellCenter && camera && camera.length === 3 && camera.every(Number.isFinite)) {
      this.cellCenter = [camera[0], camera[2]];
    }
    const windSpeed = clamp(environment.windSpeed, 0, 80);
    const windAngle = (Number.isFinite(environment.windDirection) ? environment.windDirection : 0) * Math.PI / 180;
    const windDirection = [Math.sin(windAngle), Math.cos(windAngle)];
    if (this.cellCenter) {
      // The cloud system drifts more slowly than near-surface wind.
      const drift = windSpeed * 0.00035 * dt;
      this.cellCenter[0] += windDirection[0] * drift;
      this.cellCenter[1] += windDirection[1] * drift;
    }

    this.cellAge += dt;
    const growth = smoothstep(0, Math.max(1, this.growthTime), this.cellAge);
    this.cellStrength = growth;
    this.cellRadius = 3.2 + 4.3 * growth;

    this.elapsed += dt;
    this.flash = 0;
    this.flashAge += dt;
    if (this.elapsed >= this.nextStrike) {
      this.elapsed = 0;
      this.flashAge = 0;
      const distanceKm = this.randomRange(0.8, 8.0);
      const intensity = this.randomRange(0.55, 1.0);
      this.flash = intensity;
      this.lastStrike = { distanceKm, intensity };
      const x = this.randomRange(0.28, 0.72);
      let px = x;
      this.bolt = Array.from({ length: 10 }, (_, i) => {
        const y = 0.04 + i * 0.085;
        px += this.randomRange(-0.055, 0.055);
        return [Math.max(0.05, Math.min(0.95, px)), y];
      });
      this.pendingThunder.push({ delay: distanceKm * 1000 / 343, intensity, distanceKm });
      this.nextStrike = this.randomRange(this.minInterval, this.maxInterval);
    }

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
    return {
      flash: this.flash, thunder, bolt: this.bolt,
      center: this.cellCenter ? [...this.cellCenter] : null,
      radius: this.cellRadius, strength: this.cellStrength, windDirection,
    };
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function smoothstep(edge0, edge1, value) {
  const x = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}
