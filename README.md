# envsim

**An experimental real-time environmental simulation built on procedural atmosphere and terrain rendering.**

envsim starts from [Cloudscape](https://github.com/Fishypants/cloudscape), a standalone WebGL2 renderer for volumetric clouds, atmosphere, procedural terrain and forests. The project explores how to evolve that renderer into an environment where weather and larger events can be configured, triggered and observed over time.

## Current prototype

The browser demo currently includes:

- the original Cloudscape renderer and procedural landscape;
- an independent simulation clock with adjustable time scale;
- world-space rain particles rendered as short, wind-tilted WebGL2 streaks;
- wind speed and direction controls;
- a visibility / haze control;
- deterministic rain particle generation;
- a first thunderstorm event: jagged lightning, multi-pulse flashes and distance-delayed synthesized thunder.

Rain is rendered in world space with a depth-aware GPU pass. Visual streaks are 0.55 m long, with a representative 7 m/s terminal speed. Rain follows the renderer's 25x time-lapse motion baseline, so it remains visibly dynamic at Simulation speed = 1; the environment speed control scales time on top. Color and brightness follow the renderer's sun elevation, sunlight and ambient settings.

Enable **Thunderstorm** in the Environment panel to spawn a localized storm cell around the camera. The cell grows over 45 simulation seconds, expands from roughly 3.2 to 7.5 km, and drifts downwind more slowly than near-surface wind. The volumetric renderer injects a dense, wind-aligned cloud mass only inside that cell; the surrounding Cloudscape cloud field remains controlled by its normal settings. Lightning illumination is spatially limited to the storm cloud and the terrain/forest below it. Lightning is generated as a deterministic branching world-space channel, projected through the live camera and clipped against terrain depth; the channel extends below ground to meet the terrain silhouette. Distance-delayed thunder is based on the camera-to-strike distance and synthesized with Web Audio. Cloud-volume occlusion of the bolt is not yet implemented.

Run the demo from GitHub Pages or any static HTTP server. ES modules are used, so opening `index.html` directly as a `file://` URL is not supported.

## Direction

Rather than collecting disconnected visual effects, envsim is intended to let someone configure an environment, trigger an event, and observe how the scene changes.

Planned areas:

- **Weather:** rain, storms, wind-driven precipitation, fog and changing cloud conditions.
- **Fire:** ignition, spreading fire, heat glow and volumetric smoke.
- **Impacts:** meteors, atmospheric entry, fragmentation, impact, ejecta, shockwave and crater formation.
- **Atmospheric events:** large explosions and their visible environmental aftermath.
- **Simulation controls:** event parameters, time acceleration, pause/step and repeatable scenarios.

## First major scenario: meteor impact

1. A meteor approaches and enters the atmosphere.
2. Heating, a luminous trail and optional fragmentation.
3. Impact or an airburst, depending on scenario parameters.
4. A visible shockwave and ejecta.
5. A persistent change to the terrain and atmosphere.
6. Time acceleration to inspect the aftermath.

The initial goal is a convincing, controllable visual simulation. Physical models should be introduced incrementally and clearly distinguished from artistic approximations.

## Development

- `npm test` runs the dependency-free Node.js test suite (Node.js 20+).
- [docs/architecture.md](docs/architecture.md) describes the extension strategy.
- [vendor/cloudscape/index.html](vendor/cloudscape/index.html) preserves the pristine upstream renderer for comparison.

## Upstream project and attribution

- Original project: [Fishypants/cloudscape](https://github.com/Fishypants/cloudscape)
- Imported source revision: `1b80ef69294cbeba8c45d66832c44a233a237c62`
- Original author: Michael Cook
- Original license: MIT; see [LICENSE](LICENSE).
