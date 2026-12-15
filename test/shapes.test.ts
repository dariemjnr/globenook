import { Cartographic, EntityCollection, JulianDate, Math as CesiumMath } from "cesium";
import { describe, expect, it } from "vitest";
import { addRangeRings, circlePositions, distanceBetween, formatDistance } from "../src/index.js";

const airport = { name: "Lagos airport", lon: 3.3211, lat: 6.5774 };

function toPlace(c: Parameters<typeof Cartographic.fromCartesian>[0]) {
	const g = Cartographic.fromCartesian(c);
	return { lon: CesiumMath.toDegrees(g.longitude), lat: CesiumMath.toDegrees(g.latitude) };
}

describe("circlePositions", () => {
	it("puts every point at the radius and closes the ring", () => {
		const ring = circlePositions(airport, 25_000, 36);
		expect(ring).toHaveLength(37);
		for (const p of ring) {
			expect(distanceBetween(airport, toPlace(p))).toBeCloseTo(25_000, 0);
		}
		expect(ring[0]!.equalsEpsilon(ring[36]!, 0, 1e-6)).toBe(true);
	});
	it("works across the 180th meridian and near a pole", () => {
		for (const center of [
			{ lon: 179.99, lat: 0 },
			{ lon: 0, lat: 89.9 },
		]) {
			for (const p of circlePositions(center, 50_000, 16)) {
				expect(distanceBetween(center, toPlace(p))).toBeCloseTo(50_000, -1);
			}
		}
	});
	it("rejects bad radii and segment counts", () => {
		expect(() => circlePositions(airport, 0)).toThrow(RangeError);
		expect(() => circlePositions(airport, 100, 2)).toThrow(RangeError);
		expect(() => circlePositions(airport, 100, 10.5)).toThrow(RangeError);
	});
});

describe("formatDistance", () => {
	it.each([
		[0, "0 m"],
		[999.4, "999 m"],
		[1000, "1 km"],
		[2500, "2.5 km"],
		[25_000, "25 km"],
	])("%s m reads %s", (m, text) => {
		expect(formatDistance(m)).toBe(text);
	});
});

describe("addRangeRings", () => {
	it("adds a ring and a label per radius", () => {
		const target = { entities: new EntityCollection() };
		const { rings, labels } = addRangeRings(target, airport, [10_000, 50_000]);
		expect(rings).toHaveLength(2);
		expect(labels).toHaveLength(2);
		expect(target.entities.values).toHaveLength(4);
		const now = JulianDate.now();
		expect(labels[1]!.label!.text!.getValue(now)).toBe("50 km");
		expect(rings[0]!.name).toBe("Lagos airport 10 km");
		// The label sits on the ring, due north of the center.
		const north = toPlace(labels[0]!.position!.getValue(now)!);
		expect(north.lon).toBeCloseTo(airport.lon, 6);
		expect(distanceBetween(airport, north)).toBeCloseTo(10_000, 0);
	});
	it("can leave labels out and use a custom format", () => {
		const target = { entities: new EntityCollection() };
		const r = addRangeRings(target, airport, [1852], {
			labels: false,
			formatLabel: (m) => `${m / 1852} NM`,
		});
		expect(r.labels).toHaveLength(0);
		expect(r.rings[0]!.name).toBe("Lagos airport 1 NM");
	});
	it("adds nothing for a bad radius", () => {
		const target = { entities: new EntityCollection() };
		expect(() => addRangeRings(target, airport, [1000, -5])).toThrow(RangeError);
		expect(target.entities.values).toHaveLength(0);
		expect(() => addRangeRings(target, airport, [])).toThrow(RangeError);
	});
});
