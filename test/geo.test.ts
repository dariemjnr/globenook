import { Cartographic, EllipsoidGeodesic, Math as CesiumMath, Rectangle } from "cesium";
import { describe, expect, it } from "vitest";
import {
	assertLonLat,
	boundsOf,
	destinationPoint,
	distanceBetween,
	normalizeLon,
	toCartesian,
} from "../src/index.js";

const lagos = { name: "Lagos", lon: 3.3792, lat: 6.5244 };
const london = { name: "London", lon: -0.1276, lat: 51.5072 };

function degrees(r: Rectangle): [number, number, number, number] {
	return [r.west, r.south, r.east, r.north].map((v) => CesiumMath.toDegrees(v)) as [
		number,
		number,
		number,
		number,
	];
}

describe("assertLonLat", () => {
	it("accepts the edges of the valid range", () => {
		expect(() => assertLonLat(-180, -90)).not.toThrow();
		expect(() => assertLonLat(180, 90)).not.toThrow();
	});
	it.each([
		[181, 0],
		[-181, 0],
		[0, 91],
		[0, -91],
		[Number.NaN, 0],
		[0, Number.POSITIVE_INFINITY],
	])("rejects lon %s, lat %s", (lon, lat) => {
		expect(() => assertLonLat(lon, lat)).toThrow(RangeError);
	});
	it("names the place in the error", () => {
		expect(() => assertLonLat(0, 100, "Oslo")).toThrow(/Oslo: latitude/);
	});
});

describe("toCartesian", () => {
	it("round-trips through Cartographic", () => {
		const c = Cartographic.fromCartesian(toCartesian({ ...lagos, height: 1200 }));
		expect(CesiumMath.toDegrees(c.longitude)).toBeCloseTo(lagos.lon, 9);
		expect(CesiumMath.toDegrees(c.latitude)).toBeCloseTo(lagos.lat, 9);
		expect(c.height).toBeCloseTo(1200, 3);
	});
	it("rejects a height that isn't a number", () => {
		expect(() => toCartesian({ lon: 0, lat: 0, height: Number.NaN })).toThrow(/height/);
	});
});

describe("distanceBetween", () => {
	it("is zero for the same place", () => {
		expect(distanceBetween(lagos, lagos)).toBe(0);
	});
	it("is within 0.5% of the ellipsoid distance from Lagos to London", () => {
		const geodesic = new EllipsoidGeodesic(
			Cartographic.fromDegrees(lagos.lon, lagos.lat),
			Cartographic.fromDegrees(london.lon, london.lat),
		);
		const ratio = distanceBetween(lagos, london) / geodesic.surfaceDistance;
		expect(Math.abs(ratio - 1)).toBeLessThan(0.005);
	});
	it("is symmetric", () => {
		expect(distanceBetween(lagos, london)).toBeCloseTo(distanceBetween(london, lagos), 6);
	});
	it("handles the 180th meridian", () => {
		const a = { lon: 179.5, lat: 0 };
		const b = { lon: -179.5, lat: 0 };
		expect(distanceBetween(a, b) / 1000).toBeCloseTo(111.2, 0);
	});
});

describe("destinationPoint", () => {
	it("goes back the way it came", () => {
		const d = distanceBetween(lagos, london);
		const north = destinationPoint(lagos, 0, 100_000);
		expect(north.lon).toBeCloseTo(lagos.lon, 9);
		expect(north.lat).toBeGreaterThan(lagos.lat);
		expect(distanceBetween(lagos, north)).toBeCloseTo(100_000, 3);
		expect(d).toBeGreaterThan(0);
	});
	it("keeps the start height", () => {
		expect(destinationPoint({ ...lagos, height: 500 }, 90, 10).height).toBe(500);
	});
	it("wraps longitude across the 180th meridian", () => {
		const p = destinationPoint({ lon: 179.9, lat: 0 }, 90, 50_000);
		expect(p.lon).toBeLessThan(-179);
		expect(p.lon).toBeGreaterThanOrEqual(-180);
	});
	it("rejects a negative distance", () => {
		expect(() => destinationPoint(lagos, 0, -1)).toThrow(RangeError);
	});
});

describe("normalizeLon", () => {
	it.each([
		[0, 0],
		[180, 180],
		[-180, -180],
		[190, -170],
		[-190, 170],
		[540, 180],
		[720, 0],
	])("%s becomes %s", (input, expected) => {
		expect(normalizeLon(input)).toBeCloseTo(expected, 9);
	});
});

describe("boundsOf", () => {
	it("holds every place, with padding", () => {
		const r = boundsOf([lagos, london], 0.1);
		const [w, s, e, n] = degrees(r);
		expect(w).toBeLessThan(london.lon);
		expect(e).toBeGreaterThan(lagos.lon);
		expect(s).toBeLessThan(lagos.lat);
		expect(n).toBeGreaterThan(london.lat);
		for (const p of [lagos, london]) {
			expect(Rectangle.contains(r, Cartographic.fromDegrees(p.lon, p.lat))).toBe(true);
		}
	});
	it("gives a single place a small area around it", () => {
		const [w, s, e, n] = degrees(boundsOf([lagos], 0));
		expect(e - w).toBeCloseTo(0.05, 9);
		expect(n - s).toBeCloseTo(0.05, 9);
	});
	it("crosses the 180th meridian when that is shorter", () => {
		const fiji = { lon: 178.4, lat: -18.1 };
		const samoa = { lon: -171.8, lat: -13.8 };
		const r = boundsOf([fiji, samoa], 0);
		const [w, , e] = degrees(r);
		expect(w).toBeCloseTo(178.4, 6);
		expect(e).toBeCloseTo(-171.8, 6);
		expect(Rectangle.computeWidth(r)).toBeLessThan(CesiumMath.toRadians(15));
	});
	it("covers every longitude when the places are spread around the globe", () => {
		const r = boundsOf(
			[
				{ lon: -170, lat: 0 },
				{ lon: -50, lat: 0 },
				{ lon: 70, lat: 0 },
			],
			0.5,
		);
		const [w, , e] = degrees(r);
		expect(w).toBe(-180);
		expect(e).toBe(180);
	});
	it("keeps latitude within the poles", () => {
		const [, s, , n] = degrees(boundsOf([{ lon: 0, lat: 89 }, { lon: 1, lat: -89 }], 1));
		expect(s).toBeGreaterThanOrEqual(-90);
		expect(n).toBeLessThanOrEqual(90);
	});
	it("rejects an empty list and bad places", () => {
		expect(() => boundsOf([])).toThrow(RangeError);
		expect(() => boundsOf([{ lon: 0, lat: 95 }])).toThrow(RangeError);
	});
});
