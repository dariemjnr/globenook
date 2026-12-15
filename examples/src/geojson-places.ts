import { Color, GeoJsonDataSource } from "cesium";
import { createViewer, flyToPlaces, placesToGeoJson } from "globenook";
import { cities } from "./places.js";

const viewer = createViewer("map");

// Turn plain places into GeoJSON, then load it like any other GeoJSON file.
const geojson = placesToGeoJson(cities);
const source = await GeoJsonDataSource.load(geojson, {
	markerColor: Color.fromCssColorString("#7048e8"),
	markerSymbol: "star",
	markerSize: 40,
});
await viewer.dataSources.add(source);
await flyToPlaces(viewer, cities);

// Offer the same GeoJSON as a file, to open in other tools.
const link = document.createElement("a");
link.textContent = "Download places.geojson";
link.download = "places.geojson";
link.href = URL.createObjectURL(
	new Blob([JSON.stringify(geojson, null, 2)], { type: "application/geo+json" }),
);
document.getElementById("controls")?.append(link);
