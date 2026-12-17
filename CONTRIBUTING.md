# Contributing to globenook

Thanks for helping. This guide covers how to build, test and send a change.

Everyone who takes part, in issues, pull requests or anywhere else in the
project, is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Reporting a bug

Open an issue with:

- a short piece of code that shows the problem, or the example that fails,
- what you expected and what happened instead, including any error from the
  browser console,
- your CesiumJS version, browser and operating system.

## Building and testing

You need Node.js 22.12 or newer.

```sh
npm install              # also builds the library into dist/
npm test                 # unit tests (Vitest)
npm run typecheck        # type-check the library, tests and examples
npm run build            # build the library into dist/
npm run examples         # build the examples and serve them at http://127.0.0.1:8080/
npm run check:examples   # open every example in headless Chrome (needs Chrome)
```

Please run `npm test` and `npm run typecheck` before sending a pull request.
CI runs them on Linux with Node.js 22 and 24, and on macOS and Windows with
Node.js 22. It also opens every example in headless Chrome and saves a
screenshot of each, which you can download from the run's "screenshots"
artifact.

## Code layout

| Path | Purpose |
| --- | --- |
| `src/viewer.ts` | `createViewer` and OpenStreetMap imagery |
| `src/camera.ts` | Camera flights |
| `src/markers.ts` | Markers and GeoJSON |
| `src/track.ts` | Moving objects and the clock |
| `src/shapes.ts` | Range rings |
| `src/geo.ts` | Coordinate checks and distance math |
| `src/index.ts` | The public API |
| `test/` | Tests, one file per module |
| `examples/` | The example pages; their code is in `examples/src/` |
| `scripts/` | Building, serving and checking the examples |

## Adding an example

1. Add `examples/src/<name>.ts`. Import helpers from `"globenook"`, as an app
   would.
2. Add `examples/<name>.html`, copying an existing page and changing its
   title, description and script name.
3. Link it from `examples/index.html` and the table in `README.md`.
4. Run `npm run examples` and check it in a browser.

Examples should run without a Cesium ion token unless that's their point.

## Ideas for a first change

Issues labelled "good first issue" are small, well-described changes
that are a good way to learn the code. Leave a comment on one before you
start, so two people don't work on the same thing.

## Style

- TypeScript in strict mode, ES modules, tabs for indentation, and the same
  brace style as the existing code.
- Helpers take plain objects in degrees and meters, check their input, and
  throw a `RangeError` that names the bad value.
- Helpers that draw take a `MapTarget` (anything with `entities`) rather than
  a full `Viewer`, so they can be tested without WebGL.
- Document every exported function and option with a comment; that is what
  editors show.
- No runtime dependencies besides CesiumJS. If a change seems to need one,
  open an issue first so we can talk it over.
- Add a test for every bug fix and new helper, and a line under "Unreleased"
  in `CHANGELOG.md`.

## Pull requests

- Keep each pull request to one change, and explain why it is needed.
- For changes that affect how a map looks, add a screenshot.
- Write commit messages with a short summary line (under 72 characters),
  a blank line, then the details.
- Contributions are accepted under the MIT License, the same as the project.
