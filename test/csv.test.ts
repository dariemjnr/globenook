import { describe, expect, it } from "vitest";
import { parseTrackCsv, toCartesian, toJulianDate, trackPosition } from "../src/index.js";

const first = "2026-12-15T08:00:00Z";
const second = "2026-12-15T08:10:00Z";

describe("parseTrackCsv", () => {
	it("reads a track in file order and supplies positions to trackPosition", () => {
		const samples = parseTrackCsv(`time,lon,lat,height\n${first},-1.5,5,0\n${second},3,6,120.5\n`);
		expect(samples).toEqual([
			{ time: first, lon: -1.5, lat: 5, height: 0 },
			{ time: second, lon: 3, lat: 6, height: 120.5 },
		]);
		const position = trackPosition(samples);
		expect(position.getValue(toJulianDate(second))).toEqual(toCartesian(samples[1]!));
	});

	it("matches reordered headers and skips blank lines in a Windows export", () => {
		const csv = `\uFEFF Latitude , ALT ,Time,LnG\r\n  \r\n-8.5,2.5,${first},12\r\n`;
		expect(parseTrackCsv(csv)).toEqual([{ time: first, lon: 12, lat: -8.5, height: 2.5 }]);
	});

	it("accepts quoted fields, escaped quotes and extra columns", () => {
		const csv = `"time",note,longitude,lat,altitude\n"${first}","stop, ""A""","2",4,10`;
		expect(parseTrackCsv(csv)).toEqual([{ time: first, lon: 2, lat: 4, height: 10 }]);
	});

	it("omits height when the file has no height column", () => {
		expect(parseTrackCsv(`time,lon,lat\n${first},0,1`)).toStrictEqual([
			{ time: first, lon: 0, lat: 1 },
		]);
	});

	it.each(["", "   ", '""', '"  "'])("omits a blank height %j only on that row", (blank) => {
		const csv = `time,lon,lat,height\n${first},1,2,${blank}\n${second},3,4,0`;
		expect(parseTrackCsv(csv)).toStrictEqual([
			{ time: first, lon: 1, lat: 2 },
			{ time: second, lon: 3, lat: 4, height: 0 },
		]);
	});

	it("still checks the field count and nonempty heights after a blank cell", () => {
		const csv = `time,alt,lon,lat\n${first},,1,2\n`;
		expect(() => parseTrackCsv(csv + `${second},3,4`)).toThrow(/line 3: expected 4 fields/);
		expect(() => parseTrackCsv(csv + `${second},high,3,4`)).toThrow(/line 3: invalid height/);
	});

	it("names the missing column and the line containing the header", () => {
		expect(() => parseTrackCsv("\ntime,lon,height")).toThrow(/line 2.*lat/);
		expect(() => parseTrackCsv("")).toThrow(RangeError);
	});

	it.each(["", "12m", "NaN", "Infinity", "0xff"])("rejects invalid longitude %j", (value) => {
		const read = () => parseTrackCsv(`time,lon,lat\n\n${first},${value},5`);
		expect(read).toThrow(RangeError);
		expect(read).toThrow(`line 3: invalid lon ${JSON.stringify(value)}`);
	});

	it("reports the source line for a bad time, height or coordinate", () => {
		expect(() => parseTrackCsv("time,lon,lat\nnope,1,2")).toThrow(/line 2.*nope/);
		expect(() => parseTrackCsv(`time,lon,lat,alt\n${first},1,2,high`)).toThrow(/line 2.*high/);
		expect(() => parseTrackCsv(`time,lon,lat\n${first},1,91`)).toThrow(/line 2.*91/);
	});

	it("rejects malformed quotes and extra fields instead of shifting the columns", () => {
		expect(() => parseTrackCsv(`time,lon,lat\n${first},"1,2`)).toThrow(/line 2/);
		expect(() => parseTrackCsv(`time,lon,lat\n${first},1,5,2`)).toThrow(/line 2/);
	});
});
