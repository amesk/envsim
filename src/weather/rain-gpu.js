/**
 * World-space rain rendered as GPU line primitives.
 * Coordinates use Cloudscape's kilometre world units.
 */
export class RainGpu {
  constructor({ count = 2200, seed = 0x51f15e } = {}) {
    this.count = count;
    this.seed = seed >>> 0;
    this.state = this.seed;
    this.particles = Array.from({ length: count }, () => null);
    this.program = null;
    this.buffer = null;
    this.locations = null;
    this.dropLength = 0.00055; // 0.55 m visual streak, in Cloudscape's kilometre units
    this.fallSpeed = 7; // representative terminal velocity, m/s
  }

  random() {
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 0x100000000;
  }

  spawn(camera, p, sourceAltitude, distribute = false) {
    p.x = camera[0] + (this.random() - 0.5) * 0.11;
    // Seed a nearby visible curtain, then replenish particles at the cloud base.
    const visibleDepth = Math.min(0.11, Math.max(0, sourceAltitude - camera[1]));
    p.y = distribute
      ? camera[1] + this.random() * visibleDepth
      : sourceAltitude;
    p.z = camera[2] + (this.random() - 0.5) * 0.11;
  }

  update(dt, weather, camera, cloudBottom = camera?.[1] + 0.009, cloudTop = cloudBottom) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError("dt must be non-negative");
    if (!camera || camera.length !== 3 || !camera.every(Number.isFinite)) {
      throw new TypeError("camera must be a finite 3D position");
    }
    if (!Number.isFinite(cloudBottom) || !Number.isFinite(cloudTop) || cloudTop < cloudBottom) {
      throw new TypeError("cloud altitude bounds must be finite and ordered");
    }
    if (camera[1] >= cloudTop) {
      this.activeCount = 0;
      this.particles.fill(null);
      return;
    }
    const sourceAltitude = camera[1] < cloudBottom ? cloudBottom : cloudTop;
    const intensity = clamp(weather.intensity, 0, 1);
    const wind = clamp(weather.windSpeed, 0, 80) * 0.001;
    const direction = (Number.isFinite(weather.windDirection) ? weather.windDirection : 0) * Math.PI / 180;
    const vx = Math.sin(direction) * wind;
    const vz = Math.cos(direction) * wind;
    const vy = -this.fallSpeed * 0.001; // m/s -> km/s; independent of rain intensity

