# Architecture notes

## Current state

The project contains two deliberately separate pieces:

- `vendor/cloudscape/index.html` is the pristine upstream Cloudscape source, preserved for comparison.
- Root `index.html` is the runnable envsim prototype. It retains the Cloudscape renderer and adds a transparent weather overlay.

The renderer is a single-file WebGL2 application. Its existing pipeline includes procedural atmosphere LUTs, volumetric cloud ray marching, terrain and forest rendering, shadow maps, temporal accumulation, bloom and lens post-processing.

## Separation of responsibilities

1. **Core simulation** — simulation clock, pause/step, time scale, deterministic random seed and scenario lifecycle.
2. **Environment state** — atmosphere, weather, wind, terrain and surface state.
3. **Events** — meteor entry/impact, fire ignition/spread and explosive events. Events produce state changes; they should not own the renderer.
4. **Rendering** — WebGL resources, render passes, shader programs, camera and post-processing.
5. **UI and scenarios** — parameter controls, event timeline, presets and repeatable demonstrations.

The current integration point is intentionally narrow: the renderer calls `window.envsimFrame(delta, now)` once per frame. The module layer owns its own simulation clock and weather effect. This keeps the original Cloudscape animation and camera logic independent while the new systems are prototyped.

## Weather prototype

`src/weather/rain-field.js` implements a deterministic, camera-relative particle field. Wind speed and direction affect the particle trajectories and streak angle. Visibility currently controls a translucent screen-space haze overlay.

This is a visual approximation only. It is not a world-space precipitation model, does not collide with terrain, and does not yet affect cloud lighting, surface wetness or the physical atmospheric scattering in Cloudscape.

A future GPU implementation should replace the drawing backend while retaining a weather-state interface with explicit units:

- rain intensity: normalised 0–1 prototype parameter;
- wind speed: metres per second;
- wind direction: degrees, screen-space convention for this prototype;
- visibility: normalised 0–1 visual control.

## Guiding rule: preserve the renderer while separating responsibilities

Do not rewrite the rendering pipeline just to introduce a module structure. First establish a baseline and make small, testable changes. Extract code only when a clear boundary appears.

## Next implementation sequence

1. Replace the screen-space rain with a GPU pass integrated into the WebGL pipeline.
2. Introduce world-space wind and precipitation, including camera-relative particle spawning and terrain intersection.
3. Make visibility affect atmospheric rendering rather than a full-screen overlay.
4. Add an event interface: scheduled start, parameters, update, environment outputs, completion and cleanup.
5. Build the first major scenario: meteor entry, trail, impact flash, shockwave, ejecta/dust, persistent crater and aftermath.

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
- Preserve the pristine upstream source for regression comparison.
