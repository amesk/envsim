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
    if (!this.cellCenter) {
      this.cellCenter = camera && camera.length === 3 && camera.every(Number.isFinite) ? [camera[0], camera[2]] : [0, 0];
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
      const intensity = this.randomRange(0.55, 1.0);
      this.flash = intensity;
      const angle = this.randomRange(0, Math.PI * 2);
      const radial = Math.sqrt(this.random()) * this.cellRadius * 0.62;
      const strikeX = this.cellCenter[0] + Math.cos(angle) * radial;
      const strikeZ = this.cellCenter[1] + Math.sin(angle) * radial;
      const cloudBottom = Number.isFinite(environment.cloudBottom) ? environment.cloudBottom : 1.5;
      const cloudTop = Number.isFinite(environment.cloudTop) ? environment.cloudTop : cloudBottom + 4.0;
      const cloudThickness = Math.max(0.5, cloudTop - cloudBottom);
      const topY = this.randomRange(cloudBottom + cloudThickness * 0.62, cloudTop - cloudThickness * 0.08);
      this.bolt = createLightningBolt(this, strikeX, strikeZ, topY);
      const cameraPosition = camera && camera.length === 3 ? camera : [this.cellCenter[0], 0, this.cellCenter[1]];
      const distanceKm = Math.hypot(cameraPosition[0] - strikeX, cameraPosition[1], cameraPosition[2] - strikeZ);
      this.lastStrike = { distanceKm, intensity, position: [strikeX, 0, strikeZ] };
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

function createLightningBolt(storm, x, z, topY) {
  const segments = [];
  const trunk = [[x, topY, z]];
  const steps = 18;
  let px = x, pz = z;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const spread = 0.025 * (1 - t) + 0.003;
    px += storm.randomRange(-spread, spread);
    pz += storm.randomRange(-spread, spread);
    trunk.push([px, topY * (1 - t) - 1.5 * t, pz]);
  }
  for (let i = 0; i < trunk.length - 1; i++) segments.push([trunk[i], trunk[i + 1], 1.0]);
  for (let b = 0; b < 3; b++) {
    const startIndex = 3 + Math.floor(storm.random() * 10);
    const start = trunk[startIndex];
    const branch = [start];
    let bx = start[0], bz = start[2];
    const sign = storm.random() < 0.5 ? -1 : 1;
    const count = 4 + Math.floor(storm.random() * 4);
    for (let j = 1; j <= count; j++) {
      const t = j / count;
      bx += sign * storm.randomRange(0.025, 0.075);
      bz += storm.randomRange(-0.035, 0.035);
      branch.push([bx, Math.max(-1.5, start[1] * (1 - t) - 1.5 * t), bz]);
    }
    for (let j = 0; j < branch.length - 1; j++) segments.push([branch[j], branch[j + 1], 0.48]);
  }
  return { segments, strikePosition: [x, 0, z], topPosition: [trunk[0][0], trunk[0][1], trunk[0][2]] };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function smoothstep(edge0, edge1, value) {
  const x = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}
