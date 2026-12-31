# Architecture

RocketForge 3D is a static web app made of ES modules. There is no framework and no build step
for development; esbuild is only used to make the single-file version.

## Data flow

```
user action (src/app/events.js, src/ui/*)
   -> pushHistory()                     src/core/history.js
   -> change state.config               src/core/state.js
   -> refreshAll()                      src/app/controller.js
        -> updateTopHUD()               src/ui/hud.js   (runs computeRocketPhysics -> state.aeroMetrics)
        -> renderComponentTree()        src/ui/component-tree.js
        -> renderInspector()            src/ui/inspector/index.js
        -> rebuildRocketMesh()          src/render/rocket-model.js   (3D)
        -> updateFlightPreview()        src/ui/hud.js   (runs runFlightSimulation)
        -> draw2DView()                 src/render/blueprint-2d.js   (2D views)
```

## The design (`state.config`)

```js
{
  name, propulsionMode: 'solid' | 'pet' | 'vinegar', finish,
  components: [                 // axial stack, nose first
    { type: 'nosecone', ... },
    { type: 'bodytube', ..., children: [ finset, launchlug, innertube, mass, parachute, custom ] },
    { type: 'transition', ... },
    ...
  ],
  motor: { id, delay, overhang },   // id from the motor catalogue
  pet: { ... },                     // water and vinegar rockets
  env: { elevationAngle, rodLength, windSpeed, vacuum, ... },
}
```

`layoutRocket(config, assets)` in `src/core/components.js` turns the design into positions:
each axial part gets `x0` (cm from the nose tip), length and fore/aft diameters, and each child
gets its own `x0` from `positionRef` (`top` or `bottom` of the parent) and `offset`. Physics,
3D, 2D and exports all use this layout, so a part is always in the same place everywhere.

Imported 3D parts keep their mesh in `state.assets[assetId]` (base64 data, triangle count,
bounding box). Projects saved with **Save** (`src/io/project.js`) include these assets.

## Physics

- `rocket-physics.js`: mass, CG and Barrowman CNα/CP for every part, stability in calibers,
  drag coefficient.
- `motor-thrust.js` and `src/data/motors.js`: thrust curves from ThrustCurve.org and `.eng` files.
- `water-rocket.js`, `propellant-chemistry.js`: water and CO2 bottle rockets. After the
  liquid is gone, the gas left in the bottle blows out as an isentropic flow through the neck
  (choked, then subsonic), so its push depends on the volume and pressure of the bottle.
  In flight, the normal force of the fins and nose and the lift of the body (Galejs) push the rocket
  sideways when it is at an angle to the wind, and every lifting part damps its rotation.
  `pet.launchTubeCm` adds a first phase in which the gas pushes the rocket off the tube and only
  the gap around it leaks liquid. `HELD_CO2` (CO2 that stays in the vinegar) is fitted to
  published measurements, not to Henry's law, because rockets leave before the liquid saturates.
- `atmosphere.js`: ISA standard atmosphere.
- `flight-simulation.js`: RK4 integration with launch rod, wind, drag, parachute deployment
  (apogee, motor delay or altitude) and landing. Phases: `water`, `co2`, `thrust`, `coast`,
  `chute`, `landed`.

- `flight-optimizer.js`: looks for the launch angle and the amount of liquid with the longest range.

### Workbench parts in the editor

Parts that come from the workbench have a `kit` field with the mass they had on the bench and the
settings they were built with (`src/core/bench-parts.js`). `rocket-physics.js` scales that mass by
the length, diameter, wall and material set in the editor, and `rocket-model.js` draws the real
object only while the part is still as it was built. The parts of the pressure bottle share
`pet.dryMassG`, so the empty bottle mass of the propulsion panel is what the bottle weighs.
`keepTuning()` in `src/workshop/model.js` carries propulsion settings back to the bench.

Molded fins (`molded: true` on a fin set) follow the body behind the tube they are attached to.
`layoutRocket()` gives them their root line (`setRootLine` in `src/core/shapes.js`), and
`finOutline()` returns the whole surface, including the part below the widest radius: that part
weighs and rubs the air but adds no lift (`liftArea` in `fin-geometry.js`). In `.ork` files the
points below the body are written as they are, so OpenRocket shows the same fin.

`tests/editor-bench.test.mjs` opens the real panels on workbench rockets and moves every control:
a new control that does nothing to the rocket makes it fail.

## Rendering

- `scene.js`: three.js renderer, lights, environment maps; falls back to 2D when WebGL is off.
- `rocket-model.js`: builds meshes from the layout; every mesh has `userData.compId` so clicks
  and highlights map back to the component.
- `textures.js` and `materials.js`: procedural PBR textures (color, bump and roughness maps)
  sized to each part, so the grain and seams have a real scale.
- `photo-mode.js`: studio look with soft shadows and high resolution PNG export.

## Languages

`src/i18n/index.js` exposes `t(key, params)`, `applyTranslations()` and `setLanguage()`.
English is the default and the fallback. The chosen language is saved in `localStorage`
(`rocketforge.lang`), and a `rf:languagechange` event makes the app rebuild generated text.

## Installable app and versions

- `manifest.webmanifest` and `icons/` make the app installable.
- `sw.js` (generated by `scripts/build-sw.mjs`) caches every app file and the CDN libraries.
  App files are fetched from the network first and fall back to the cache offline; libraries
  and fonts come from the cache. The cache name includes the version.
- `src/app/pwa.js` registers the service worker and shows the **Install app** button.
- The version is in `package.json`; `npm version` runs `scripts/stamp-version.mjs`, which writes
  it to `src/version.js`, `manifest.webmanifest`, the `?v=` tags in `index.html` and `sw.js`.
  When a new version reaches `main`, the workflow creates the tag `vX.Y.Z` and a GitHub Release
  with the single-file build.

## Tests

`tests/*.test.mjs` run with `node --test` and cover physics (golden results and a comparison with
the original single-file app), the component model, the motor catalogue, OpenRocket round trips,
translations, and the PWA/version files.

`tests/openrocket.test.mjs` also opens OpenRocket's own example rockets when they are present in
`.cache/openrocket-examples` (or the folder in `OPENROCKET_EXAMPLES`). The CI test job downloads
them from the OpenRocket repository at a fixed commit; they are GPL files, so they are not stored
in this repository. Locally those tests are skipped unless you download them.

## OpenRocket format

- `src/io/ork-format.js` turns `rocket.ork` XML into a RocketForge config and back. Each imported
  part keeps its original XML in `comp.ork.raw` and a signature of its fields; when the signature
  still matches on save, the original XML is written back unchanged, otherwise the part is
  regenerated. Document parts RocketForge does not edit (other flight configurations, simulations, decals) are
  carried in `cfg.ork`.
- `src/io/openrocket.js` is the UI glue: reading `.ork` ZIP/GZIP files and writing them.
- `src/physics/drag-model.js` follows the drag method described in OpenRocket's technical
  documentation (own implementation, no OpenRocket code).
