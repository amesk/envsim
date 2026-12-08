/**
 * Camera-projected world-space lightning ribbons.
 * Uses the Cloudscape scene-distance buffer to hide the channel behind terrain.
 */
export class LightningRenderer {
  constructor() {
    this.gl = null;
    this.program = null;
    this.vao = null;
    this.buffer = null;
    this.locations = null;
  }

  initialize(gl) {
    if (this.gl === gl && this.program) return;
    this.dispose();
    this.gl = gl;
    const vs = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aColor;
uniform mat4 uViewProjection;
out vec3 vWorld;
out vec3 vColor;
void main(){
  vWorld = aPosition;
  vColor = aColor;
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`;
    const fs = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vColor;
uniform sampler2D uSceneDepth;
uniform vec3 uCameraPosition;
uniform vec2 uResolution;
out vec4 outColor;
void main(){
  vec2 uv = gl_FragCoord.xy / uResolution;
  float sceneDistance = texture(uSceneDepth, uv).r;
  float boltDistance = length(vWorld - uCameraPosition);
  if (sceneDistance < 1e5 && boltDistance > sceneDistance + 0.035) discard;
  outColor = vec4(vColor, 1.0);
}`;
    const vertex = this.compile(gl.VERTEX_SHADER, vs);
    const fragment = this.compile(gl.FRAGMENT_SHADER, fs);
    const program = gl.createProgram();
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    gl.deleteShader(vertex); gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const error = gl.getProgramInfoLog(program);
      gl.deleteProgram(program); this.program = null;
      throw new Error("Lightning shader link failed: " + error);
    }
    this.program = program;
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    this.locations = {
      vp: gl.getUniformLocation(program, "uViewProjection"),
      camera: gl.getUniformLocation(program, "uCameraPosition"),
      resolution: gl.getUniformLocation(program, "uResolution"),
      depth: gl.getUniformLocation(program, "uSceneDepth"),
    };
  }

  compile(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("Lightning shader compile failed: " + error);
    }
    return shader;
  }

  render(context, bolt, flash) {
    if (!context?.gl || !bolt?.segments?.length || !(flash > 0)) return;
    const gl = context.gl;
    this.initialize(gl);
    const camera = context.cameraPosition;
    const vertices = [];
    const pushRibbon = (a, b, width, brightness) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const length = Math.hypot(dx, dy, dz) || 1;
      const dir = [dx / length, dy / length, dz / length];
      const mid = [(a[0]+b[0])*0.5, (a[1]+b[1])*0.5, (a[2]+b[2])*0.5];
      let vx = camera[0]-mid[0], vy = camera[1]-mid[1], vz = camera[2]-mid[2];
      const vl = Math.hypot(vx,vy,vz) || 1; vx/=vl; vy/=vl; vz/=vl;
      let sx = dir[1]*vz-dir[2]*vy, sy = dir[2]*vx-dir[0]*vz, sz = dir[0]*vy-dir[1]*vx;
      let sl = Math.hypot(sx,sy,sz);
      if (sl < 1e-5) { sx = 1; sy = 0; sz = 0; sl = 1; }
      sx = sx/sl*width; sy = sy/sl*width; sz = sz/sl*width;
      const color = [0.42*brightness, 0.58*brightness, brightness];
      const v = [
        [a[0]-sx,a[1]-sy,a[2]-sz], [a[0]+sx,a[1]+sy,a[2]+sz],
        [b[0]+sx,b[1]+sy,b[2]+sz], [a[0]-sx,a[1]-sy,a[2]-sz],
        [b[0]+sx,b[1]+sy,b[2]+sz], [b[0]-sx,b[1]-sy,b[2]-sz],
      ];
      for (const p of v) vertices.push(...p, ...color);
    };
    for (const [a,b,weight] of bolt.segments) {
      pushRibbon(a,b,0.012,0.10*weight*flash);
      pushRibbon(a,b,0.0022,1.8*weight*flash);
    }
    if (!vertices.length) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, context.targetFramebuffer);
    gl.viewport(0, 0, context.width, context.height);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.locations.vp, false, context.viewProjection);
    gl.uniform3fv(this.locations.camera, camera);
    gl.uniform2f(this.locations.resolution, context.width, context.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, context.sceneDepth);
    gl.uniform1i(this.locations.depth, 0);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 6);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  dispose() {
    if (!this.gl) return;
    if (this.buffer) this.gl.deleteBuffer(this.buffer);
    if (this.vao) this.gl.deleteVertexArray(this.vao);
    if (this.program) this.gl.deleteProgram(this.program);
    this.gl = null; this.program = null; this.vao = null; this.buffer = null; this.locations = null;
  }
}
