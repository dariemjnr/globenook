import { assertLonLat } from "./geo.js";
import { toJulianDate } from "./track.js";
import type { TrackSample } from "./types.js";

// A pair of quotes inside a quoted field leaves us in the same state.
function fields(row: string, line: number): string[] {
	const cells: string[] = [];
	let quoted = false;
	let start = 0;
	for (let i = 0; i <= row.length; i++) {
		if (row[i] === '"') quoted = !quoted;
		if (i < row.length && (quoted || row[i] !== ",")) continue;
		const cell = row.slice(start, i).trim();
		if (cell.includes('"')) {
			if (!/^"(?:[^"]|"")*"$/.test(cell)) {
				throw new RangeError(`line ${line}: invalid quoted field ${JSON.stringify(cell)}`);
			}
			cells.push(cell.slice(1, -1).replaceAll('""', '"').trim());
		} else {
			cells.push(cell);
		}
		start = i + 1;
	}
	return cells;
}

function readNumber(value: string, name: string, line: number): number {
	const number = Number(value);
	if (!Number.isFinite(number) || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) {
		throw new RangeError(`line ${line}: invalid ${name} ${JSON.stringify(value)}`);
	}
	return number;
}

/**
 * Reads one sample per nonblank line in file order. The first line names the
 * columns: ISO 8601 time, lon (lng or longitude), lat (latitude) and optional
 * height (alt or altitude) in meters. Column names are case-insensitive.
 * A blank height cell leaves `height` unset for that sample.
 * Quoted fields may contain commas and doubled quotes, but not line breaks.
 * Throws a `RangeError` with the line number for malformed data.
 */
export function parseTrackCsv(text: string): TrackSample[] {
	const rows = text.split(/\r?\n/);
	const header = rows.findIndex((row) => row.trim() !== "");
	if (header < 0) throw new RangeError("line 1: missing track CSV header");
	const names = fields(rows[header]!, header + 1).map((name) => name.toLowerCase());
	function required(...aliases: string[]): number {
		const index = names.findIndex((name) => aliases.includes(name));
		if (index < 0) throw new RangeError(`line ${header + 1}: missing ${aliases[0]} column`);
		return index;
	}
	const timeIndex = required("time");
	const lonIndex = required("lon", "lng", "longitude");
	const latIndex = required("lat", "latitude");
	const heightIndex = names.findIndex((name) => ["height", "alt", "altitude"].includes(name));

	const samples: TrackSample[] = [];
	for (let i = header + 1; i < rows.length; i++) {
		const row = rows[i]!;
		if (!row.trim()) continue;
		const line = i + 1;
		const cells = fields(row, line);
		if (cells.length !== names.length) {
			throw new RangeError(`line ${line}: expected ${names.length} fields, got ${cells.length}`);
		}
		const time = cells[timeIndex]!;
		try {
			toJulianDate(time);
		} catch {
			throw new RangeError(`line ${line}: invalid time ${JSON.stringify(time)}`);
		}
		const lon = readNumber(cells[lonIndex]!, "lon", line);
		const lat = readNumber(cells[latIndex]!, "lat", line);
		assertLonLat(lon, lat, `line ${line}`);
		const sample: TrackSample = { time, lon, lat };
		if (heightIndex >= 0 && cells[heightIndex] !== "") {
			sample.height = readNumber(cells[heightIndex]!, "height", line);
		}
		samples.push(sample);
	}
	return samples;
}
