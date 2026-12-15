// Bundles each example in examples/src with esbuild and copies the pages,
// the stylesheet and CesiumJS's static files into examples/dist.
import { build } from "esbuild";
import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const examples = join(root, "examples");
const out = join(examples, "dist");
const require = createRequire(import.meta.url);
const cesiumBuild = join(dirname(require.resolve("cesium/package.json")), "Build", "Cesium");

// places.ts holds shared data; every other file is one example.
const entries = (await readdir(join(examples, "src")))
	.filter((f) => f.endsWith(".ts") && f !== "places.ts")
	.map((f) => join(examples, "src", f));

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

await build({
	entryPoints: entries,
	outdir: out,
	bundle: true,
	splitting: true,
	format: "esm",
	target: "es2022",
	sourcemap: true,
	minify: process.argv.includes("--minify"),
	// Examples import "globenook" exactly as an app would; this points that
	// import at the source in this repository.
	alias: { globenook: join(root, "src", "index.ts") },
	// CesiumJS loads its workers and assets from here at run time.
	define: { CESIUM_BASE_URL: JSON.stringify("./cesium/") },
	logLevel: "warning",
});

for (const f of await readdir(examples)) {
	if (f.endsWith(".html") || f.endsWith(".css")) await cp(join(examples, f), join(out, f));
}
for (const dir of ["Assets", "ThirdParty", "Widgets", "Workers"]) {
	await cp(join(cesiumBuild, dir), join(out, "cesium", dir), { recursive: true });
}

console.log(`Built ${entries.length} examples into ${out}`);
