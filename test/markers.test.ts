import { Cartographic, EntityCollection, HeightReference, JulianDate, Math as CesiumMath } from "cesium";
import { describe, expect, it } from "vitest";
import { addMarkers, placesToGeoJson } from "../src/index.js";

const places = [
	{ name: "Lagos", lon: 3.3792, lat: 6.5244 },
	{ name: "Nairobi", lon: 36.8219, lat: -1.2921, description: "<p>Capital of Kenya</p>" },
	{ lon: 10, lat: 20, height: 300 },
];
const now = JulianDate.now();

describe("addMarkers", () => {
	it("adds one entity per place, in order, at the right position", () => {
		const target = { entities: new EntityCollection() };
		const added = addMarkers(target, places);
		expect(added).toHaveLength(3);
		expect(target.entities.values).toHaveLength(3);
		const c = Cartographic.fromCartesian(added[1]!.position!.getValue(now)!);
		expect(CesiumMath.toDegrees(c.longitude)).toBeCloseTo(36.8219, 9);
		expect(added[0]!.name).toBe("Lagos");
		expect((added[1]!.description as { getValue(t: JulianDate): string }).getValue(now)).toContain(
			"Kenya",
		);
	});
	it("labels only places with names", () => {
		const added = addMarkers({ entities: new EntityCollection() }, places);
		expect(added[0]!.label!.text!.getValue(now)).toBe("Lagos");
		expect(added[2]!.label).toBeUndefined();
	});
	it("can turn labels off and clamp to the ground", () => {
		const added = addMarkers({ entities: new EntityCollection() }, places, {
			labels: false,
			clampToGround: true,
			size: 14,
		});
		expect(added[0]!.label).toBeUndefined();
		expect(added[0]!.point!.heightReference!.getValue(now)).toBe(HeightReference.CLAMP_TO_GROUND);
		expect(added[0]!.point!.pixelSize!.getValue(now)).toBe(14);
	});
	it("adds nothing when one place is invalid", () => {
		const target = { entities: new EntityCollection() };
		expect(() => addMarkers(target, [...places, { lon: 200, lat: 0 }])).toThrow(RangeError);
		expect(target.entities.values).toHaveLength(0);
	});
});

describe("placesToGeoJson", () => {
	it("builds a FeatureCollection of points", () => {
		const fc = placesToGeoJson(places);
		expect(fc.type).toBe("FeatureCollection");
		expect(fc.features).toHaveLength(3);
		expect(fc.features[0]).toEqual({
			type: "Feature",
			geometry: { type: "Point", coordinates: [3.3792, 6.5244] },
			properties: { name: "Lagos" },
		});
		expect(fc.features[1]!.properties.description).toBe("<p>Capital of Kenya</p>");
		expect(fc.features[2]!.geometry.coordinates).toEqual([10, 20, 300]);
		expect(fc.features[2]!.properties).toEqual({});
	});
	it("is valid JSON", () => {
		expect(JSON.parse(JSON.stringify(placesToGeoJson(places)))).toEqual(placesToGeoJson(places));
	});
	it("rejects invalid places", () => {
		expect(() => placesToGeoJson([{ lon: 0, lat: -95 }])).toThrow(RangeError);
	});
});
