import {
	EllipsoidTerrainProvider,
	ImageryLayer,
	OpenStreetMapImageryProvider,
	Terrain,
	UrlTemplateImageryProvider,
} from "cesium";
import { describe, expect, it } from "vitest";
import { OSM_CREDIT, OSM_TILE_URL, osmImagery, viewerOptions } from "../src/index.js";

describe("osmImagery", () => {
	it("uses the public OpenStreetMap server and its attribution", () => {
		const p = osmImagery();
		expect(p).toBeInstanceOf(OpenStreetMapImageryProvider);
		expect(p.url.startsWith(OSM_TILE_URL)).toBe(true);
		expect(p.credit.html).toBe(OSM_CREDIT);
		expect(p.maximumLevel).toBe(19);
	});
	it("takes your own tile server", () => {
		const p = osmImagery({ url: "https://tiles.example.com/", credit: "Example", maximumLevel: 17 });
		expect(p.url.startsWith("https://tiles.example.com/")).toBe(true);
		expect(p.credit.html).toBe("Example");
		expect(p.maximumLevel).toBe(17);
	});
});

describe("viewerOptions", () => {
	it("needs no Cesium ion token by default", () => {
		const o = viewerOptions();
		expect(o.baseLayer).toBeInstanceOf(ImageryLayer);
		expect((o.baseLayer as ImageryLayer).imageryProvider).toBeInstanceOf(OpenStreetMapImageryProvider);
		expect(o.terrain).toBeUndefined();
		expect(o.terrainProvider).toBeUndefined();
		// Both widgets call Cesium ion unless configured otherwise.
		expect(o.baseLayerPicker).toBe(false);
		expect(o.geocoder).toBe(false);
		expect(o.timeline).toBe(false);
		expect(o.animation).toBe(false);
	});
	it("shows the timeline when asked", () => {
		const o = viewerOptions({ timeline: true });
		expect(o.timeline).toBe(true);
		expect(o.animation).toBe(true);
	});
	it("can leave the globe without imagery", () => {
		expect(viewerOptions({ imagery: "none" }).baseLayer).toBe(false);
	});
	it("accepts your own imagery provider or layer", () => {
		const provider = new UrlTemplateImageryProvider({ url: "https://tiles.example.com/{z}/{x}/{y}.png" });
		expect((viewerOptions({ imagery: provider }).baseLayer as ImageryLayer).imageryProvider).toBe(provider);
		const layer = new ImageryLayer(provider);
		expect(viewerOptions({ imagery: layer }).baseLayer).toBe(layer);
	});
	it("refuses Cesium ion features without a token", () => {
		expect(() => viewerOptions({ imagery: "ion" })).toThrow(/ionToken/);
		expect(() => viewerOptions({ terrain: true })).toThrow(/ionToken/);
		expect(() => viewerOptions({ terrain: true, ionToken: "   " })).toThrow(/ionToken/);
	});
	it("keeps terrain off with a token when asked", () => {
		expect(viewerOptions({ ionToken: "abc", terrain: false }).terrain).toBeUndefined();
	});
	it("accepts your own terrain", () => {
		const terrain = new Terrain(Promise.resolve(new EllipsoidTerrainProvider()));
		expect(viewerOptions({ terrain }).terrain).toBe(terrain);
	});
	it("applies extra Viewer options last", () => {
		const o = viewerOptions({ viewer: { geocoder: true, shadows: true } });
		expect(o.geocoder).toBe(true);
		expect(o.shadows).toBe(true);
	});
});