    for (let i = 0; i < this.count; i++) {
      let p = this.particles[i];
      if (!p) {
        p = this.particles[i] = {};
        this.spawn(camera, p, sourceAltitude, true);
      }
      p.x += vx * dt;
      p.y += vy * dt;
      p.z += vz * dt;
      const dx = p.x - camera[0], dz = p.z - camera[2];
      if (p.y < camera[1] - 0.002 || dx * dx + dz * dz > 0.004) this.spawn(camera, p, sourceAltitude);
    }
    this.activeCount = Math.round(this.count * intensity);
  }

  ensureProgram(gl) {
    if (this.program) return;
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error("Rain shader compilation failed: " + message);
      }
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, `#version 300 es
      precision highp float;
      layout(location=0) in vec3 aPosition;
      uniform mat4 uViewProjection;
      uniform vec3 uCameraPosition;
      uniform float uDropLength;
      uniform vec2 uWind;
      out float vDistance;
      void main() {
        vec3 p = aPosition;
        if (gl_VertexID % 2 == 1) { p.y -= uDropLength; p.x += (uWind.x / 7.0) * uDropLength; p.z += (uWind.y / 7.0) * uDropLength; }
        vDistance = length(p - uCameraPosition);
        gl_Position = uViewProjection * vec4(p, 1.0);
      }`);
    const fs = compile(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      precision highp sampler2D;
      uniform sampler2D uSceneDepth;
      uniform float uOpacity;
      uniform float uSunDirectionY;
      uniform float uSunlight;
      uniform float uAmbient;
      in float vDistance;
      out vec4 outColor;
      void main() {
        ivec2 pixel = ivec2(gl_FragCoord.xy);
        float sceneDistance = texelFetch(uSceneDepth, pixel, 0).r;
        if (sceneDistance + 0.0008 < vDistance) discard;
        float daylight = smoothstep(-0.06, 0.22, uSunDirectionY);
        float goldenHour = exp(-pow((uSunDirectionY - 0.035) / 0.11, 2.0));
        vec3 nightColor = vec3(0.30, 0.38, 0.52);
        vec3 dayColor = vec3(0.68, 0.79, 0.88);
        vec3 warmColor = vec3(0.96, 0.65, 0.43);
        vec3 rainColor = mix(nightColor, dayColor, daylight);
        rainColor = mix(rainColor, warmColor, goldenHour * 0.68);
        float ambientFill = clamp(uAmbient / 2.0, 0.0, 1.0);
        float sunEnergy = clamp(uSunlight / 2.0, 0.0, 1.5);
        float illumination = 0.10 + ambientFill * 0.12 + daylight * (0.25 + sunEnergy * 0.55);
        outColor = vec4(rainColor, uOpacity * illumination);
      }`);
    this.program = gl.createProgram();
    gl.attachShader(this.program, vs);
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error("Rain program link failed: " + gl.getProgramInfoLog(this.program));
    }
    this.buffer = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.count * 2 * 3 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindVertexArray(null);
    this.locations = {
      viewProjection: gl.getUniformLocation(this.program, "uViewProjection"),
      cameraPosition: gl.getUniformLocation(this.program, "uCameraPosition"),
      dropLength: gl.getUniformLocation(this.program, "uDropLength"),
      wind: gl.getUniformLocation(this.program, "uWind"),
      sceneDepth: gl.getUniformLocation(this.program, "uSceneDepth"),
      opacity: gl.getUniformLocation(this.program, "uOpacity"),
      sunDirectionY: gl.getUniformLocation(this.program, "uSunDirectionY"),
      sunlight: gl.getUniformLocation(this.program, "uSunlight"),
      ambient: gl.getUniformLocation(this.program, "uAmbient"),
    };
  }

  render(context, weather) {
    const { gl, viewProjection, sceneDepth, targetFramebuffer, width, height, cameraPosition } = context || {};
    if (!gl || !viewProjection || !sceneDepth || !targetFramebuffer || !cameraPosition || !this.activeCount) return;
    this.ensureProgram(gl);
    const vertices = new Float32Array(this.activeCount * 6);
    for (let i = 0; i < this.activeCount; i++) {
      const p = this.particles[i], o = i * 6;
      vertices[o] = p.x; vertices[o + 1] = p.y; vertices[o + 2] = p.z;
      vertices[o + 3] = p.x; vertices[o + 4] = p.y; vertices[o + 5] = p.z;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.locations.viewProjection, false, viewProjection);
    gl.uniform3fv(this.locations.cameraPosition, cameraPosition);
    gl.uniform1f(this.locations.dropLength, this.dropLength);
    const angle = (weather.windDirection || 0) * Math.PI / 180;
    const wind = clamp(weather.windSpeed, 0, 80);
    gl.uniform2f(this.locations.wind, Math.sin(angle) * wind, Math.cos(angle) * wind);
    gl.uniform1f(this.locations.sunDirectionY, clamp(context.sunDirection?.[1], -1, 1));
    gl.uniform1f(this.locations.sunlight, clamp(context.sunlight, 0, 3));
    gl.uniform1f(this.locations.ambient, clamp(context.ambient, 0, 2));
    gl.uniform1f(this.locations.opacity, 0.18 + clamp(weather.intensity, 0, 1) * 0.28);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneDepth);
    gl.uniform1i(this.locations.sceneDepth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, targetFramebuffer);
    gl.bindVertexArray(this.vao);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.lineWidth(1);
    gl.drawArrays(gl.LINES, 0, this.activeCount * 2);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
}
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}
