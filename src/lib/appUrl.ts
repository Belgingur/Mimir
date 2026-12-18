/**
 * Addresses of Mímir's own files (station lists, place names, icons, the
 * forecast catalog), resolved against the page rather than the site's root.
 *
 * A site can then serve Mímir from any folder: at https://example.org/ the
 * station list is https://example.org/data/stations-X.json, and at
 * https://example.org/maps/mimir/ it is
 * https://example.org/maps/mimir/data/stations-X.json. The build matches:
 * vite.config.ts sets a relative base, so the scripts and styles load from
 * the page's folder too.
 *
 * The result is a full address, not a relative one, because some of these
 * files are fetched outside the page: MapLibre loads GeoJSON in its own
 * worker, where a relative address would resolve against the worker's script.
 */

/** The page's own address, which every relative path is resolved against. */
function pageBase(): string {
  return globalThis.document?.baseURI ?? "http://localhost/";
}

/**
 * The full address of one of Mímir's files, given its path from the folder
 * index.html is in, without a leading slash: `appUrl("data/places.json")`.
 */
export function appUrl(path: string, base: string = pageBase()): string {
  return new URL(path, base).href;
}

/**
 * The folder index.html is served from, as a full address without a trailing
 * slash, e.g. `https://example.org/maps/mimir`.
 */
export function appFolderUrl(base: string = pageBase()): string {
  return appUrl("./", base).replace(/\/$/, "");
}
