import {
	Cartesian2,
	Color,
	HeightReference,
	LabelStyle,
	VerticalOrigin,
	type Entity,
} from "cesium";
import { toCartesian } from "./geo.js";
import type { MapTarget, Place } from "./types.js";

export interface MarkerStyle {
	/** Dot color as a CSS color string. Defaults to `"#e8590c"`. */
	color?: string;
	/** Dot size in pixels. Defaults to 10. */
	size?: number;
	/** Show each place's `name` as a label. Defaults to `true`. */
	labels?: boolean;
	/** Label font, as CSS. Defaults to `"14px sans-serif"`. */
	font?: string;
	/**
	 * Keep markers on the terrain surface instead of at `height`. Defaults to
	 * `false`, which also suits a globe without terrain.
	 */
	clampToGround?: boolean;
}

/**
 * Adds a dot, and a label when the place has a `name`, for each place.
 * Returns the new entities in the same order as `places`.
 *
 * Every place is checked first, so a bad coordinate adds nothing.
 */
export function addMarkers(
	target: MapTarget,
	places: readonly Place[],
	style: MarkerStyle = {},
): Entity[] {
	const positions = places.map((p) => toCartesian(p));
	const color = Color.fromCssColorString(style.color ?? "#e8590c");
	const size = style.size ?? 10;
	const heightReference = style.clampToGround
		? HeightReference.CLAMP_TO_GROUND
		: HeightReference.NONE;

	target.entities.suspendEvents();
	try {
		return places.map((place, i) =>
			target.entities.add({
				name: place.name,
				description: place.description,
				position: positions[i],
				point: {
					pixelSize: size,
					color,
					outlineColor: Color.WHITE,
					outlineWidth: 2,
					heightReference,
				},
				label:
					style.labels === false || !place.name
						? undefined
						: {
								text: place.name,
								font: style.font ?? "14px sans-serif",
								fillColor: Color.WHITE,
								outlineColor: Color.BLACK,
								outlineWidth: 3,
								style: LabelStyle.FILL_AND_OUTLINE,
								verticalOrigin: VerticalOrigin.BOTTOM,
								pixelOffset: new Cartesian2(0, -size),
								heightReference,
							},
			}),
		);
	} finally {
		target.entities.resumeEvents();
	}
}

/** A GeoJSON `FeatureCollection` of `Point` features. */
export interface PlaceFeatureCollection {
	type: "FeatureCollection";
	features: Array<{
		type: "Feature";
		geometry: { type: "Point"; coordinates: [number, number] | [number, number, number] };
		properties: Record<string, unknown>;
	}>;
}

/**
 * Turns places into a GeoJSON `FeatureCollection`, ready for
 * `GeoJsonDataSource.load` or for saving to a `.geojson` file. Each place's
 * `name` and `description` become feature properties, and a `height` becomes
 * the third coordinate.
 */
export function placesToGeoJson(places: readonly Place[]): PlaceFeatureCollection {
	return {
		type: "FeatureCollection",
		features: places.map((place) => {
			toCartesian(place); // checks the coordinates
			const properties: Record<string, unknown> = {};
			if (place.name !== undefined) properties.name = place.name;
			if (place.description !== undefined) properties.description = place.description;
			return {
				type: "Feature" as const,
				geometry: {
					type: "Point" as const,
					coordinates:
						place.height === undefined
							? ([place.lon, place.lat] as [number, number])
							: ([place.lon, place.lat, place.height] as [number, number, number]),
				},
				properties,
			};
		}),
	};
}
