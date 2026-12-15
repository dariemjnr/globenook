import {
	BoundingSphere,
	HeadingPitchRange,
	Math as CesiumMath,
	Matrix4,
	type Cartesian3,
	type Rectangle,
} from "cesium";
import { boundsOf, toCartesian } from "./geo.js";
import type { CameraTarget, Place } from "./types.js";

export interface FlyToPlaceOptions {
	/** Camera height above the place in meters. Defaults to 15 000. */
	range?: number;
	/** Degrees clockwise from north. Defaults to 0 (looking north). */
	heading?: number;
	/** Degrees; -90 looks straight down. Defaults to -45. */
	pitch?: number;
	/** Flight time in seconds; 0 jumps straight there. Defaults to 2. */
	duration?: number;
}

/**
 * Flies the camera to look at a place from `range` meters away. Resolves
 * `true` when the flight finishes and `false` if another flight or the user
 * cancels it.
 */
export function flyToPlace(
	target: CameraTarget,
	place: Place,
	options: FlyToPlaceOptions = {},
): Promise<boolean> {
	const center = toCartesian(place);
	const offset = new HeadingPitchRange(
		CesiumMath.toRadians(options.heading ?? 0),
		CesiumMath.toRadians(options.pitch ?? -45),
		options.range ?? 15_000,
	);
	const duration = options.duration ?? 2;
	return new Promise((resolve) => {
		if (duration === 0) {
			target.camera.lookAt(center, offset);
			// lookAt locks the camera to the point; release it so the user can move.
			target.camera.lookAtTransform(identity());
			resolve(true);
			return;
		}
		target.camera.flyToBoundingSphere(boundingSphereAt(center), {
			offset,
			duration,
			complete: () => resolve(true),
			cancel: () => resolve(false),
		});
	});
}

export interface FlyToPlacesOptions {
	/** Extra room around the places, as a fraction of their spread. Defaults to 0.15. */
	padding?: number;
	/** Flight time in seconds; 0 jumps straight there. Defaults to 2. */
	duration?: number;
}

/**
 * Flies the camera so every place is in view. Resolves like `flyToPlace`.
 */
export function flyToPlaces(
	target: CameraTarget,
	places: readonly Place[],
	options: FlyToPlacesOptions = {},
): Promise<boolean> {
	const destination: Rectangle = boundsOf(places, options.padding ?? 0.15);
	const duration = options.duration ?? 2;
	return new Promise((resolve) => {
		if (duration === 0) {
			target.camera.setView({ destination });
			resolve(true);
			return;
		}
		target.camera.flyTo({
			destination,
			duration,
			complete: () => resolve(true),
			cancel: () => resolve(false),
		});
	});
}

function boundingSphereAt(center: Cartesian3): BoundingSphere {
	return new BoundingSphere(center, 0);
}

function identity(): Matrix4 {
	return Matrix4.clone(Matrix4.IDENTITY);
}
