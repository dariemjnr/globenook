import { addTrack, createViewer, flyToPlaces, type TrackSample } from "globenook";

const viewer = createViewer("map", { timeline: true });

// A made-up flight from Lagos to Accra: one position every 5 minutes.
// Real tracks often come from ADS-B data, a GPX file or a CSV export.
const flight: TrackSample[] = [
	{ time: "2026-01-10T09:00:00Z", lon: 3.3211, lat: 6.5774, height: 0 },
	{ time: "2026-01-10T09:05:00Z", lon: 2.95, lat: 6.45, height: 3_000 },
	{ time: "2026-01-10T09:10:00Z", lon: 2.4, lat: 6.3, height: 7_500 },
	{ time: "2026-01-10T09:15:00Z", lon: 1.8, lat: 6.12, height: 10_000 },
	{ time: "2026-01-10T09:20:00Z", lon: 1.15, lat: 5.95, height: 10_000 },
	{ time: "2026-01-10T09:25:00Z", lon: 0.55, lat: 5.82, height: 9_000 },
	{ time: "2026-01-10T09:30:00Z", lon: 0.05, lat: 5.7, height: 5_000 },
	{ time: "2026-01-10T09:35:00Z", lon: -0.17, lat: 5.6052, height: 0 },
];

// Adds the moving dot and its path, and sets the clock to play the flight
// in a loop at 30 times real speed.
const plane = addTrack(viewer, flight, { name: "Lagos to Accra", speed: 30 });

await flyToPlaces(viewer, flight, { padding: 0.3 });

// A button to follow the plane, or let the camera go.
const button = document.createElement("button");
button.textContent = "Follow the plane";
button.addEventListener("click", () => {
	const following = viewer.trackedEntity === plane;
	viewer.trackedEntity = following ? undefined : plane;
	button.textContent = following ? "Follow the plane" : "Stop following";
});
document.getElementById("controls")?.append(button);
