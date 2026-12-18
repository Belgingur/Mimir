# Changelog

Mímir is released as one commit per version on
[github.com/Belgingur/Mimir](https://github.com/Belgingur/Mimir). Versions are
calendar-based: `2026.12.0` is the first release in December 2026, and
`2026.12.1` a fix after it. Each release's section below is also its commit
message and its GitHub release notes.

## Unreleased

## 2026.12.1

- A build runs from any folder of a site, not only from its root: scripts,
  station lists, place names, icons, glacier outlines and the forecast catalog
  are all looked up beside `index.html`.
- The language is no longer read from the first part of the address (`/is`,
  `/en`). Use `?lang=is`, which works wherever Mímir is served from.
- The bundled sample dataset opens without a load error on a fresh visit.
- Development-only dependency updates.

## 2026.12.0

- The map outlines Iceland's ice caps, built from the IS 50V Vatnafar layer of
  Náttúrufræðistofnun Íslands (CC BY 4.0), in place of the glacier dots.
- `scripts/build-glacier-outlines.mjs` rebuilds those outlines.
- `FORECAST_DATA_PROXY` in `.env` lets `npm run dev` and `npm run preview`
  load `/forecast-data` from a live server, for local testing.
- `npm ci` works in a checkout outside git.
- Development-only dependency updates.
