import { addMarkers, createViewer, flyToPlaces } from "globenook";
import { cities } from "./places.js";

const viewer = createViewer("map");

// One labelled dot per city. Clicking a dot shows its description.
addMarkers(viewer, cities, { color: "#f76707" });

// Frame the camera so every city is in view.
await flyToPlaces(viewer, cities);
