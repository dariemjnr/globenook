import { addMarkers, addRangeRings, createViewer, destinationPoint, flyToPlaces } from "globenook";

const viewer = createViewer("map");

// Rings around the summit of Mount Kilimanjaro.
const summit = { name: "Kilimanjaro", lon: 37.3556, lat: -3.0674 };
const radii = [10_000, 25_000, 50_000, 100_000];

addMarkers(viewer, [summit], { color: "#e03131" });
addRangeRings(viewer, summit, radii, { color: "#40c057" });

// Frame the outer ring: points on it to the north, east, south and west.
const outer = radii[radii.length - 1] ?? 0;
await flyToPlaces(
	viewer,
	[0, 90, 180, 270].map((bearing) => destinationPoint(summit, bearing, outer)),
	{ padding: 0.05 },
);
