// A tiny static file server for examples/dist, with no dependencies.
// Usage: node scripts/serve.js [port]   (default 8080, or the PORT variable)
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "examples", "dist");
const port = Number(process.argv[2] ?? process.env.PORT ?? 8080);

const types = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json",
	".geojson": "application/geo+json",
	".map": "application/json",
	".png": "image/png",
	".jpg": "image/jpeg",
	".gif": "image/gif",
	".svg": "image/svg+xml",
	".xml": "application/xml",
	".wasm": "application/wasm",
	".glb": "model/gltf-binary",
	".gltf": "model/gltf+json",
	".ktx2": "image/ktx2",
	".woff": "font/woff",
	".woff2": "font/woff2",
};

export function resolvePath(urlPath) {
	let path;
	try {
		path = decodeURIComponent(new URL(urlPath, "http://localhost").pathname);
	} catch {
		return null;
	}
	if (path.endsWith("/")) path += "index.html";
	const full = resolve(join(root, path));
	// Refuse anything outside examples/dist, such as /../package.json.
	return full === root || full.startsWith(root + sep) ? full : null;
}

const server = createServer(async (req, res) => {
	const file = req.method === "GET" || req.method === "HEAD" ? resolvePath(req.url ?? "/") : null;
	const info = file ? await stat(file).catch(() => null) : null;
	if (!file || !info?.isFile()) {
		res.writeHead(404, { "content-type": "text/plain" }).end("Not found\n");
		return;
	}
	res.writeHead(200, {
		"content-type": types[extname(file).toLowerCase()] ?? "application/octet-stream",
		"content-length": info.size,
	});
	if (req.method === "HEAD") res.end();
	else createReadStream(file).pipe(res);
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	server.listen(port, "127.0.0.1", () => {
		console.log(`Examples at http://127.0.0.1:${server.address().port}/`);
	});
}
