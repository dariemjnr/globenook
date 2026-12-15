// Opens every example in headless Chrome, fails if a page throws an error
// or CesiumJS shows its error panel, and saves a screenshot of each page.
// CI runs this after `npm run examples:build` and uploads the screenshots.
//
//   node scripts/check-examples.js [output-folder]
//
// Needs Node.js 22 or newer (for the built-in WebSocket) and Chrome or
// Chromium; set CHROME to its path if it isn't found. WebGL runs on
// SwiftShader, Chrome's software renderer, so no GPU is needed.

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(process.argv[2] ?? "docs/screenshots");
const port = Number(process.env.PORT ?? 8099);
const WIDTH = 1200;
const HEIGHT = 760;
// Long enough for the camera flights (up to 4 seconds) and some tiles.
const SETTLE_MS = 9000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
	if (process.env.CHROME) return process.env.CHROME;
	for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
		if (spawnSync("which", [name]).status === 0) return name;
	}
	throw new Error("no Chrome or Chromium found; set CHROME");
}

function startChrome(profile) {
	const args = [
		"--headless=new",
		"--remote-debugging-port=0",
		`--user-data-dir=${profile}`,
		"--no-first-run",
		"--no-default-browser-check",
		"--hide-scrollbars",
		"--use-angle=swiftshader",
		"--enable-unsafe-swiftshader",
		`--window-size=${WIDTH},${HEIGHT}`,
		"about:blank",
	];
	// CI runners often can't start Chrome's sandbox; the pages are our own.
	if (process.env.CI) args.unshift("--no-sandbox");
	const chrome = spawn(findChrome(), args, { stdio: ["ignore", "ignore", "pipe"] });
	return new Promise((resolvePromise, reject) => {
		let err = "";
		const timer = setTimeout(() => reject(new Error(`Chrome did not start:\n${err}`)), 30000);
		chrome.stderr.setEncoding("utf8");
		chrome.stderr.on("data", (chunk) => {
			err += chunk;
			const m = /DevTools listening on (ws:\/\/\S+)/.exec(err);
			if (m) {
				clearTimeout(timer);
				resolvePromise({ chrome, browserUrl: m[1] });
			}
		});
		chrome.on("exit", (code) => reject(new Error(`Chrome exited (${code}):\n${err}`)));
	});
}

// A tiny DevTools protocol client.
async function connect(wsUrl) {
	const ws = new WebSocket(wsUrl);
	await new Promise((res, rej) => {
		ws.addEventListener("open", res, { once: true });
		ws.addEventListener("error", () => rej(new Error("could not connect to Chrome")), { once: true });
	});
	let nextId = 1;
	const pending = new Map();
	const listeners = new Map();
	ws.addEventListener("message", (e) => {
		const msg = JSON.parse(e.data);
		if (msg.id && pending.has(msg.id)) {
			const { res, rej } = pending.get(msg.id);
			pending.delete(msg.id);
			if (msg.error) rej(new Error(msg.error.message));
			else res(msg.result);
		} else if (msg.method) {
			for (const fn of listeners.get(msg.method) ?? []) fn(msg.params);
		}
	});
	return {
		send(method, params = {}) {
			const id = nextId++;
			ws.send(JSON.stringify({ id, method, params }));
			return new Promise((res, rej) => pending.set(id, { res, rej }));
		},
		on(method, fn) {
			listeners.set(method, [...(listeners.get(method) ?? []), fn]);
		},
		once(method) {
			return new Promise((res) => {
				const fn = (params) => {
					listeners.set(method, (listeners.get(method) ?? []).filter((f) => f !== fn));
					res(params);
				};
				this.on(method, fn);
			});
		},
		close() {
			ws.close();
		},
	};
}

async function pageUrl(browserUrl) {
	const { host } = new URL(browserUrl);
	const list = await (await fetch(`http://${host}/json/list`)).json();
	const target = list.find((t) => t.type === "page");
	if (!target) throw new Error("Chrome has no page open");
	return target.webSocketDebuggerUrl;
}

async function waitForServer() {
	for (let i = 0; i < 50; i++) {
		try {
			if ((await fetch(`http://127.0.0.1:${port}/index.html`)).ok) return;
		} catch {
			// not listening yet
		}
		await sleep(100);
	}
	throw new Error("the examples server did not start");
}

async function main() {
	const pages = readdirSync(join(root, "examples", "dist"))
		.filter((f) => f.endsWith(".html") && f !== "index.html")
		.sort();
	if (pages.length === 0) throw new Error("no examples found; run npm run examples:build first");

	const server = spawn(process.execPath, [join(root, "scripts", "serve.js"), String(port)], {
		stdio: "inherit",
	});
	const profile = mkdtempSync(join(tmpdir(), "globenook-examples-"));
	let chrome;
	const failures = [];
	try {
		await waitForServer();
		let browserUrl;
		({ chrome, browserUrl } = await startChrome(profile));
		const page = await connect(await pageUrl(browserUrl));
		const errors = [];
		page.on("Runtime.exceptionThrown", ({ exceptionDetails: d }) => {
			errors.push(d.exception?.description ?? d.text);
		});
		page.on("Runtime.consoleAPICalled", ({ type, args }) => {
			if (type === "error") errors.push(args.map((a) => a.value ?? a.description).join(" "));
		});
		await page.send("Page.enable");
		await page.send("Runtime.enable");
		await page.send("Emulation.setDeviceMetricsOverride", {
			width: WIDTH,
			height: HEIGHT,
			deviceScaleFactor: 1,
			mobile: false,
		});
		mkdirSync(out, { recursive: true });

		for (const file of pages) {
			errors.length = 0;
			const loaded = page.once("Page.loadEventFired");
			await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/${file}` });
			await loaded;
			await sleep(SETTLE_MS);
			const { result } = await page.send("Runtime.evaluate", {
				returnByValue: true,
				expression: `(() => {
					const panel = document.querySelector(".cesium-widget-errorPanel");
					const canvas = document.querySelector(".cesium-widget canvas");
					return {
						errorPanel: panel ? panel.textContent.trim().slice(0, 300) : null,
						canvas: canvas ? canvas.width * canvas.height : 0,
					};
				})()`,
			});
			const shot = await page.send("Page.captureScreenshot", { format: "png" });
			const name = file.replace(/\.html$/, ".png");
			writeFileSync(join(out, name), Buffer.from(shot.data, "base64"));

			const problems = [...errors];
			if (result.value.errorPanel) problems.push(`CesiumJS error panel: ${result.value.errorPanel}`);
			if (!result.value.canvas) problems.push("no globe canvas on the page");
			if (problems.length) {
				failures.push(file);
				console.error(`FAIL ${file}\n  ${problems.join("\n  ")}`);
			} else {
				console.log(`ok   ${file} (screenshot ${name})`);
			}
		}
		page.close();
	} finally {
		if (chrome && chrome.exitCode === null) {
			const exited = new Promise((r) => chrome.on("exit", r));
			chrome.kill();
			await Promise.race([exited, sleep(5000)]);
		}
		server.kill();
		try {
			rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
		} catch (err) {
			console.error(`could not remove ${profile}: ${err.message}`);
		}
	}
	if (failures.length) {
		console.error(`${failures.length} of ${pages.length} examples failed`);
		process.exit(1);
	}
	console.log(`all ${pages.length} examples loaded without errors`);
}

main().catch((err) => {
	console.error(`check-examples: ${err.message}`);
	process.exit(1);
});
