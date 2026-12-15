import {
	Cartesian2,
	Color,
	LabelStyle,
	type Cartesian3,
	type Entity,
} from "cesium";
import { destinationPoint, toCartesian } from "./geo.js";
import type { MapTarget, Place } from "./types.js";

/**
 * Points on a circle of `radius` meters around `center`, measured along the
 * ground, so the circle stays round on the globe at any size. The first
 * point is repeated at the end to close the ring.
 */
export function circlePositions(center: Place, radius: number, segments = 128): Cartesian3[] {
	if (!Number.isInteger(segments) || segments < 3) {
		throw new RangeError(`segments must be a whole number, 3 or more, got ${segments}`);
	}
	if (!Number.isFinite(radius) || radius <= 0) {
		throw new RangeError(`radius must be more than 0 meters, got ${radius}`);
	}
	const positions: Cartesian3[] = [];
	for (let i = 0; i <= segments; i++) {
		const bearing = (360 * (i % segments)) / segments;
		positions.push(toCartesian(destinationPoint(center, bearing, radius)));
	}
	return positions;
}

export interface RangeRingStyle {
	/** Ring color as a CSS color string. Defaults to `"#2f9e44"`. */
	color?: string;
	/** Line width in pixels. Defaults to 2. */
	width?: number;
	/** Label each ring with its distance. Defaults to `true`. */
	labels?: boolean;
	/** Turns meters into label text. Defaults to kilometers, like "25 km". */
	formatLabel?: (meters: number) => string;
}

/** Formats a distance in meters as kilometers, or meters under 1 km. */
export function formatDistance(meters: number): string {
	if (meters < 1000) return `${Math.round(meters)} m`;
	const km = meters / 1000;
	return `${Number.isInteger(km) ? km : km.toFixed(1)} km`;
}

/**
 * Adds a ring for each radius (in meters) around `center`, with an optional
 * distance label on the north side of each. Returns the ring entities and
 * the label entities.
 */
export function addRangeRings(
	target: MapTarget,
	center: Place,
	radii: readonly number[],
	style: RangeRingStyle = {},
): { rings: Entity[]; labels: Entity[] } {
	if (radii.length === 0) throw new RangeError("addRangeRings needs at least one radius");
	const rings = radii.map((r) => circlePositions(center, r));
	const color = Color.fromCssColorString(style.color ?? "#2f9e44");
	const format = style.formatLabel ?? formatDistance;

	const result = { rings: [] as Entity[], labels: [] as Entity[] };
	target.entities.suspendEvents();
	try {
		radii.forEach((radius, i) => {
			result.rings.push(
				target.entities.add({
					name: `${center.name ?? "Range"} ${format(radius)}`,
					polyline: { positions: rings[i], width: style.width ?? 2, material: color },
				}),
			);
			if (style.labels !== false) {
				result.labels.push(
					target.entities.add({
						position: toCartesian(destinationPoint(center, 0, radius)),
						label: {
							text: format(radius),
							font: "13px sans-serif",
							fillColor: color,
							outlineColor: Color.BLACK,
							outlineWidth: 3,
							style: LabelStyle.FILL_AND_OUTLINE,
							pixelOffset: new Cartesian2(0, -10),
						},
					}),
				);
			}
		});
	} finally {
		target.entities.resumeEvents();
	}
	return result;
}
