# envsim

**An experimental real-time environmental simulation built on procedural atmosphere and terrain rendering.**

The project starts from [Cloudscape](https://github.com/Fishypants/cloudscape), a standalone WebGL2 renderer for volumetric clouds, atmosphere, procedural terrain and forests. The first milestone is to preserve that working baseline and extend it with environmental events.

## Initial direction

Rather than collecting disconnected visual effects, envsim is intended to let someone configure an environment, trigger an event, and observe how the scene changes over time.

Planned areas:

- **Weather:** rain, storms, wind-driven precipitation, fog and changing cloud conditions.
- **Fire:** ignition, spreading fire, heat glow and volumetric smoke.
- **Impacts:** meteors, atmospheric entry, fragmentation, impact, ejecta, shockwave and crater formation.
- **Atmospheric events:** large explosions and their visible environmental aftermath.
- **Simulation controls:** event parameters, time acceleration, pause/step and repeatable scenarios.

## First milestone: meteor impact

The first end-to-end scenario should demonstrate:

1. A meteor approaching and entering the atmosphere.
2. Heating, a luminous trail and optional fragmentation.
3. Impact or an airburst, depending on scenario parameters.
4. A visible shockwave and ejecta.
5. A persistent change to the terrain and atmosphere.
6. Time acceleration to inspect the aftermath.

The initial goal is a convincing, controllable visual simulation. Physical models should be introduced incrementally and clearly distinguished from artistic approximations.

## Technical starting point

The initial `index.html` is the upstream Cloudscape demo, imported unchanged as a runnable baseline. It uses WebGL2 directly and has no build step or runtime dependencies.

See [docs/architecture.md](docs/architecture.md) for the proposed extension strategy. The first dependency-free core primitive, `SimulationClock`, is in `src/core/`; its tests run with `npm test` on Node.js 20 or newer.

## Upstream project and attribution

- Original project: [Fishypants/cloudscape](https://github.com/Fishypants/cloudscape)
- Upstream source revision: `main` at the time of import; source file SHA: `1b80ef69294cbeba8c45d66832c44a233a237c62`
- Original author: Michael Cook
- Original license: MIT; see [LICENSE](LICENSE).

The imported baseline is retained so that future changes can be compared against a known working renderer.
