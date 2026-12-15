import type { Camera, Clock, EntityCollection, JulianDate } from "cesium";

/** A point on the globe in degrees, with an optional height in meters. */
export interface Place {
	/** Longitude in degrees, from -180 to 180. */
	lon: number;
	/** Latitude in degrees, from -90 to 90. */
	lat: number;
	/** Height above the ellipsoid in meters. Defaults to 0. */
	height?: number;
	/** Shown as a label by `addMarkers`, and used as the entity name. */
	name?: string;
	/** HTML shown in the info box when the entity is picked. */
	description?: string;
}

/** One reading of a moving object: where it was, and when. */
export interface TrackSample {
	/** An ISO 8601 string, a `Date` or a `JulianDate`. */
	time: string | Date | JulianDate;
	lon: number;
	lat: number;
	/** Height above the ellipsoid in meters. Defaults to 0. */
	height?: number;
}

/**
 * Anything the helpers can draw on. A CesiumJS `Viewer` fits, and so does a
 * plain object holding an `EntityCollection`, which keeps the helpers usable
 * (and testable) without a WebGL canvas.
 */
export interface MapTarget {
	entities: EntityCollection;
	clock?: Clock;
}

/** Anything with a camera, such as a `Viewer` or a `Scene`. */
export interface CameraTarget {
	camera: Camera;
}
