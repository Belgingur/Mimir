import { describe, expect, it, vi } from "vitest";
import {
  featureFilter,
  validateStyleMin,
  type StyleSpecification,
} from "@maplibre/maplibre-gl-style-spec";
import {
  ensureForecastReferenceLayers,
  FORECAST_REFERENCE_LAYER_IDS,
  GLACIER_OUTLINE_ATTRIBUTION,
  GLACIER_OUTLINE_DATA_URL,
  GLACIER_OUTLINE_SOURCE_ID,
  resolveWeatherBeforeId,
} from "../src/lib/mapLayerOrder";
import {
  FALLBACK_OUTLINE_LAYER_ID,
  OUTLINE_FALLBACK_STYLE,
} from "../src/lib/mapStartup";

/** Abridged positron layer stack, preserving the ordering that matters. */
const POSITRON_LAYERS = [
  { id: "background", type: "background" },
  {
    id: "water",
    type: "fill",
    source: "openmaptiles",
    "source-layer": "water",
  },
  {
    id: "landcover_glacier",
    type: "fill",
    source: "openmaptiles",
    "source-layer": "landcover",
  },
  {
    id: "waterway",
    type: "line",
    source: "openmaptiles",
    "source-layer": "waterway",
  },
  { id: "water_name", type: "symbol", "source-layer": "water_name" },
  { id: "building", type: "fill", "source-layer": "building" },
  {
    id: "highway_major_inner",
    type: "line",
    source: "openmaptiles",
    "source-layer": "transportation",
  },
  {
    id: "highway_name_other",
    type: "symbol",
    "source-layer": "transportation_name",
  },
  {
    id: "boundary_country_z5-",
    type: "line",
    source: "openmaptiles",
    "source-layer": "boundary",
  },
  { id: "place_other", type: "symbol", "source-layer": "place" },
  { id: "place_village", type: "symbol", "source-layer": "place" },
  { id: "place_city", type: "symbol", "source-layer": "place" },
  { id: "place_country_major", type: "symbol", "source-layer": "place" },
];

describe("resolveWeatherBeforeId", () => {
  it("anchors before the first place-label layer, not the first symbol layer", () => {
    // water_name and highway_name_other are symbol layers that come earlier,
    // but anchoring there would let roads and buildings paint over the weather.
    expect(resolveWeatherBeforeId({ layers: POSITRON_LAYERS })).toBe(
      "place_other",
    );
  });

  it("falls back to the first symbol layer when no place layer exists", () => {
    const layers = POSITRON_LAYERS.filter(
      (layer) => layer["source-layer"] !== "place",
    );
    expect(resolveWeatherBeforeId({ layers })).toBe("water_name");
  });

  it("returns undefined when the style has no symbol layers", () => {
    const layers = POSITRON_LAYERS.filter((layer) => layer.type !== "symbol");
    expect(resolveWeatherBeforeId({ layers })).toBeUndefined();
  });

  it("returns undefined for an unloaded or empty style", () => {
    expect(resolveWeatherBeforeId(null)).toBeUndefined();
    expect(resolveWeatherBeforeId(undefined)).toBeUndefined();
    expect(resolveWeatherBeforeId({})).toBeUndefined();
    expect(resolveWeatherBeforeId({ layers: [] })).toBeUndefined();
  });

  it("tracks a reordered style rather than a fixed id", () => {
    // A MapTiler style update that renames the first place layer must not leave
    // the overlay unanchored — the id is always read from the live style.
    const renamed = POSITRON_LAYERS.map((layer) =>
      layer.id === "place_other" ? { ...layer, id: "place_minor" } : layer,
    );
    expect(resolveWeatherBeforeId({ layers: renamed })).toBe("place_minor");
  });
});

