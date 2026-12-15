import { createViewer, flyToPlace } from "globenook";

// OpenStreetMap imagery on a smooth globe. No account or token needed.
const viewer = createViewer("map");

// Look at Table Mountain, Cape Town, from 20 km away.
await flyToPlace(viewer, { lon: 18.4039, lat: -33.9628 }, { range: 20_000, pitch: -35, duration: 4 });
