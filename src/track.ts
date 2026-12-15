import {
	ClockRange,
	Color,
	ExtrapolationType,
	JulianDate,
	LagrangePolynomialApproximation,
	PolylineGlowMaterialProperty,
	SampledPositionProperty,
	TimeInterval,
	TimeIntervalCollection,
	VelocityOrientationProperty,
	type Entity,
} from "cesium";
import { toCartesian } from "./geo.js";
import type { MapTarget, TrackSample } from "./types.js";

/** Converts a sample's time to a `JulianDate`, rejecting values that aren't times. */
export function toJulianDate(time: TrackSample["time"]): JulianDate {
	if (time instanceof JulianDate) return JulianDate.clone(time);
	if (time instanceof Date) {
		if (Number.isNaN(time.getTime())) throw new RangeError("track sample has an invalid Date");
		return JulianDate.fromDate(time);
	}
	if (typeof time === "string") {
		try {
			return JulianDate.fromIso8601(time);
		} catch {
			throw new RangeError(`track sample time is not an ISO 8601 date: ${JSON.stringify(time)}`);
		}
	}
	throw new RangeError("track sample time must be an ISO 8601 string, a Date or a JulianDate");
}

/** Track samples with their times converted, sorted from earliest to latest. */
function sortedSamples(samples: readonly TrackSample[]) {
	if (samples.length < 2) throw new RangeError("a track needs at least 2 samples");
	const converted = samples.map((s, i) => ({
		time: toJulianDate(s.time),
		position: toCartesian({ ...s, name: `track sample ${i}` }),
	}));
	converted.sort((a, b) => JulianDate.compare(a.time, b.time));
	for (let i = 1; i < converted.length; i++) {
		if (JulianDate.equals(converted[i - 1]!.time, converted[i]!.time)) {
			throw new RangeError(
				`two track samples share the time ${JulianDate.toIso8601(converted[i]!.time)}`,
			);
		}
	}
	return converted;
}

/** The first and last time of a track. */
export function trackInterval(samples: readonly TrackSample[]): { start: JulianDate; stop: JulianDate } {
	const sorted = sortedSamples(samples);
	return {
		start: JulianDate.clone(sorted[0]!.time),
		stop: JulianDate.clone(sorted[sorted.length - 1]!.time),
	};
}

/**
 * A position that moves through the samples over time, smoothed with
 * Lagrange interpolation when there are enough samples. Samples may be in
 * any order; two samples at the same time are an error.
 */
export function trackPosition(samples: readonly TrackSample[]): SampledPositionProperty {
	const sorted = sortedSamples(samples);
	const property = new SampledPositionProperty();
	property.addSamples(
		sorted.map((s) => s.time),
		sorted.map((s) => s.position),
	);
	if (sorted.length >= 4) {
		property.setInterpolationOptions({
			interpolationAlgorithm: LagrangePolynomialApproximation,
			interpolationDegree: Math.min(5, sorted.length - 1),
		});
	}
	// Hold the first and last position outside the track's time span.
	property.backwardExtrapolationType = ExtrapolationType.HOLD;
	property.forwardExtrapolationType = ExtrapolationType.HOLD;
	return property;
}

export interface AddTrackOptions {
	/** Entity name, shown in the info box. */
	name?: string;
	/** Line and dot color as a CSS color string. Defaults to `"#1c7ed6"`. */
	color?: string;
	/** Path width in pixels. Defaults to 3. */
	width?: number;
	/**
	 * How much path to draw behind the moving dot, in seconds. Defaults to
	 * the whole track.
	 */
	trail?: number;
	/**
	 * Set the clock to play the track: its start and stop times, looping, at
	 * `speed`. Defaults to `true`; needs a target with a clock.
	 */
	setClock?: boolean;
	/** Clock speed as a multiple of real time. Defaults to 60. */
	speed?: number;
	/** Start playing straight away. Defaults to `true`. */
	play?: boolean;
	/**
	 * A model to show instead of a dot, as a URL to a glTF or GLB file. The
	 * model turns to face the way it is moving.
	 */
	modelUrl?: string;
}

/**
 * Adds an entity that moves along the track, drawing its path as it goes,
 * and (by default) sets the clock to play the track in a loop.
 *
 * Returns the entity; set `viewer.trackedEntity` to it to follow it.
 */
export function addTrack(
	target: MapTarget,
	samples: readonly TrackSample[],
	options: AddTrackOptions = {},
): Entity {
	const position = trackPosition(samples);
	const { start, stop } = trackInterval(samples);
	const color = Color.fromCssColorString(options.color ?? "#1c7ed6");
	const span = JulianDate.secondsDifference(stop, start);
	const trail = options.trail ?? span;
	if (!Number.isFinite(trail) || trail < 0) {
		throw new RangeError(`trail must be 0 or more seconds, got ${options.trail}`);
	}

	const entity = target.entities.add({
		name: options.name,
		availability: new TimeIntervalCollection([new TimeInterval({ start, stop })]),
		position,
		orientation: new VelocityOrientationProperty(position),
		point: options.modelUrl
			? undefined
			: { pixelSize: 10, color, outlineColor: Color.WHITE, outlineWidth: 2 },
		model: options.modelUrl
			? { uri: options.modelUrl, minimumPixelSize: 48, maximumScale: 20_000 }
			: undefined,
		path: {
			leadTime: 0,
			trailTime: trail,
			width: options.width ?? 3,
			resolution: Math.max(1, Math.min(120, span / 200)),
			material: new PolylineGlowMaterialProperty({ color, glowPower: 0.15 }),
		},
	});

	if (options.setClock !== false && target.clock) {
		const clock = target.clock;
		clock.startTime = JulianDate.clone(start);
		clock.stopTime = JulianDate.clone(stop);
		clock.currentTime = JulianDate.clone(start);
		clock.clockRange = ClockRange.LOOP_STOP;
		clock.multiplier = options.speed ?? 60;
		clock.shouldAnimate = options.play ?? true;
	}
	return entity;
}
