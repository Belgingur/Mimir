#!/usr/bin/env node
/**
 * Build-time converter: glacier polygons → public/data/glacier-outlines.geojson
 *
 * The map draws a thin outline around each ice cap from this file
 * (src/lib/mapLayerOrder.ts). The basemap's own glacier polygons can't be
 * outlined: its tiles cut them exactly at the tile edge, so an outline would
 * trace the tile grid across every ice cap.
 *
 * The default source is the Icelandic IS 50V hydrography layer (vatnafar_flakar,
 * surface-water type 4 = glacier), outlined from Sentinel-2 imagery and served
 * by Náttúrufræðistofnun Íslands over an open WFS. Licence: CC BY 4.0; the map
 * credits it as "IS 50V Vatnafar, Náttúrufræðistofnun". Any polygon GeoJSON in
 * WGS 84 can be converted instead with --src.
 *
 * This runs offline and its output is committed, so a normal `npm run build`
 * never touches the network. Re-run it only to refresh the dataset:
 *
 *   node scripts/build-glacier-outlines.mjs                  # fetch IS 50V, convert
 *   node scripts/build-glacier-outlines.mjs --src ice.geojson
 *
 * Output: one MultiLineString feature per glacier, holding its outer edge and
 * the edges of its nunataks. Lines rather than polygons, so the map's own
 * tiling clips them without drawing a false edge along a tile border. The
 * collection carries the credit CC BY 4.0 asks for in "attribution" and
 * "license" members, so the file names its source wherever it is copied;
 * pass --attribution with --src to credit another source.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const SOURCE_URL =
  "https://gis.lmi.is/geoserver/IS_50V/wfs?service=WFS&version=2.0.0" +
  "&request=GetFeature&typeNames=IS_50V:vatnafar_flakar" +
  "&CQL_FILTER=fitjuflokkur=701%20AND%20yfirbordsvatn=4" +
  "&outputFormat=application/json&srsName=EPSG:4326";

/** Douglas–Peucker tolerance in metres; under a pixel at the closest zoom. */
const SIMPLIFY_METRES = 20;
/** Rings smaller than this (km²) are dropped: invisible at forecast zooms. */
const MIN_RING_KM2 = 0.1;
/** 4 decimals ≈ 11 m, the precision the source is served at. */
const COORD_DECIMALS = 4;

const IS50V_ATTRIBUTION =
  "IS 50V Vatnafar, Náttúrufræðistofnun Íslands " +
  "(https://www.natt.is/en/resources/open-data); simplified to " +
  `${SIMPLIFY_METRES} m, rings under ${MIN_RING_KM2} km² dropped`;
const LICENSE = "CC BY 4.0, https://creativecommons.org/licenses/by/4.0/";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = resolve(repoRoot, "public/data/glacier-outlines.geojson");

function parseArgs(argv) {
  const args = { src: null, attribution: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--src") args.src = argv[++i];
    else if (argv[i] === "--attribution") args.attribution = argv[++i];
  }
  return args;
}

async function loadGeoJSON(src) {
  if (src) {
    console.log(`[build-glacier-outlines] reading ${src}`);
    return JSON.parse(readFileSync(resolve(process.cwd(), src), "utf8"));
  }
  console.log(`[build-glacier-outlines] fetching ${SOURCE_URL}`);
  const resp = await fetch(SOURCE_URL);
  if (!resp.ok) {
    throw new Error(`fetch failed: ${resp.status} ${resp.statusText}`);
  }
  return resp.json();
}

/** Project to local metres around the ring's first point (equirectangular). */
function toMetres(ring) {
  const k = Math.cos((ring[0][1] * Math.PI) / 180);
  return ring.map(([lon, lat]) => [lon * 111320 * k, lat * 110574]);
}

function ringAreaKm2(ring) {
  const p = toMetres(ring);
  let sum = 0;
  for (let i = 0; i < p.length - 1; i++) {
    sum += p[i][0] * p[i + 1][1] - p[i + 1][0] * p[i][1];
  }
  return Math.abs(sum) / 2 / 1e6;
}

function simplify(ring, tolerance) {
  if (ring.length < 4) return ring;
  const p = toMetres(ring);
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = p[a];
    const dx = p[b][0] - ax;
    const dy = p[b][1] - ay;
    const len = Math.hypot(dx, dy);
    let best = 0;
    let index = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = p[i];
      // A closed ring starts and ends on one point, so len can be 0.
      const d =
        len > 0
          ? Math.abs(dy * (x - ax) - dx * (y - ay)) / len
          : Math.hypot(x - ax, y - ay);
      if (d > best) {
        best = d;
        index = i;
      }
    }
    if (index >= 0 && best > tolerance) {
      keep[index] = 1;
      stack.push([a, index], [index, b]);
    }
  }
  return ring.filter((_, i) => keep[i]);
}

const round = (value) => Number(value.toFixed(COORD_DECIMALS));

function convert(geojson) {
  const features = [];
  let vertices = 0;
  for (const feature of geojson.features ?? []) {
    const geometry = feature.geometry;
    if (!geometry) continue;
    const polygons =
      geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : geometry.type === "Polygon"
          ? [geometry.coordinates]
          : [];
    const lines = [];
    for (const polygon of polygons) {
      for (const ring of polygon) {
        if (ring.length < 4 || ringAreaKm2(ring) < MIN_RING_KM2) continue;
        const line = simplify(ring, SIMPLIFY_METRES).map(([lon, lat]) => [
          round(lon),
          round(lat),
        ]);
        if (line.length >= 4) lines.push(line);
      }
    }
    if (!lines.length) continue;
    vertices += lines.reduce((n, line) => n + line.length, 0);
    features.push({
      type: "Feature",
      properties: {},
      geometry: { type: "MultiLineString", coordinates: lines },
    });
  }
  return { features, vertices };
}

const args = parseArgs(process.argv.slice(2));
const geojson = await loadGeoJSON(args.src);
const { features, vertices } = convert(geojson);
const json = JSON.stringify({
  type: "FeatureCollection",
  attribution: args.attribution ?? IS50V_ATTRIBUTION,
  license: LICENSE,
  features,
});
writeFileSync(outPath, json + "\n");
console.log(
  `[build-glacier-outlines] ${geojson.features?.length ?? 0} polygons → ` +
    `${features.length} outlines, ${vertices} vertices, ` +
    `${Math.round(json.length / 1024)} KB → ${outPath}`,
);
