import {
	Cartographic,
	Clock,
	ClockRange,
	EntityCollection,
	JulianDate,
	LagrangePolynomialApproximation,
	LinearApproximation,
	Math as CesiumMath,
} from "cesium";
import { describe, expect, it } from "vitest";
import { addTrack, toJulianDate, trackInterval, trackPosition } from "../src/index.js";

// A made-up flight from Lagos towards Abuja, one sample every 10 minutes.
const flight = [
	{ time: "2026-12-15T08:00:00Z", lon: 3.3211, lat: 6.5774, height: 0 },
	{ time: "2026-12-15T08:10:00Z", lon: 4.1, lat: 7.3, height: 6000 },
	{ time: "2026-12-15T08:20:00Z", lon: 5.0, lat: 8.0, height: 10000 },
	{ time: "2026-12-15T08:30:00Z", lon: 6.0, lat: 8.5, height: 10000 },
	{ time: "2026-12-15T08:40:00Z", lon: 6.9, lat: 8.9, height: 4000 },
	{ time: "2026-12-15T08:50:00Z", lon: 7.2631, lat: 9.0068, height: 0 },
];

function degreesAt(p: ReturnType<typeof trackPosition>, iso: string) {
	const c = Cartographic.fromCartesian(p.getValue(JulianDate.fromIso8601(iso))!);
	return { lon: CesiumMath.toDegrees(c.longitude), lat: CesiumMath.toDegrees(c.latitude), height: c.height };
}

describe("toJulianDate", () => {
	it("accepts ISO strings, Dates and JulianDates", () => {
		const iso = "2026-12-15T08:00:00Z";
		const expected = JulianDate.fromIso8601(iso);
		expect(JulianDate.equals(toJulianDate(iso), expected)).toBe(true);
		expect(JulianDate.equals(toJulianDate(new Date(iso)), expected)).toBe(true);
		expect(JulianDate.equals(toJulianDate(expected), expected)).toBe(true);
	});
	it("copies a JulianDate rather than sharing it", () => {
		const d = JulianDate.now();
		expect(toJulianDate(d)).not.toBe(d);
	});
	it("rejects values that aren't times", () => {
		expect(() => toJulianDate("not a date")).toThrow(RangeError);
		expect(() => toJulianDate(new Date("nope"))).toThrow(RangeError);
		expect(() => toJulianDate(42 as unknown as string)).toThrow(RangeError);
	});
});

describe("trackInterval", () => {
	it("finds the first and last time, whatever the order", () => {
		const { start, stop } = trackInterval([...flight].reverse());
		expect(JulianDate.toIso8601(start, 0)).toBe("2026-12-15T08:00:00Z");
		expect(JulianDate.toIso8601(stop, 0)).toBe("2026-12-15T08:50:00Z");
	});
});

describe("trackPosition", () => {
	it("passes through every sample", () => {
		const p = trackPosition(flight);
		for (const s of flight) {
			const got = degreesAt(p, s.time);
			expect(got.lon).toBeCloseTo(s.lon, 6);
			expect(got.lat).toBeCloseTo(s.lat, 6);
			expect(got.height).toBeCloseTo(s.height, 2);
		}
	});
	it("moves between samples", () => {
		const got = degreesAt(trackPosition(flight), "2026-12-15T08:15:00Z");
		expect(got.lon).toBeGreaterThan(4.1);
		expect(got.lon).toBeLessThan(5.0);
	});
	it("holds still before the start and after the end", () => {
		const p = trackPosition(flight);
		expect(degreesAt(p, "2026-12-15T07:00:00Z").lon).toBeCloseTo(flight[0]!.lon, 6);
		expect(degreesAt(p, "2026-12-15T10:00:00Z").lon).toBeCloseTo(flight[5]!.lon, 6);
	});
	it("smooths with Lagrange interpolation when there are 4 or more samples", () => {
		expect(trackPosition(flight).interpolationAlgorithm).toBe(LagrangePolynomialApproximation);
		expect(trackPosition(flight.slice(0, 3)).interpolationAlgorithm).toBe(LinearApproximation);
	});
	it("needs two samples at different times", () => {
		expect(() => trackPosition(flight.slice(0, 1))).toThrow(/at least 2/);
		expect(() => trackPosition([flight[0]!, { ...flight[1]!, time: flight[0]!.time }])).toThrow(
			/share the time/,
		);
	});
	it("rejects a sample with a bad coordinate", () => {
		expect(() => trackPosition([flight[0]!, { ...flight[1]!, lat: 120 }])).toThrow(RangeError);
	});
});

describe("addTrack", () => {
	it("adds a moving entity that exists only during the track", () => {
		const target = { entities: new EntityCollection() };
		const e = addTrack(target, flight, { name: "Flight 1" });
		expect(target.entities.values).toEqual([e]);
		expect(e.name).toBe("Flight 1");
		expect(e.isAvailable(JulianDate.fromIso8601("2026-12-15T08:30:00Z"))).toBe(true);
		expect(e.isAvailable(JulianDate.fromIso8601("2026-12-15T09:30:00Z"))).toBe(false);
		expect(e.path).toBeDefined();
		expect(e.point).toBeDefined();
		expect(e.model).toBeUndefined();
		expect(e.orientation).toBeDefined();
	});
	it("sets the clock to play the track in a loop", () => {
		const clock = new Clock();
		addTrack({ entities: new EntityCollection(), clock }, flight, { speed: 120 });
		expect(JulianDate.toIso8601(clock.startTime, 0)).toBe("2026-12-15T08:00:00Z");
		expect(JulianDate.toIso8601(clock.stopTime, 0)).toBe("2026-12-15T08:50:00Z");
		expect(JulianDate.equals(clock.currentTime, clock.startTime)).toBe(true);
		expect(clock.clockRange).toBe(ClockRange.LOOP_STOP);
		expect(clock.multiplier).toBe(120);
		expect(clock.shouldAnimate).toBe(true);
	});
	it("leaves the clock alone when asked", () => {
		const clock = new Clock();
		const before = JulianDate.clone(clock.startTime);
		addTrack({ entities: new EntityCollection(), clock }, flight, { setClock: false });
		expect(JulianDate.equals(clock.startTime, before)).toBe(true);
	});
	it("shows a model instead of a dot when given one", () => {
		const e = addTrack({ entities: new EntityCollection() }, flight, { modelUrl: "plane.glb" });
		expect(e.point).toBeUndefined();
		expect(String(e.model!.uri!.getValue(JulianDate.now()))).toContain("plane.glb");
	});
	it("uses the trail length for the path", () => {
		const e = addTrack({ entities: new EntityCollection() }, flight, { trail: 600 });
		expect(e.path!.trailTime!.getValue(JulianDate.now())).toBe(600);
		expect(() => addTrack({ entities: new EntityCollection() }, flight, { trail: -1 })).toThrow(
			RangeError,
		);
	});
});
