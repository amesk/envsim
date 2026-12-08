# Architecture notes

## Current state

The project contains two deliberately separate pieces:

- `vendor/cloudscape/index.html` is the pristine upstream Cloudscape source, preserved for comparison.
- Root `index.html` is the runnable envsim prototype. It retains the Cloudscape renderer and exposes a narrow render context for depth-aware weather passes.

The renderer is a single-file WebGL2 application. Its existing pipeline includes procedural atmosphere LUTs, volumetric cloud ray marching, terrain and forest rendering, shadow maps, temporal accumulation, bloom and lens post-processing.

## Separation of responsibilities

1. **Core simulation** — simulation clock, pause/step, time scale, deterministic random seed and scenario lifecycle.
2. **Environment state** — atmosphere, weather, wind, terrain and surface state.
3. **Events** — meteor entry/impact, fire ignition/spread and explosive events. Events produce state changes; they should not own the renderer.
4. **Rendering** — WebGL resources, render passes, shader programs, camera and post-processing.
5. **UI and scenarios** — parameter controls, event timeline, presets and repeatable demonstrations.

The renderer exposes its view-projection matrix, camera position, terrain depth texture and render dimensions as `window.envsimRenderContext`, then calls `window.envsimFrame(delta, now)`. The module layer owns its own simulation clock and weather state. This keeps the original Cloudscape animation and camera logic independent while allowing effects to use the renderer's depth and camera.

## Weather prototype

`src/weather/rain-gpu.js` maintains deterministic world-space rain particles in Cloudscape's kilometre units and renders them as WebGL2 line primitives. Wind affects particle motion and streak direction. Visual streak length is 0.55 m (0.00055 km); representative terminal fall speed is 7 m/s and is independent of intensity. The environment layer advances rain against Cloudscape's existing 25x time-lapse motion, so rain has visible movement at Simulation speed = 1; the Simulation speed control scales that environment clock on top. Particle density is controlled by rain intensity. The fragment shader samples the terrain distance buffer and discards drops occluded by terrain. The rain shader receives the live sun direction, sunlight control and ambient control, shifting from cool/dim at night to brighter neutral tones by day and warmer tones near dawn/dusk. Visibility remains a translucent screen-space haze overlay.

`src/weather/thunderstorm.js` owns a deterministic storm-cell and lightning event model. When enabled, a cell is seeded at the current camera XZ position, grows over 45 simulation seconds from a 3.2 km core radius to 7.5 km, and drifts with the configured wind at 35% of near-surface wind speed. The cell footprint is elongated along the wind direction. In `FS_VOL`, a local density term injects a dense cloud mass only within that footprint and the existing cloud-height shell; the renderer expands the ray-march shell to accommodate the taller cell, but injects storm density only inside its local footprint while leaving the surrounding cloud coverage/type/density controls unchanged. Terrain and foliage receive a local shadow beneath the cell that strengthens as it matures. Lightning fill is masked to the cloud cell and to the ground/forest beneath its footprint. Each strike now creates a deterministic branching polyline in world coordinates, with its top inside the cloud cell and its trunk extended below the terrain surface. `src/weather/lightning-renderer.js` expands the segments into camera-facing ribbons, projects them with Cloudscape's live view-projection matrix, and clips them against the terrain scene-distance buffer. Thunder delay is computed from the camera-to-ground-strike distance and the speed of sound; `src/main.js` synthesises a low-frequency rumble through Web Audio. Cloud-volume occlusion of the bolt is not yet available, so lightning can render over the cloud volume; thunder propagation through terrain and precipitation microphysics are also not modelled.

This remains a visual approximation, not a fluid or microphysical precipitation model. Drops do not yet collide with terrain, create surface wetness, or affect cloud lighting and atmospheric scattering. The current depth buffer covers terrain and trees; volumetric cloud occlusion is not yet integrated.

The weather state uses explicit units:

- rain intensity: normalised 0–1 prototype parameter;
- wind speed: metres per second;
- wind direction: degrees in the world XZ plane (0° = +Z, 90° = +X);
- visibility: normalised 0–1 visual control.

## Guiding rule: preserve the renderer while separating responsibilities

Do not rewrite the rendering pipeline just to introduce a module structure. First establish a baseline and make small, testable changes. Extract code only when a clear boundary appears.

## Next implementation sequence

1. Add rain/terrain intersection and persistent surface wetness.
2. Integrate precipitation and haze into volumetric atmospheric rendering.
3. Add an event interface: scheduled start, parameters, update, environment outputs, completion and cleanup.
4. Build the first major scenario: meteor entry, trail, impact flash, shockwave, ejecta/dust, persistent crater and aftermath.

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
