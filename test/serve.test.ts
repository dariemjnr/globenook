import { describe, expect, it } from "vitest";
// @ts-expect-error: a plain JavaScript script with no type declarations
import { resolvePath } from "../scripts/serve.js";

describe("examples server paths", () => {
	it("serves files inside examples/dist", () => {
		expect(resolvePath("/basic-globe.html")).toMatch(/examples[\\/]dist[\\/]basic-globe\.html$/);
		expect(resolvePath("/")).toMatch(/examples[\\/]dist[\\/]index\.html$/);
		expect(resolvePath("/cesium/Workers/x.js?v=1")).toMatch(/dist[\\/]cesium[\\/]Workers[\\/]x\.js$/);
	});
	it("never resolves outside examples/dist", () => {
		for (const path of [
			"/../package.json",
			"/%2e%2e/package.json",
			"/cesium/%2e%2e/%2e%2e/%2e%2e/package.json",
			"/..%2f..%2fpackage.json",
			"/%2F..%2F..%2Fpackage.json",
		]) {
			const full = resolvePath(path);
			if (full !== null) expect(full).toMatch(/examples[\\/]dist[\\/]/);
		}
	});
	it("refuses paths that can't be decoded", () => {
		expect(resolvePath("/%E0%A4%A")).toBeNull();
	});
});
