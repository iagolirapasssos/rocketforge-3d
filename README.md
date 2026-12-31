# RocketForge 3D

Design model rockets in 3D, check their stability and simulate the flight, right in the browser.
Inspired by [OpenRocket](https://openrocket.info/).

**Open the app:** https://iagolirapasssos.github.io/rocketforge-3d/

[![Donate](https://img.shields.io/badge/Donate-Support_RocketForge_3D-635bff?style=for-the-badge&logo=stripe&logoColor=white)](https://buy.stripe.com/14A8wO2Efb9teHd2JK04802)

You can install it as an app (button **Install app** in the top bar, or "Install" / "Add to Home
screen" in your browser menu). Once installed it also works offline.

The interface is in **English** (default), **Português** and **Español**.

## What it does

- **A workbench to build rockets from scratch.** Click **New** and pick up a 2 L PET bottle, as you
  would at a real table: drag the cutting line and cut it, fit the top of a second bottle as the
  nose, slide a ring over the neck as the skirt, cut fins out of a sheet (templates, dots or
  freehand), tape everything, put clay or coins in the nose, paint it, stand it on the launch base,
  add water and pump. The shelf has 156 everyday materials (bottles, paper tubes, cans, pipes,
  balls, cups, cardboard, corrugated plastic, balsa, old CDs, coins, trash bags, tapes, spray
  paint, motors) with real shapes, sizes and weights. Every cut updates weight, balance and range,
  a string test shows whether the rocket is stable, and the finished rocket opens in the technical
  editor, the simulation and `.ork` files. Fins can also be molded to the shoulder of the bottle, so
  the rocket needs no skirt, and **Join another bottle** adds a second, third or sixth bottle to the
  same tank. Short on time? **Do it for me** does the next step.
- **Free rocket design, like OpenRocket.** Build the rocket from parts: nose cone, body tubes,
  transitions, fin sets (trapezoidal, elliptical, freeform and tube fins), launch lugs, rail
  buttons, inner tubes and clustered motor mounts, centering rings, couplers, bulkheads, engine
  blocks, mass components, shock cords, parachutes and streamers, extra stages and pods or side
  boosters. Mass, CG and drag overrides work as in OpenRocket. Move, duplicate and delete parts,
  with undo and redo.
- **3D parts from other tools.** Import STL, OBJ or glTF/GLB files, attach them to any body tube,
  and set their scale, position, rotation and mass.
- **Hundreds of real motors.** 789 motors from [ThrustCurve.org](https://www.thrustcurve.org/)
  (classes A to O) with their measured thrust curves. Filter by class, maker and diameter, see a
  flight prediction before you choose, and import your own RASP `.eng` files.
- **Water and vinegar rockets.** PET bottle rockets powered by water and compressed air, or by the
  CO2 from vinegar and baking soda. The examples use real-world parts: 2 L bottles of about 48 g
  with 0.3 mm walls, light plastic fins on a skirt over the bottle neck and about 50 g of nose
  weight, as in the MOBFOG (Brazilian rocket olympiad) guide. The pressure of the reaction follows
  measurements made in PET bottles with 4 % vinegar
  ([RBEF 40, e3504](https://www.scielo.br/j/rbef/a/S33mjkR7pcWWJGwby4GmYCL/?lang=pt)), and the base can
  have a launch tube inside the bottle. The pressure stops where the bottle does: 100 PSI for an
  ordinary bottle and 200 PSI for a returnable one, with its thick wall. The water or vinegar can be
  warmed up to 60 °C, as contest rules allow, and the gas keeps its steam as it expands. One example
  is the rocket of a 384 m record attempt, measured on video. Two others show what a single
  returnable bottle can do within the rules (4 % vinegar, 200 PSI) with a printed nose, a long printed
  tail, a mirror smooth finish and an 8 m/s tail wind: about 450 m with the 1.5 L bottle and 500 m
  with the 2 L one. The size, weight and wall of the 1.5 L bottle come from its crate, Sidel and US
  patent 5409983.
- **Physics.** Barrowman center of pressure, center of gravity, stability in calibers, ISA
  atmosphere, OpenRocket's drag method (skin friction, pressure, base, fins, tube fins, lugs and
  rail buttons) and an RK4 flight simulation with launch rod, wind, staging, boosters and
  recovery.
- **Realistic rendering.** Procedural textures for each material (cardboard, balsa, plywood,
  carbon fiber, fiberglass, aluminum, 3D print), a studio mode with soft shadows, and high
  resolution PNG export.
- **OpenRocket files.** Opens `.ork` files with every part, stage, pod, cluster, override and
  motor configuration, and saves them back without losing anything (see below).
- **Fabrication.** 3D printing STL at 1:1 scale in millimeters, and laser cutting SVG templates
  for the fins.
- **Telemetry.** Charts of altitude, speed, acceleration, thrust and trajectory, and CSV export.

## OpenRocket compatibility

RocketForge reads and writes OpenRocket's `.ork` format. It is tested against the 16 example
rockets that ship with OpenRocket (file format 1.11):

- **Round trip.** Opening an example and saving it again gives back the same rocket, part by part.
  Parts you don't touch are written back exactly as they were, so settings RocketForge doesn't
  edit (appearances, decals, other flight configurations, simulations) are kept.
- **Motors.** Motors from the catalogue are matched by maker and designation, and motors embedded
  in the file are loaded from it.
- **Results.** Against the values stored by OpenRocket in the examples: mass and CG within 1%
  (most within 0.5%), CP within 4%, coast drag within 5% and apogee within 5%.
- **Not covered.** Simulation extensions and scripts are kept in the file but not run; only the
  default flight configuration is simulated.

There is also a single-file version (`rocketforge-3d-offline.html`) that opens without a server,
for example inside an App Inventor or Kodular WebView. Each release on GitHub has it attached.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 20.11 or newer.

```bash
git clone https://github.com/iagolirapasssos/rocketforge-3d.git
cd rocketforge-3d
npm install
npm run dev        # opens a local server on http://localhost:8080
```

ES modules do not load from `file://`, so use `npm run dev` (or any static server).

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Local server with no cache |
| `npm test` | Physics, components, motors, OpenRocket, languages, PWA and version tests |
| `npm run check` | Checks that every module loads and every import exists |
| `npm run lint` | ESLint |
| `npm run build:single` | Builds `dist/rocketforge-3d.html`, the whole app in one file |
| `npm run build:motors` | Rebuilds the motor catalogue from `thrustcurve-db` |
| `npm run version:stamp` | Copies the version from `package.json` to every file and rebuilds `sw.js` |

## Versions

The version lives in `package.json`. To publish a new one:

```bash
npm version minor          # or patch / major: updates every file and commits
git push
```

When the new version reaches `main`, the workflow runs the tests and creates the tag `vX.Y.Z`
and a GitHub Release with the single-file app. Every file
loaded by the page carries `?v=X.Y.Z` and the offline cache is named after the version, so
installed copies pick up the new version on their own.

## Project layout

```
index.html              page layout (all text uses data-i18n keys)
manifest.webmanifest    installable app settings
sw.js                   service worker (generated, do not edit by hand)
icons/                  app icons
styles/main.css         styles that Tailwind does not cover
src/
  main.js               entry point
  version.js            app version (generated)
  app/                  controller, events, animation loop, PWA
  core/                 state, component model and layout, shapes, undo/redo
  data/                 example rockets, materials, motor catalogue
  i18n/                 translation system and en/pt/es strings
  physics/              aerodynamics, motors, atmosphere, water rockets, flight simulation
  render/               three.js scene, 3D model, textures, studio mode, 2D blueprints
  workshop/             workbench: material catalogue, build model, 3D table, fin cutter
  ui/                   component tree, inspector panels, motor picker, telemetry, fin editor
  io/                   OpenRocket, STL, SVG, CSV, project files, 3D mesh import
tests/                  node:test suites and fixtures
scripts/                build and check scripts
docs/ARCHITECTURE.md    how the pieces fit together
```

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first.

## License

RocketForge 3D is source-available under the
[PolyForm Noncommercial License 1.0.0](LICENSE): free for personal use, study, research, schools
and other noncommercial organizations. Commercial use needs a separate license, see
[COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md).

Motor data comes from ThrustCurve.org. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Rocketry involves real risks. Follow the safety code of your national rocketry association and
the motor maker's instructions. Simulation results are estimates.
