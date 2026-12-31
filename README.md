# globenook

`globenook` is a set of ready-made map examples and small TypeScript helpers
for [CesiumJS](https://cesium.com/platform/cesiumjs/), the open source 3D
globe library. It takes care of the parts most CesiumJS projects write again
and again: a viewer that works out of the box, markers for a list of places,
a moving object along a track, distance rings and framing the camera.

Everything runs **without a Cesium ion account or token**. The examples use
[OpenStreetMap](https://www.openstreetmap.org/) imagery, and a token is only
needed if you choose to add Cesium World Terrain.

globenook is an independent project. It is not affiliated with or endorsed
by Cesium GS, Inc.

## Features

- `createViewer`: a CesiumJS `Viewer` with OpenStreetMap imagery and none of
  the widgets that call Cesium ion, so nothing asks for a token. Pass a token
  to add terrain.
- Markers with labels for a list of places, and the same places as GeoJSON.
- A moving object along time-stamped positions, with its path drawn behind
  it and the clock set to play it.
- Range rings measured along the ground, so they stay round at any size.
- Camera helpers that fly to one place or frame many, including places on
  both sides of the 180th meridian.
- Coordinate helpers that check their input and say which place was wrong.
- Fully typed, with every helper usable on a plain `EntityCollection` as well
  as a `Viewer`, so they work in tests without a browser.
- Six runnable examples.

## Examples

| Example | What it shows |
| --- | --- |
| [Basic globe](examples/src/basic-globe.ts) | OpenStreetMap imagery and a camera flight |
| [City markers](examples/src/city-markers.ts) | Labelled markers framed in one view |
| [Flight track](examples/src/flight-track.ts) | A moving plane with its path and the timeline |
| [Range rings](examples/src/range-rings.ts) | Distance rings around a point |
| [GeoJSON places](examples/src/geojson-places.ts) | Places as GeoJSON, loaded and downloadable |
| [Terrain with a token](examples/src/ion-terrain.ts) | Optional Cesium World Terrain |

To run them you need [Node.js](https://nodejs.org/) 22.12 or newer:

```sh
git clone https://github.com/dariemjnr/globenook.git
cd globenook
npm install
npm run examples
```

Then open <http://127.0.0.1:8080/> in a browser that supports WebGL.

## Using it in your app

globenook isn't on npm yet, so install it from GitHub, next to CesiumJS:

```sh
npm install cesium github:dariemjnr/globenook
```

CesiumJS needs its static files (workers, assets and widget styles) served
with your app. If you haven't set that up yet, see the
[CesiumJS quick start](https://cesium.com/learn/cesiumjs-learn/cesiumjs-quickstart/),
or copy the approach in [`scripts/build-examples.js`](scripts/build-examples.js).

### Quick start

```ts
import "cesium/Build/Cesium/Widgets/widgets.css";
import { addMarkers, createViewer, flyToPlaces } from "globenook";

const viewer = createViewer("map");

const cities = [
  { name: "Lagos", lon: 3.3792, lat: 6.5244 },
  { name: "Nairobi", lon: 36.8219, lat: -1.2921 },
  { name: "Cairo", lon: 31.2357, lat: 30.0444 },
];

addMarkers(viewer, cities);
await flyToPlaces(viewer, cities);
```

A moving object along a track:

```ts
import { addTrack } from "globenook";

const plane = addTrack(viewer, [
  { time: "2026-01-10T09:00:00Z", lon: 3.32, lat: 6.58, height: 0 },
  { time: "2026-01-10T09:15:00Z", lon: 1.8, lat: 6.12, height: 10000 },
  { time: "2026-01-10T09:35:00Z", lon: -0.17, lat: 5.61, height: 0 },
], { speed: 30 });

viewer.trackedEntity = plane; // follow it
```

You can also pass `parseTrackCsv(text)` to `addTrack`. Use one sample per line
with an ISO 8601 `time`, `lon`, `lat` and optional `height` in meters. Headers
can be in any order or case. The parser also accepts `longitude` or `lng`,
`latitude`, and `altitude` or `alt`. A blank height cell omits `height` for
that sample. An explicit `0` is preserved. The parser skips blank lines and
reports the line number if a value is invalid.

With a Cesium ion token, for terrain:

```ts
const viewer = createViewer("map", { ionToken: "your token" });
```

## API

Places are plain objects: `{ lon, lat, height?, name?, description? }`, in
degrees and meters. Helpers that draw take a `Viewer`, or anything with an
`entities` collection (and a `clock`, for tracks).

| Helper | What it does |
| --- | --- |
| `createViewer(container, options?)` | A `Viewer` that needs no token; options for imagery, terrain, timeline and any other `Viewer` option |
| `viewerOptions(options?)` | The options `createViewer` uses, to change before creating a viewer yourself |
| `osmImagery(options?)` | OpenStreetMap imagery with its attribution, from the public server or your own |
| `flyToPlace(viewer, place, options?)` | Flies to look at a place; resolves `false` if cancelled |
| `flyToPlaces(viewer, places, options?)` | Flies so every place is in view |
| `addMarkers(viewer, places, style?)` | A dot and label per place; returns the entities |
| `placesToGeoJson(places)` | Places as a GeoJSON `FeatureCollection` |
| `parseTrackCsv(text)` | A list of track samples from comma-separated text |
| `addTrack(viewer, samples, options?)` | A moving entity with its path; sets the clock to play the track |
| `trackPosition(samples)` | The smoothed `SampledPositionProperty` behind `addTrack` |
| `trackInterval(samples)` | The track's start and stop times |
| `addRangeRings(viewer, center, radii, style?)` | Rings at each radius in meters, with labels |
| `circlePositions(center, radius, segments?)` | Positions on a ring measured along the ground |
| `distanceBetween(a, b)` | Great-circle distance in meters |
| `bearingBetween(a, b)` | Initial great-circle bearing in degrees clockwise from north |
| `destinationPoint(start, bearing, distance)` | Where you end up after travelling a distance on a bearing |
| `boundsOf(places, padding?)` | The `Rectangle` holding every place |

Every option is documented in the type definitions, so your editor shows it
as you type.

## About the map tiles

The examples load tiles from OpenStreetMap's public server, which is run by
volunteers and allows light use only under its
[tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
That's fine for trying the examples and for development. For an app with
real traffic, point `osmImagery({ url })` at your own tile server or a
commercial provider. Either way, keep the "© OpenStreetMap contributors"
credit that globenook adds.

## Limitations

These are known gaps in version 0.1, and good places to start contributing:

- Not on npm yet, so install it from GitHub.
- No helpers yet for 3D Tiles, buildings, polygons or loading GPX tracks.
- Distances use a spherical Earth, which is within about 0.5% of the true
  value. Use CesiumJS's `EllipsoidGeodesic` when you need more.
- Without a token the globe is smooth; terrain needs Cesium ion or your own
  terrain server.

## Contributing

Bug reports, ideas and pull requests are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md) for how to build, test and send changes.
Everyone taking part is expected to follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

## License

globenook is released under the [MIT License](LICENSE). CesiumJS is a
separate project under the Apache License 2.0, and you install it alongside
globenook. Map data © OpenStreetMap contributors, available under the
[Open Database License](https://www.openstreetmap.org/copyright).

CesiumJS and Cesium ion are trademarks of Cesium GS, Inc., used here only to
say what globenook works with.
