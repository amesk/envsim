/** Camera-relative screen-space rain prototype; not a fluid simulation. */
export class RainField {
  constructor({ seed = 0x51f15e, density = 180, maxDrops = 2400 } = {}) {
    this.seed = seed >>> 0; this.state = this.seed;
    this.density = density; this.maxDrops = maxDrops; this.drops = [];
  }
  random() {
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 0x100000000;
  }
  update(dt, weather) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError("dt must be non-negative");
    const intensity = clamp(weather.intensity, 0, 1);
    const visibility = clamp(weather.visibility, 0.05, 1);
    const target = Math.round(this.density * intensity * (0.45 + visibility * 0.55));
    const spawn = Math.min(this.maxDrops - this.drops.length,
      Math.ceil(Math.max(0, target - this.drops.length) * dt * 2.5));
    for (let i = 0; i < spawn; i++) this.drops.push({
      x: this.random(), y: this.random() * 1.15 - 0.15,
      length: 0.009 + this.random() * 0.018,
      speed: 0.75 + this.random() * 0.65,
    });
    const wind = clamp(weather.windSpeed, 0, 80) / 80;
    const direction = (Number.isFinite(weather.windDirection) ? weather.windDirection : 0) * Math.PI / 180;
    const dx = Math.sin(direction) * wind * 0.9 + 0.08;
    const dy = 1.8 + Math.cos(direction) * wind * 0.22;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.x += dx * dt * d.speed; d.y += dy * dt * d.speed;
      if (d.y > 1.1 || d.x < -0.2 || d.x > 1.2) {
        this.drops[i] = this.drops[this.drops.length - 1]; this.drops.pop();
      }
    }
    while (this.drops.length > target) this.drops.pop();
  }
  render(ctx, width, height, weather) {
    const intensity = clamp(weather.intensity, 0, 1);
    const visibility = clamp(weather.visibility, 0.05, 1);
    ctx.clearRect(0, 0, width, height);
    if (visibility < 0.999) {
      ctx.fillStyle = `rgba(155,174,190,${(1 - visibility) * 0.42})`;
      ctx.fillRect(0, 0, width, height);
    }
    if (!intensity || !this.drops.length) return;
    const wind = clamp(weather.windSpeed, 0, 80) / 80;
    const slant = Math.sin((weather.windDirection || 0) * Math.PI / 180) * wind;
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(205,222,238,${0.12 + intensity * 0.28})`;
    ctx.beginPath();
    for (const d of this.drops) {
      const x = d.x * width, y = d.y * height, len = d.length * height * (0.65 + intensity * 0.8);
      ctx.moveTo(x, y); ctx.lineTo(x + slant * len * 0.8, y + len);
    }
    ctx.stroke();
  }
}
function clamp(v, min, max) { return Math.min(max, Math.max(min, Number.isFinite(v) ? v : min)); }
