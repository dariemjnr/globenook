import { Cartesian3, Math as CesiumMath, Rectangle } from "cesium";
import type { Place } from "./types.js";

/** Mean Earth radius in meters, used for the spherical distance helpers. */
export const EARTH_RADIUS = 6_371_008.8;

/** Throws a `RangeError` unless `lon` and `lat` are valid degrees. */
export function assertLonLat(lon: number, lat: number, what = "place"): void {
	if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
		throw new RangeError(`${what}: longitude must be a number from -180 to 180, got ${lon}`);
	}
	if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
		throw new RangeError(`${what}: latitude must be a number from -90 to 90, got ${lat}`);
	}
}

/** Checks a place and returns its position on the WGS84 ellipsoid. */
export function toCartesian(place: Place): Cartesian3 {
	assertLonLat(place.lon, place.lat, place.name ?? "place");
	const height = place.height ?? 0;
	if (!Number.isFinite(height)) {
		throw new RangeError(`${place.name ?? "place"}: height must be a number, got ${height}`);
	}
	return Cartesian3.fromDegrees(place.lon, place.lat, height);
}

/**
 * Great-circle distance between two places in meters, on a sphere of
 * `EARTH_RADIUS`. Good to about 0.5%, which is plenty for examples and
 * labels; use `EllipsoidGeodesic` when you need survey accuracy.
 */
export function distanceBetween(a: Place, b: Place): number {
	assertLonLat(a.lon, a.lat, a.name ?? "first place");
	assertLonLat(b.lon, b.lat, b.name ?? "second place");
	const lat1 = CesiumMath.toRadians(a.lat);
	const lat2 = CesiumMath.toRadians(b.lat);
	const dLat = lat2 - lat1;
	const dLon = CesiumMath.toRadians(b.lon - a.lon);
	const h =
		Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
	return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The place reached by travelling `distance` meters from `start` along a
 * great circle, starting at `bearing` degrees clockwise from north.
 */
export function destinationPoint(start: Place, bearing: number, distance: number): Place {
	assertLonLat(start.lon, start.lat, start.name ?? "start");
	if (!Number.isFinite(bearing)) throw new RangeError(`bearing must be a number, got ${bearing}`);
	if (!Number.isFinite(distance) || distance < 0) {
		throw new RangeError(`distance must be a number of meters, 0 or more, got ${distance}`);
	}
	const angular = distance / EARTH_RADIUS;
	const theta = CesiumMath.toRadians(bearing);
	const lat1 = CesiumMath.toRadians(start.lat);
	const lon1 = CesiumMath.toRadians(start.lon);
	const lat2 = Math.asin(
		Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(theta),
	);
	const lon2 =
		lon1 +
		Math.atan2(
			Math.sin(theta) * Math.sin(angular) * Math.cos(lat1),
			Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
		);
	return {
		lon: normalizeLon(CesiumMath.toDegrees(lon2)),
		lat: CesiumMath.toDegrees(lat2),
		height: start.height ?? 0,
	};
}

/** Wraps a longitude into the range -180 to 180. */
export function normalizeLon(lon: number): number {
	const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
	return wrapped === -180 && lon > 0 ? 180 : wrapped;
}

/**
 * The smallest rectangle that holds every place, grown by `padding` (a
 * fraction of its size on each side, 0.1 by default). A single place gets a
 * rectangle of about `minSpan` degrees around it. When the places sit on
 * both sides of the 180th meridian and are closer together across it, the
 * rectangle crosses it too.
 */
export function boundsOf(places: readonly Place[], padding = 0.1, minSpan = 0.05): Rectangle {
	if (places.length === 0) throw new RangeError("boundsOf needs at least one place");
	if (!Number.isFinite(padding) || padding < 0) {
		throw new RangeError(`padding must be 0 or more, got ${padding}`);
	}
	let south = 90;
	let north = -90;
	const lons: number[] = [];
	for (const p of places) {
		assertLonLat(p.lon, p.lat, p.name ?? "place");
		south = Math.min(south, p.lat);
		north = Math.max(north, p.lat);
		lons.push(p.lon);
	}
	let [west, east] = lonRange(lons);
	let lonSpan = east >= west ? east - west : east + 360 - west;
	let latSpan = north - south;
	if (lonSpan < minSpan) {
		west -= (minSpan - lonSpan) / 2;
		east += (minSpan - lonSpan) / 2;
		lonSpan = minSpan;
	}
	if (latSpan < minSpan) {
		south -= (minSpan - latSpan) / 2;
		north += (minSpan - latSpan) / 2;
		latSpan = minSpan;
	}
	west -= lonSpan * padding;
	east += lonSpan * padding;
	south = Math.max(-90, south - latSpan * padding);
	north = Math.min(90, north + latSpan * padding);
	if (lonSpan * (1 + 2 * padding) >= 360) {
		west = -180;
		east = 180;
	} else {
		west = normalizeLon(west);
		east = normalizeLon(east);
	}
	return Rectangle.fromDegrees(west, south, east, north);
}

/**
 * Western and eastern edges of the shortest stretch of longitude holding
 * every value. West is greater than east when the stretch crosses 180.
 */
function lonRange(lons: number[]): [number, number] {
	const sorted = [...lons].sort((a, b) => a - b);
	const first = sorted[0] as number;
	const last = sorted[sorted.length - 1] as number;
	// The widest gap between neighbors (including the wrap-around gap) is the
	// part of the globe the rectangle should leave out.
	let gap = first + 360 - last;
	let west = first;
	let east = last;
	for (let i = 1; i < sorted.length; i++) {
		const prev = sorted[i - 1] as number;
		const cur = sorted[i] as number;
		if (cur - prev > gap) {
			gap = cur - prev;
			west = cur;
			east = prev;
		}
	}
	return [west, east];
}
