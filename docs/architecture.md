# Architecture notes

## Starting point

The current renderer is intentionally kept as a single-file, no-build WebGL2 application. It already contains several valuable systems:

- procedural atmosphere with transmittance and multiple-scattering lookup textures;
- procedural terrain and forest generation;
- weather and curl-noise textures;
- volumetric cloud ray marching;
- shadow maps, temporal accumulation, bloom and lens post-processing;
- free-flight camera and a live parameter panel.

This is a useful visual baseline, but the monolithic file is not a suitable long-term home for multiple interacting simulations.

## Guiding rule: preserve the renderer while separating responsibilities

Do not rewrite the rendering pipeline just to introduce a module structure. First establish a baseline and make small, testable changes. Extract code only when a clear boundary appears.

Proposed logical layers:

1. **Core simulation** — simulation clock, pause/step, time scale, deterministic random seed and scenario lifecycle.
2. **Environment state** — atmosphere, weather, wind, terrain and surface state.
3. **Events** — meteor entry/impact, fire ignition/spread and explosive events. Events produce state changes; they should not own the renderer.
4. **Rendering** — WebGL resources, render passes, shader programs, camera and post-processing.
5. **UI and scenarios** — parameter controls, event timeline, presets and repeatable demonstrations.

## First implementation sequence

### 0. Baseline (current)

Keep the imported upstream `index.html` runnable and unchanged. Preserve upstream attribution and MIT license.

### 1. Simulation clock

Introduce a small clock abstraction with:

- real elapsed time and simulation time;
- pause/resume and single-step;
- configurable time scale;
- deterministic scenario seed.

The renderer should continue to run independently of whether simulation time is paused.

### 2. Event interface

Define a minimal event lifecycle before implementing complex effects:

- scheduled start time;
- configurable parameters;
- update using simulation delta time;
- outputs expressed as environment changes and renderable effect state;
- completion and cleanup.

### 3. First scenario: meteor impact

Start with one controlled impact on the existing procedural terrain. Initially, the crater can be a visual terrain deformation and ejecta can be a particle effect. Keep those approximations explicit.

A useful progression is: incoming body → atmospheric trail → impact flash → expanding shockwave → ejecta/dust → persistent crater and aftermath.

### 4. Weather and fire

Add rain as a precipitation system driven by wind and camera/environment scale. Add fire as an event with a controllable footprint, spread model, heat glow and smoke. Avoid coupling either system directly to the meteor implementation.

## Physical fidelity

Use three explicit levels of fidelity:

- **Visual approximation:** designed for readable and convincing presentation.
- **Parameterised model:** driven by meaningful quantities and relationships, but simplified.
- **Physical model:** based on documented equations, units and validated assumptions.

Do not label an effect physically accurate merely because it looks realistic. Record assumptions and units alongside each model.

## Initial constraints

- WebGL2 remains the rendering baseline.
- No engine migration in the first milestone.
- No external runtime dependencies until a concrete need is established.
- Keep a runnable browser demo throughout the refactor.
- Preserve the original Cloudscape baseline for regression comparison.
