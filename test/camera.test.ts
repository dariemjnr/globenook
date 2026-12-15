import { Cartographic, Math as CesiumMath, Rectangle, type Camera } from "cesium";
import { describe, expect, it, vi } from "vitest";
import { flyToPlace, flyToPlaces } from "../src/index.js";

// The camera needs a WebGL scene, so these tests use a stand-in that
// records what the helpers ask of it.
function fakeCamera(finish: "complete" | "cancel" = "complete") {
	const calls: Record<string, unknown[]> = {};
	const record =
		(name: string) =>
		(...args: unknown[]) => {
			calls[name] = args;
			const opts = args[args.length - 1] as { complete?: () => void; cancel?: () => void } | undefined;
			opts?.[finish]?.();
		};
	const camera = {
		flyTo: vi.fn(record("flyTo")),
		flyToBoundingSphere: vi.fn(record("flyToBoundingSphere")),
		setView: vi.fn(record("setView")),
		lookAt: vi.fn(record("lookAt")),
		lookAtTransform: vi.fn(record("lookAtTransform")),
	};
	return { target: { camera: camera as unknown as Camera }, camera, calls };
}

const nairobi = { lon: 36.8219, lat: -1.2921 };

describe("flyToPlace", () => {
	it("flies to the place with the requested view", async () => {
		const { target, camera, calls } = fakeCamera();
		await expect(flyToPlace(target, nairobi, { range: 5000, pitch: -30, heading: 90, duration: 3 })).resolves.toBe(true);
		expect(camera.flyToBoundingSphere).toHaveBeenCalledOnce();
		const [sphere, opts] = calls.flyToBoundingSphere as [
			{ center: Parameters<typeof Cartographic.fromCartesian>[0] },
			{ offset: { heading: number; pitch: number; range: number }; duration: number },
		];
		const c = Cartographic.fromCartesian(sphere.center);
		expect(CesiumMath.toDegrees(c.longitude)).toBeCloseTo(nairobi.lon, 9);
		expect(opts.offset.range).toBe(5000);
		expect(CesiumMath.toDegrees(opts.offset.pitch)).toBeCloseTo(-30, 9);
		expect(CesiumMath.toDegrees(opts.offset.heading)).toBeCloseTo(90, 9);
		expect(opts.duration).toBe(3);
	});
	it("resolves false when the flight is cancelled", async () => {
		const { target } = fakeCamera("cancel");
		await expect(flyToPlace(target, nairobi)).resolves.toBe(false);
	});
	it("jumps straight there with duration 0 and leaves the camera free", async () => {
		const { target, camera } = fakeCamera();
		await expect(flyToPlace(target, nairobi, { duration: 0 })).resolves.toBe(true);
		expect(camera.lookAt).toHaveBeenCalledOnce();
		expect(camera.lookAtTransform).toHaveBeenCalledOnce();
		expect(camera.flyToBoundingSphere).not.toHaveBeenCalled();
	});
	it("rejects a bad place before moving the camera", () => {
		const { target, camera } = fakeCamera();
		expect(() => flyToPlace(target, { lon: 0, lat: 100 })).toThrow(RangeError);
		expect(camera.flyToBoundingSphere).not.toHaveBeenCalled();
	});
});

describe("flyToPlaces", () => {
	const places = [nairobi, { lon: 3.3792, lat: 6.5244 }];
	it("flies to a rectangle holding every place", async () => {
		const { target, calls } = fakeCamera();
		await expect(flyToPlaces(target, places)).resolves.toBe(true);
		const [opts] = calls.flyTo as [{ destination: Rectangle; duration: number }];
		for (const p of places) {
			expect(Rectangle.contains(opts.destination, Cartographic.fromDegrees(p.lon, p.lat))).toBe(true);
		}
		expect(opts.duration).toBe(2);
	});
	it("sets the view at once with duration 0", async () => {
		const { target, camera } = fakeCamera();
		await flyToPlaces(target, places, { duration: 0 });
		expect(camera.setView).toHaveBeenCalledOnce();
		expect(camera.flyTo).not.toHaveBeenCalled();
	});
});
