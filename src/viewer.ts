import {
	Credit,
	ImageryLayer,
	Ion,
	OpenStreetMapImageryProvider,
	Terrain,
	Viewer,
	type ImageryProvider,
} from "cesium";

/** The public OpenStreetMap tile server. See `osmImagery` before relying on it. */
export const OSM_TILE_URL = "https://tile.openstreetmap.org/";

/** The attribution OpenStreetMap asks for on every map that shows its tiles. */
export const OSM_CREDIT = "© OpenStreetMap contributors";

export interface OsmImageryOptions {
	/** Tile server URL. Defaults to the public OpenStreetMap server. */
	url?: string;
	/** Credit shown on the map. Defaults to `OSM_CREDIT`. */
	credit?: string | Credit;
	/** Highest zoom level the server provides. Defaults to 19. */
	maximumLevel?: number;
}

/**
 * OpenStreetMap imagery with the attribution OpenStreetMap asks for. It
 * needs no account or token.
 *
 * The public server at `OSM_TILE_URL` is run by volunteers and its tile usage
 * policy allows light use only. It is fine for examples and trying things
 * out; for an app with real traffic, pass the `url` of your own tile server
 * or a commercial one.
 */
export function osmImagery(options: OsmImageryOptions = {}): OpenStreetMapImageryProvider {
	return new OpenStreetMapImageryProvider({
		url: options.url ?? OSM_TILE_URL,
		credit: options.credit ?? OSM_CREDIT,
		maximumLevel: options.maximumLevel ?? 19,
	});
}

/** Which imagery `createViewer` puts on the globe. */
export type ImageryChoice = "osm" | "ion" | "none" | ImageryProvider | ImageryLayer;

export interface CreateViewerOptions {
	/**
	 * `"osm"` (the default) for OpenStreetMap, `"ion"` for Cesium ion's world
	 * imagery (needs `ionToken`), `"none"` for a plain globe, or your own
	 * imagery provider or layer.
	 */
	imagery?: ImageryChoice;
	/**
	 * A Cesium ion access token. Optional: without one, the viewer uses no
	 * Cesium ion services. With one, the globe also gets Cesium World Terrain
	 * unless `terrain` is `false`.
	 */
	ionToken?: string;
	/**
	 * `true` for Cesium World Terrain (needs `ionToken`), `false` for a smooth
	 * ellipsoid, or your own `Terrain`. Defaults to `true` when there is a
	 * token and `false` when there isn't.
	 */
	terrain?: boolean | Terrain;
	/** Show the timeline and animation widgets. Defaults to `false`. */
	timeline?: boolean;
	/** Any other `Viewer` option, applied last. */
	viewer?: Viewer.ConstructorOptions;
}

/**
 * Builds the options `createViewer` passes to `new Viewer()`. Exposed so you
 * can inspect or change them before creating the viewer yourself.
 *
 * Throws when an option needs a Cesium ion token and none was given, rather
 * than letting the globe fail to load later.
 */
export function viewerOptions(options: CreateViewerOptions = {}): Viewer.ConstructorOptions {
	const token = options.ionToken?.trim() || undefined;
	const imagery = options.imagery ?? "osm";
	const terrain = options.terrain ?? token !== undefined;

	if (imagery === "ion" && token === undefined) {
		throw new Error('imagery "ion" needs an ionToken; use "osm" to run without one');
	}
	if (terrain === true && token === undefined) {
		throw new Error("terrain: true needs an ionToken; leave it out to use a smooth globe");
	}

	const result: Viewer.ConstructorOptions = {
		baseLayer: baseLayerFor(imagery),
		// These widgets use Cesium ion by default, so they are off unless asked for.
		baseLayerPicker: false,
		geocoder: false,
		animation: options.timeline ?? false,
		timeline: options.timeline ?? false,
		homeButton: true,
		sceneModePicker: true,
		navigationHelpButton: false,
		fullscreenButton: false,
	};
	if (terrain === true) {
		result.terrain = Terrain.fromWorldTerrain();
	} else if (terrain !== false) {
		result.terrain = terrain;
	}
	return { ...result, ...options.viewer };
}

function baseLayerFor(imagery: ImageryChoice): ImageryLayer | false {
	if (imagery === "none") return false;
	if (imagery === "osm") return new ImageryLayer(osmImagery());
	if (imagery === "ion") return ImageryLayer.fromWorldImagery({});
	if (imagery instanceof ImageryLayer) return imagery;
	return new ImageryLayer(imagery);
}

/**
 * Creates a CesiumJS `Viewer` that works without a Cesium ion token:
 * OpenStreetMap imagery, a smooth globe and no widgets that call Cesium ion.
 * Pass `ionToken` to add Cesium World Terrain.
 *
 * ```ts
 * const viewer = createViewer("map");
 * ```
 */
export function createViewer(
	container: string | Element,
	options: CreateViewerOptions = {},
): Viewer {
	const token = options.ionToken?.trim();
	if (token) Ion.defaultAccessToken = token;
	return new Viewer(container, viewerOptions(options));
}
