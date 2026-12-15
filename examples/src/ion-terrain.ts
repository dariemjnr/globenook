import type { Viewer } from "cesium";
import { createViewer, flyToPlace } from "globenook";

// Mount Kilimanjaro looks flat without terrain, and rises with it.
const mountain = { lon: 37.3556, lat: -3.0674, height: 5_895 };
let viewer: Viewer = createViewer("map");
await flyToPlace(viewer, mountain, { range: 25_000, pitch: -20, duration: 0 });

// The token stays in this page's memory only; it isn't saved or sent anywhere
// except to Cesium ion.
const form = document.createElement("form");
const input = document.createElement("input");
input.type = "password";
input.placeholder = "Cesium ion access token";
input.autocomplete = "off";
const button = document.createElement("button");
button.textContent = "Add terrain";
form.append(input, button);
document.getElementById("controls")?.append(form);

form.addEventListener("submit", async (event) => {
	event.preventDefault();
	const token = input.value.trim();
	if (!token) return;
	viewer.destroy();
	viewer = createViewer("map", { ionToken: token });
	await flyToPlace(viewer, mountain, { range: 25_000, pitch: -20, duration: 0 });
});
