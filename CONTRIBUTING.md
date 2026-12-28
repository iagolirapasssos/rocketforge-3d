# Contributing to RocketForge 3D

Thank you for helping. This guide covers the setup, the rules of the code and how to send changes.

## Setup

```bash
npm install
npm run dev     # http://localhost:8080
```

There is no build step for development: the browser loads the ES modules in `src/` directly.

## Before you open a pull request

```bash
npm test
npm run check
npm run lint
```

Then open the app and use the part you changed, in at least one language other than English.

## Code rules

- **Everything in English:** code, comments, commit messages and documentation.
- **No text in the code.** Every string the user sees goes through `t('key')` from
  `src/i18n/index.js`, or a `data-i18n` attribute in `index.html`. Add the key to
  `src/i18n/locales/en.js`, `pt.js` and `es.js`. `npm test` fails if a key is missing.
- **No emojis in the interface.** Use [Material Symbols](https://fonts.google.com/icons) with
  `<span class="ms">icon_name</span>`.
- **One job per module.** Physics in `src/physics/` never touches the DOM or three.js.
  Rendering in `src/render/` reads `state` but does not change the design.
- **Units:** lengths in centimeters, wall and fin thickness in millimeters, masses in grams,
  time in seconds, thrust in newtons.
- **Undo:** call `pushHistory()` from `src/core/history.js` right before any change to the design.

## Common tasks

### Add a component type

1. Add defaults in `createComponent()` and an icon in `COMPONENT_META` (`src/core/components.js`).
2. Give it mass, CG, CNα and CP in `src/physics/rocket-physics.js`.
3. Draw it in `src/render/rocket-model.js` (3D) and `src/render/blueprint-2d.js` (2D).
4. Create `src/ui/inspector/panels/<type>.js` and register it in `src/ui/inspector/index.js`.
5. Map it in `src/io/openrocket.js` if OpenRocket has an equivalent.
6. Add `comp.<type>` and any new labels to the three locale files, and a test in `tests/`.

### Add a workbench material

1. Add it to the catalogue in `src/workshop/catalog.js` with its real outline (`profile`, in cm)
   and the weight of the whole object in grams. Cuts are slices of that outline.
2. Add its name as `kit.<id>` in the three languages in `src/i18n/locales/workshop.js`.
3. If no existing look fits, draw one in `src/render/kit-textures.js` or `src/render/kit-models.js`.
   Use invented labels, never real brands.

### Add a language

1. Copy `src/i18n/locales/en.js` to `src/i18n/locales/<code>.js` and translate the values.
2. Register it in `LOCALES` and `LANGUAGE_NAMES` (`src/i18n/index.js`).
3. Add an `<option>` to `#lang-select` in `index.html`.

### Update the motor catalogue

```bash
npm update thrustcurve-db
npm run build:motors
```

### Change the physics on purpose

The tests compare every scenario with `tests/fixtures/physics-golden.json`. After a deliberate
change, run `node tests/update-golden.mjs` and explain in the pull request what changed and why.

### Add or remove a file

The service worker keeps a list of files for offline use. Run `npm run version:stamp` after adding
or removing files in `src/`, `styles/` or `icons/`; `npm test` tells you when `sw.js` is out of date.

## Releasing a version

```bash
npm version patch      # or minor / major
git push               # the workflow creates the tag vX.Y.Z and the release
```

## License of contributions

By sending a contribution you agree that it is licensed under the
[PolyForm Noncommercial License 1.0.0](LICENSE), as explained in
[COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md).