describe("ensureForecastReferenceLayers", () => {
  function makeMap(layers = POSITRON_LAYERS) {
    const present = new Set<string>();
    const addLayer = vi.fn(
      (
        layer: {
          id: string;
          type?: string;
          source?: string;
          filter?: unknown;
          paint?: Record<string, unknown>;
        },
        _beforeId?: string,
      ) => {
        present.add(layer.id);
      },
    );
    const setLayoutProperty = vi.fn();
    const images = new Set<string>();
    const addImage = vi.fn((id: string) => {
      images.add(id);
    });
    const sources = new Set<string>();
    const addSource = vi.fn((id: string, _source: unknown) => {
      sources.add(id);
    });
    const map = {
      getStyle: () => ({ layers }),
      getSource: (id: string) => (sources.has(id) ? { id } : undefined),
      addSource,
      getLayer: (id: string) => (present.has(id) ? { id } : undefined),
      hasImage: (id: string) => images.has(id),
      addImage,
      addLayer,
      setLayoutProperty,
    };
    return {
      map: map as never,
      addLayer,
      addImage,
      addSource,
      setLayoutProperty,
    };
  }

  it("reuses basemap sources for all forecast reference details", () => {
    const { map, addLayer } = makeMap();

    const anchor = ensureForecastReferenceLayers(map, "place_other");

    expect(anchor).toBe(FORECAST_REFERENCE_LAYER_IDS.lakeFill);
    expect(addLayer.mock.calls.map(([layer]) => layer.id)).toEqual(
      Object.values(FORECAST_REFERENCE_LAYER_IDS),
    );
    expect(addLayer.mock.calls.every(([, beforeId]) => beforeId === "place_other"))
      .toBe(true);
    // Every layer but the glacier outline reuses the basemap's tiles.
    const tileLayers = addLayer.mock.calls.filter(
      ([layer]) => layer.id !== FORECAST_REFERENCE_LAYER_IDS.glacierOutline,
    );
    expect(
      tileLayers.every(([layer]) => layer.source === "openmaptiles"),
    ).toBe(true);
    expect(tileLayers.every(([layer]) => Array.isArray(layer.filter))).toBe(
      true,
    );
  });

  it("puts the forecast under the fallback style's own outline, which is all the reference there is", () => {
    // The fallback's tiles have no water, boundary or other OpenMapTiles
    // layer, so no reference layer can be added from them.
    const { map, addLayer } = makeMap(
      OUTLINE_FALLBACK_STYLE.layers as unknown as typeof POSITRON_LAYERS,
    );

    const anchor = ensureForecastReferenceLayers(map, undefined);

    expect(addLayer).not.toHaveBeenCalled();
    // Above the forecast, or an opaque layer (temperature) would hide it.
    expect(anchor).toBe(FALLBACK_OUTLINE_LAYER_ID);
  });

  it("returns no anchor for a style with neither the reference's sources nor the fallback's outline", () => {
    const { map } = makeMap([{ id: "background", type: "background" }] as never);
    expect(ensureForecastReferenceLayers(map, undefined)).toBeUndefined();
  });

  it("hides every basemap road and road-name layer, so roads look the same on every parameter", () => {
    const layers = [
      ...POSITRON_LAYERS,
      {
        id: "highway_minor",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
      },
      {
        id: "railway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        layout: { visibility: "none" },
      },
    ];
    const { map, setLayoutProperty } = makeMap(layers);
    ensureForecastReferenceLayers(map, "place_other");
    const hidden = setLayoutProperty.mock.calls
      .filter(([, property, value]) => property === "visibility" && value === "none")
      .map(([id]) => id);

    // Already hidden: left alone.
    expect(hidden).toEqual(
      expect.arrayContaining(["highway_major_inner", "highway_minor"]),
    );
    expect(hidden).not.toContain("railway");
    // Road names go too: they showed through the same gaps. Place labels stay.
    expect(hidden.filter((id) => !id.startsWith("boundary"))).toEqual([
      "highway_major_inner",
      "highway_name_other",
      "highway_minor",
    ]);
  });

  it("draws main roads from its first zoom and secondary roads from zoom 8", () => {
    const { map, addLayer } = makeMap();
    ensureForecastReferenceLayers(map, "place_other");
    const roadLayers = addLayer.mock.calls
      .map(([layer]) => layer as { id: string; filter?: unknown; minzoom?: number })
      .filter((layer) =>
        [FORECAST_REFERENCE_LAYER_IDS.roadHalo, FORECAST_REFERENCE_LAYER_IDS.road].includes(
          layer.id as never,
        ),
      );
    expect(roadLayers).toHaveLength(2);

    for (const layer of roadLayers) {
      const filter = featureFilter(layer.filter as never, "filter");
      const shown = (roadClass: string, zoom: number) =>
        zoom >= (layer.minzoom ?? 0) &&
        filter.filter(
          { zoom } as never,
          { type: 2, properties: { class: roadClass } } as never,
        );
      const first = layer.minzoom ?? 0;
      for (const roadClass of ["motorway", "trunk", "primary"]) {
        expect(shown(roadClass, first), `${layer.id} ${roadClass}`).toBe(true);
      }
      expect(shown("secondary", 7), layer.id).toBe(false);
      expect(shown("secondary", 8), layer.id).toBe(true);
      expect(shown("tertiary", 12), layer.id).toBe(false);
      expect(shown("minor", 12), layer.id).toBe(false);
      expect(first).toBeLessThanOrEqual(5);
    }
  });

  it("keeps lake shading inside polygons without an outward line blur", () => {
    const { map, addLayer } = makeMap();
    ensureForecastReferenceLayers(map, "place_other");
    const lakeLayers = addLayer.mock.calls
      .map(([layer]) => layer)
      .filter((layer) => JSON.stringify(layer.filter).includes('"lake"'));
    const fill = lakeLayers.find(
      (layer) => layer.id === FORECAST_REFERENCE_LAYER_IDS.lakeFill,
    );

    expect(lakeLayers).toHaveLength(1);
    expect(lakeLayers.every((layer) => layer.type === "fill")).toBe(true);
    expect(fill?.type).toBe("fill");
    expect(JSON.stringify(fill?.filter)).toContain("lake");
    expect(JSON.stringify(fill?.filter)).not.toContain("ocean");
    expect(fill?.paint?.["fill-opacity"]).toEqual(
      expect.arrayContaining(["interpolate", ["linear"], ["zoom"]]),
    );
  });

  it("marks glaciers with a wash alone, never a tile outline or a pattern", () => {
    const { map, addLayer, addImage } = makeMap();
    ensureForecastReferenceLayers(map, "place_other");
    ensureForecastReferenceLayers(map, "place_other");
    const glacierLayers = addLayer.mock.calls
      .map(([layer]) => layer)
      .filter((layer) => JSON.stringify(layer.filter).includes('"glacier"')) as {
      id: string;
      type?: string;
      "source-layer"?: string;
      paint?: Record<string, unknown>;
    }[];

    expect(glacierLayers.map((layer) => layer.id)).toEqual([
      FORECAST_REFERENCE_LAYER_IDS.glacierFill,
    ]);
    // The tiles cut glacier polygons at the tile edge: any line, or a fill's
    // antialiased edge, would draw the tile grid across the ice.
    expect(glacierLayers.every((layer) => layer.type === "fill")).toBe(true);
    expect(glacierLayers.every((layer) => layer.paint?.["fill-antialias"] === false)).toBe(true);
    expect(glacierLayers.every((layer) => layer["source-layer"] === "landcover")).toBe(true);
    // White dots on a weather map read as falling snow.
    expect(glacierLayers[0].paint?.["fill-pattern"]).toBeUndefined();
    expect(addImage).not.toHaveBeenCalled();
  });

  it("outlines glaciers from their own line file, credited, added once", () => {
    const { map, addLayer, addSource } = makeMap();
    ensureForecastReferenceLayers(map, "place_other");
    ensureForecastReferenceLayers(map, "place_other");
    const outline = addLayer.mock.calls
      .map(([layer]) => layer)
      .filter(
        (layer) => layer.id === FORECAST_REFERENCE_LAYER_IDS.glacierOutline,
      );

    expect(addSource).toHaveBeenCalledTimes(1);
    expect(addSource).toHaveBeenCalledWith(GLACIER_OUTLINE_SOURCE_ID, {
      type: "geojson",
      data: GLACIER_OUTLINE_DATA_URL,
      attribution: GLACIER_OUTLINE_ATTRIBUTION,
    });
    // CC BY 4.0: name the source, link the licence, say it was changed.
    expect(GLACIER_OUTLINE_ATTRIBUTION).toContain("Náttúrufræðistofnun");
    expect(GLACIER_OUTLINE_ATTRIBUTION).toContain(
      "https://creativecommons.org/licenses/by/4.0/",
    );
    expect(GLACIER_OUTLINE_ATTRIBUTION).toContain("simplified");
    expect(outline).toHaveLength(1);
    expect(outline[0].type).toBe("line");
    expect(outline[0].source).toBe(GLACIER_OUTLINE_SOURCE_ID);
  });

  it("produces layers the style spec accepts", () => {
    const { map, addLayer } = makeMap();
    ensureForecastReferenceLayers(map, "place_other");
    const style = {
      version: 8,
      sources: {
        openmaptiles: { type: "vector", url: "https://example.test/tiles.json" },
        [GLACIER_OUTLINE_SOURCE_ID]: { type: "geojson", data: GLACIER_OUTLINE_DATA_URL },
      },
      layers: addLayer.mock.calls.map(([layer]) => layer),
    } as unknown as StyleSpecification;
    expect(validateStyleMin(style)).toEqual([]);
  });

  it("excludes maritime boundaries while retaining land borders", () => {
    const { map, addLayer, setLayoutProperty } = makeMap();
    ensureForecastReferenceLayers(map, "place_other");
    const country = addLayer.mock.calls
      .map(([layer]) => layer)
      .find((layer) => layer.id === FORECAST_REFERENCE_LAYER_IDS.country);
    const filterText = JSON.stringify(country?.filter);

    expect(filterText).toContain("admin_level");
    expect(filterText).toContain("maritime");
    expect(filterText).toContain('"1"');
    expect(filterText).toContain('"true"');
    expect(setLayoutProperty).toHaveBeenCalledWith(
      "boundary_country_z5-",
      "visibility",
      "none",
    );
  });

  it("keeps zoom as the input of a top-level width interpolation", () => {
    const { map, addLayer } = makeMap();
    ensureForecastReferenceLayers(map, "place_other");

    for (const [layer] of addLayer.mock.calls) {
      const width = (
        layer as {
          paint?: { "line-width"?: unknown };
        }
      ).paint?.["line-width"];
      if (
        Array.isArray(width) &&
        JSON.stringify(width).includes('"zoom"')
      ) {
        expect(width[0], `${layer.id} line-width`).toBe("interpolate");
        expect(width[2]).toEqual(["zoom"]);
      }
    }
  });

  it("is idempotent across repeated style-ready notifications", () => {
    const { map, addLayer } = makeMap();
    ensureForecastReferenceLayers(map, "place_other");
    ensureForecastReferenceLayers(map, "place_other");
    expect(addLayer).toHaveBeenCalledTimes(
      Object.keys(FORECAST_REFERENCE_LAYER_IDS).length,
    );
  });

  it("returns undefined when the basemap exposes no compatible vector source", () => {
    const { map, addLayer } = makeMap([
      { id: "background", type: "background" },
      { id: "labels", type: "symbol" },
    ]);
    expect(ensureForecastReferenceLayers(map, "labels")).toBeUndefined();
    expect(addLayer).not.toHaveBeenCalled();
  });
});
