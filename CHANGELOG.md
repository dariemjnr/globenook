# Changelog

All notable changes to globenook are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and version numbers
follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `parseTrackCsv` reads time-stamped track samples from CSV text.
  A blank height cell leaves that sample without a height.
- `bearingBetween(a, b)` returns the initial great-circle bearing.

## [0.1.0] - 2026-12-15

### Added

- `createViewer` and `viewerOptions`: a CesiumJS viewer with OpenStreetMap
  imagery that needs no Cesium ion token, with optional Cesium World Terrain
  when a token is given.
- `osmImagery`, with OpenStreetMap's attribution and a way to use your own
  tile server.
- `flyToPlace` and `flyToPlaces` camera helpers.
- `addMarkers` and `placesToGeoJson` for lists of places.
- `addTrack`, `trackPosition` and `trackInterval` for time-stamped tracks,
  including setting the clock to play them.
- `addRangeRings` and `circlePositions` for distance rings measured along the
  ground.
- `distanceBetween`, `destinationPoint`, `boundsOf` and other coordinate
  helpers, all checking their input.
- Six runnable examples: basic globe, city markers, flight track, range
  rings, GeoJSON places and terrain with a token.
- Unit tests, and GitHub Actions CI on Linux, macOS and Windows that also
  opens every example in headless Chrome.
