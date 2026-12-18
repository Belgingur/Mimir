# Mímir by Belgingur

[![CI](https://github.com/belgingur/Mimir/actions/workflows/ci.yml/badge.svg)](https://github.com/belgingur/Mimir/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Mímir is a browser-based weather map viewer built with [MapLibre GL](https://maplibre.org/), [deck.gl](https://deck.gl/), and [WeatherLayers GL](https://weatherlayers.com/). It renders forecast layers from WeatherLayers-compatible WebP tile datasets and provides timeline playback, layer controls, wind visualisations, localisation, and optional wavegram popups.

![example-view.png](docs/example-view.png)

This repository contains the frontend viewer only. It does not include Belgingur production data, private services, or data-generation pipelines. To use it with meaningful forecast layers you will need to provide your own compatible data service or local `public/forecast-data` dataset. See [Forecast Data](#forecast-data).

## ⚠️ Dependency Licensing Note

This project depends on [WeatherLayers GL](https://weatherlayers.com/), which is a **commercial library** with its own license. The MIT license in this repository covers only Mímir's own source code. To use or distribute this application you must obtain a valid WeatherLayers GL license separately.

## Features

- MapLibre basemap with deck.gl and WeatherLayers overlays
- Forecast layer groups for temperature, wind, precipitation, cloud cover, snow depth, and waves
- Timeline playback across forecast frames
- Wind arrows, particles, and streamlines
- Iconography view for compact weather symbols at cities or stations
- Optional GWES-style wavegram popups when a wavegram service is configured
- Localised UI for English, Icelandic, Faroese, Polish, Spanish, Portuguese.
- TypeScript source with Vitest coverage for controller and library behaviour

## Known Limitations

- **Firefox**: Wind particles require WebGL2 and are not supported in Firefox. Use arrows or streamlines as alternatives.
- **Wavegrams**: Wavegram popups call the Belgingur API by default (`https://wod.belgingur.is`). Override with `VITE_BELGINGUR_BASE_URL` if needed. See [Wavegram Service](#wavegram-service).
- **Data pipeline not included**: Mímir is a viewer for prepared WeatherLayers-compatible datasets, not a complete forecasting pipeline.

## Requirements

- Node.js 26
- npm
- A [MapTiler](https://www.maptiler.com/) API key for the Positron basemap
- A WeatherLayers GL license

## Quick Start

```bash
npm install
cp .env.example .env          # fill in your keys
npm run dev
```

Open `http://localhost:5173` in your browser.

Without a forecast dataset the app shell and basemap will load, but weather layers need compatible catalog and WebP frame files. See [Forecast Data](#forecast-data).

## Configuration

Environment variables are read by Vite and must use the `VITE_` prefix. Copy `.env.example` to `.env` for local development - this file is gitignored.

| Variable                  | Required | Description                                                                                                                       |
| ------------------------- | -------: | --------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_MAPTILER_KEY`       |      Yes | MapTiler key for the Positron basemap style.                                                                                      |
| `VITE_INHOUSE_ROOT`       |       No | Origin prefix for forecast data requests. Defaults to same-origin. Set to a CDN or API origin without appending `/forecast-data`. |
| `FORECAST_DATA_PROXY`     |       No | Local testing only: an origin whose `/forecast-data` the dev and preview servers proxy, so a local build shows that server's current forecasts. The origin needs no CORS headers. Never in the bundle. |
| `VITE_BELGINGUR_BASE_URL` |       No | Base URL for wavegram PNG endpoints. Defaults to `https://wod.belgingur.is`. Set to empty to disable outbound wavegram calls.     |
| `VITE_WOD_API_USER`       |       No | Enables the optional [meteogram](#meteogram) feature (needs `VITE_WOD_API_PASSWORD` too). WOD deployment username.                |
| `VITE_WOD_API_PASSWORD`   |       No | Enables the optional [meteogram](#meteogram) feature (needs `VITE_WOD_API_USER` too). WOD deployment password.                    |
| `VITE_METEOGRAM_API_BASE` |       No | Origin of the WOD API the bundled meteogram widget talks to. Defaults to `https://wod-odinn.belgingur.is` (a legacy `VITE_METEOGRAM_EMBED_URL` is honoured via its origin). |

**The `VITE_WOD_*` values are public.** Vite writes every `VITE_*` value into the JavaScript it builds, so anyone who loads the site can read `VITE_WOD_API_USER` and `VITE_WOD_API_PASSWORD` from it. Use a dedicated, read-only account with a request quota for them, never a personal or privileged one.

## Scripts

```bash
npm run dev            # start Vite dev server
npm run build          # type-check and build production assets
npm run preview        # preview a production build
npm test               # run Vitest once
npm run test:coverage  # run tests with coverage
npm run test:watch     # run tests in watch mode
```

## Forecast Data

Mímir expects forecast data under a `forecast-data` catalog. In local development this means placing files under `public/forecast-data/`. If `VITE_INHOUSE_ROOT` is set, requests go to that origin instead; otherwise they go to `forecast-data/` in the folder Mímir is served from.

To test locally against a live data server instead, set `FORECAST_DATA_PROXY` to its origin in `.env` and run `npm run dev` or `npm run preview`. Those servers then fetch `/forecast-data` from it, and `public/forecast-data/` is ignored.

The conversion scripts write to `<out-root>/forecast-data/`; copy that directory's contents into `public/forecast-data/` for local development (the sample dataset in this repo follows that layout directly).

### Sample Dataset

This repository includes a small sample dataset under `public/forecast-data/` so the viewer works out of the box after `npm run dev`. It contains:

- **GFS** — 8 variables (temperature, wind speed/direction, precipitation, cloud cover, snow depth, snow fraction, and a combined 10 m wind U/V vector layer) for analysis time `2026-05-25_00`, 31 hourly frames (the first 30 hours)
- **GWES** — 3 wave variables (significant wave height, primary wave mean period, primary wave direction) for analysis time `2026-05-25_00`, 31 hourly frames (the first 30 hours)

> **Note:** This is a fixed-date, single-analysis-run dataset intended for testing and demonstration only. Today is past its last frame, so the viewer opens on that frame. It is not updated and should be replaced with real operational data for production use. See [`scripts/`](scripts/) for tools to convert your own NetCDF output into this format.

### Directory Structure

```text
public/forecast-data/
  models.json
  <model>/
    analyses.json
    <analysis>/
      variables.json
      <variable>/
        manifest.json
        <frame files>
```

### Catalog Files

`models.json` - lists available models:

```json
{
  "schemaVersion": 1,
  "models": [
    {
      "id": "REGIONAL",
      "title": "My regional model",
      "resolution_km": 2.5,
      "bbox": { "west": -26.5, "south": 62.6, "east": -11.5, "north": 67.3 },
      "domain_mask": { "cols": 108, "rows": 86, "runs": "0.108/..." },
      "preferred": true
    },
    { "id": "GFS", "title": "GFS", "default": true, "resolution_km": 25 }
  ]
}
```

Only `id` is required. Everything the viewer does with a model comes from this file and the model's manifests; no model is named in the code.

| Field | Meaning |
| ----- | ------- |
| `id` | Directory name of the model under `forecast-data/`. |
| `title` | Name shown in the model chooser. |
| `default` | The model for a reader whose location is unknown or covered by no model. |
| `resolution_km` | Grid spacing. Ranks models (finer wins), is shown in the chooser, and the finest one in the catalog sets how far in every model can zoom. Without it, it is estimated from the model's manifests once loaded. |
| `bbox` | `{ west, south, east, north }` of the model's data. |
| `domain_mask` | Which cells of `bbox` hold data. Needed for Lambert and rotated grids, whose lat/lon bbox is far larger than their data. |
| `domain_polygon` | Alternative to the mask: the domain as a GeoJSON Polygon. |
| `margin_km` | Shrinks the domain inward when choosing a model for a location, to stay clear of edge effects. |
| `preferred` | Wins the choice of model wherever it has data, ahead of finer models. For a deployment's own model of a region. |
| `view` | `{ "center": [lon, lat], "zoom": z }` to frame the model when the reader is looking outside it. Without it, the extent of its data is framed. Useful for domains over a pole, whose data spans every longitude. |
| `meteogram` | `{ "client": "<config>", "forecast": "<forecast id>" }`: the WOD meteo config the model's meteogram comes from, and which of its forecasts (`upstream/<name>` or `<type>/<name>/<domain>`). One config can serve every model of a site. Without it, the meteogram uses a config named after the model. |
| `available` / `disabled` | `"available": false` or `"disabled": true` keeps a listed model out of automatic choices. |

The order of `models` is the order of the model chooser, and settles ties between equally fine models. `netcdf2image.py` fills `bbox`, `domain_mask` and `resolution_km` in as it converts each model; `scripts/build_model_coverage.py` does it for an existing catalog. Both leave every other field, and the order, as they found it. See [Model Coverage](scripts/README.md#model-coverage).

With coverage present, a first-time visitor opens on the most detailed model for their region (guessed from the browser's time zone, with no permission prompt), and a reader who pans away from a model's domain is offered the one that covers the view. Without it, a first visit opens on the `default` model.

`<model>/analyses.json` - lists available forecast runs:

```json
{
  "schemaVersion": 1,
  "model": "GFS",
  "analyses": ["2026-05-25_00"],
  "latest": "2026-05-25_00"
}
```

`<model>/<analysis>/variables.json` - lists available variables:

```json
{
  "schemaVersion": 1,
  "model": "GFS",
  "analysis": "2026-05-25_00",
  "variables": [
    {
      "id": "air_temperature_at_2m_agl",
      "title": "Temperature at 2m",
      "unit": "°C",
      "manifest": "air_temperature_at_2m_agl/manifest.json",
      "defaultLayer": "raster"
    }
  ]
}
```

### Variable Manifests

Each variable manifest describes the frame grid, time axis, encoding, and file template. Key fields used by the app:

| Field                    | Description                                                                   |
| ------------------------ | ----------------------------------------------------------------------------- |
| `bounds`                 | Geographic bounding box                                                       |
| `shape`                  | Grid dimensions                                                               |
| `srcMin` / `srcMax`      | Physical value range                                                          |
| `imageUnscale`           | Decode coefficients from image channels to physical values                    |
| `fileTemplate`           | URL template for frame files                                                  |
| `count` / `times`        | Number of frames and their timestamps                                         |
| `analysisTime`           | Model run time                                                                |
| `historyIntervalMinutes` | Spacing of historical frames                                                  |
| `imageScale`             | `"linear"` (default) or `"log1p"` for log-scaled variables such as snow depth |

Scalar variables use RGBA image frames with `A == 0` as nodata. Log-scaled variables are encoded with `log1p` and decoded with `expm1`. Vector wind layers expect U and V components packed into image channels per the manifest unscale metadata.

### Wavegram Service

GWES wave layers support spread wavegram popups. By default the app requests PNGs from `https://wod.belgingur.is` (Belgingur Trellis). Set `VITE_BELGINGUR_BASE_URL` to point at another compatible service, or set it to empty to show a configuration message instead of calling out.

### Meteogram

An **optional, opt-in** feature: clicking the map on a non-wave forecast opens a forecast panel for that point, rendered by the `<bel-meteogram>` web component. On desktop (≥900px) this is the **map-panel** layout: a draggable floating panel with a yr-style meteogram, fullscreen mode, and state restored from `localStorage` (`mimirMapPanelState`). On mobile it falls back to the full-screen sheet. The widget is vendored into the app (see [`src/vendor/bel-meteogram/`](src/vendor/bel-meteogram/)) — nothing is loaded from a remote widget host at runtime.

It is a self-contained module under [`src/features/meteogram/`](src/features/meteogram/) and is **disabled by default**. It turns on only when a build supplies **both** `VITE_WOD_API_USER` and `VITE_WOD_API_PASSWORD` — these mark the build as an authorised Belgingur deployment. Because Vite inlines env vars at build time, a build without them ships with none of the meteogram code, CSS, or DOM (the module is behind a guarded dynamic import that is dead-code-eliminated).

The credentials are passed to the widget (as its `api-user`/`api-password` attributes) so it can authenticate its forecast-data requests with HTTP Basic auth — without them the chart fails to load on any client that has no existing WOD session (e.g. a phone). Like every `VITE_*` value they are readable in the built JavaScript; see [Configuration](#configuration). The widget's config/data requests go to `VITE_METEOGRAM_API_BASE` (default `https://wod-odinn.belgingur.is`). GWES models keep routing map clicks to the wavegram, so the two features never collide.

## Embedding

Mímir can be shown in another page with an `<iframe>` (the server's `Content-Security-Policy: frame-ancestors` must list that page's origin). Give the iframe `allow="fullscreen; geolocation"` so "use my location" can work inside it.

The language is chosen in the address:

- `?lang=is` sets the language and hides Mímir's language button, for a page that offers its own language choice.
- `?lang=is&lang_menu=1` only sets the starting language; Mímir's language button stays and the reader changes the language there.

Inside an iframe, Mímir tells the page around it what it is doing with `postMessage` (check `event.origin` before trusting these):

| Message                                          | Sent                                                          |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `{ source: "mimir", type: "locale", locale }`    | at start, and whenever the reader changes the language        |
| `{ source: "mimir", type: "ready" }`             | once, when the start screen has gone and the map is showing   |

The page can use `locale` to keep its own text, and links such as a user guide, in Mímir's language, and `ready` to show its own map controls only once the map is up. See [`src/lib/hostPage.ts`](src/lib/hostPage.ts).

## Data Preparation

The [`scripts/`](scripts/) directory contains tools for building forecast datasets from NetCDF model output:

- **`netcdf2image.py`** — converts NetCDF variables to WebP/PNG frames and writes the catalog structure (`models.json`, `analyses.json`, `variables.json`, per-variable `manifest.json`), including each model's coverage. Output lands in `<out-root>/forecast-data/`; copy those files into `public/forecast-data/` for local development.
- **`build_model_coverage.py`** — fills in model coverage for a catalog that already exists, from a local directory or a served origin.
- **`stitch_rap_forecast.py`** and **`stitch_icon_forecast.py`** — extend short RAP or ICON-EU runs with tail frames from the previous long run, for operational update schedules that alternate run lengths.

Example YAML configs (`config_GFS.yml`, `config_GWES.yml`) and a curated scaling policy (`manifest_scaling_v2.yml`) are included. See [`scripts/README.md`](scripts/README.md) for installation, usage examples, and stitching workflow details.

## Project Layout

```text
src/
  main.ts             app bootstrap and MapLibre setup
  controllers/        stateful UI and map controllers
  lib/                pure helpers, data parsing, scales, geometry, persistence
  locales/            translation bundles
  styles/             CSS tokens, layout, and component styles
  types/              local TypeScript declarations
  vendor/             vendored browser-side rendering helpers
  workers/            off-main-thread contour and streamline workers
tests/                Vitest test suite
scripts/              NetCDF conversion and forecast-run stitching helpers
patches/              patch-package patches applied after install
public/               static assets and optional local forecast data
scales/               colour scale reference assets
docs/                 screenshots and other documentation assets
```

## Architecture

`src/main.ts` is intentionally thin. Behaviour lives in domain controllers:

- `InhouseCatalogController` - loads model, analysis, variable, and frame metadata
- `LayerComposer` - builds MapLibre, deck.gl, and WeatherLayers layers
- `LayerGroupController`, `TimelineController`, `ModelChooserController` - primary UI state
- `WindStyleController` - selects wind arrows, particles, or streamlines
- `WavegramController` - handles optional wavegram popups
- `IconographyController` - renders compact weather-symbol views

Pure functions and reusable utilities live under `src/lib/`. Worker-heavy work (contour generation, streamlines) is isolated under `src/workers/`.

## Testing

```bash
npm test               # run once
npm run test:coverage  # with coverage report
npm run test:watch     # watch mode
```

The test suite uses Vitest and jsdom. GitHub Actions runs type-checking, linting and tests on every push and pull request to `main`, and verifies that the vendored meteogram bundle matches its pinned release (`npm run meteogram:check`).

## Build Notes

`npm run build` passes from a clean checkout. If you keep local forecast data under `public/forecast-data/`, make sure it is not a recursive symlink - Vite copies `public/` during production builds.

One `patch-package` patch is applied after install: `@luma.gl+webgl+9.3.3`, which fixes texture upload unpack parameters.

## Deploying

`npm run build` writes a static site to `dist/`; serve its contents from any static web server, at the root of a site or from any folder of it (`https://example.org/maps/mimir/`). Without `VITE_INHOUSE_ROOT`, the forecast catalog is read from `forecast-data/` in that same folder.

Each build records the commit it was built from, so you can check which one is live:

- `version.json` beside `index.html`, e.g. `curl -s https://<your-host>/version.json`, returns `{ "commit": "…", "builtAt": "…" }`. Serve it with `Cache-Control: no-cache` so it shows the latest upload.
- The page carries the same commit in a meta tag. In the browser console: `document.querySelector('meta[name="mimir-commit"]').content`.

The commit is `git rev-parse --short HEAD`, with `-dirty` added when tracked files have uncommitted changes. A build without git (from a tarball, say) uses the `MIMIR_COMMIT` environment variable if it is set, and `unknown` if not.

## Contributing

Contributions are welcome. Please open an issue before starting significant work so we can discuss the approach.

- **Bug reports**: include browser, OS, and steps to reproduce
- **Pull requests**: keep them focused; one concern per PR
- **Tests**: new behaviour should include Vitest tests where practical
- **Code style**: follow the patterns already in `src/controllers/` and `src/lib/`; TypeScript strict mode is enforced

For questions or discussion, open a GitHub issue.

## License

MIT - see [LICENSE](LICENSE). Note that the WeatherLayers GL dependency has its own commercial license terms; see [Dependency Licensing Note](#dependency-licensing-note) above.

The MIT license covers Mímir's own code. The Yr weather icons in `public/weather-icons/` are © Yr/NRK under CC BY 4.0; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
