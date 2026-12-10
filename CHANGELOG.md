# Changelog

Mímir is released as one commit per version on
[github.com/Belgingur/Mimir](https://github.com/Belgingur/Mimir). Versions are
calendar-based: `2026.12.0` is the first release in December 2026, and
`2026.12.1` a fix after it. Each release's section below is also its commit
message and its GitHub release notes.

## Unreleased

## 2026.12.0

- The map outlines Iceland's ice caps, built from the IS 50V Vatnafar layer of
  Náttúrufræðistofnun Íslands (CC BY 4.0), in place of the glacier dots.
- `scripts/build-glacier-outlines.mjs` rebuilds those outlines.
- `FORECAST_DATA_PROXY` in `.env` lets `npm run dev` and `npm run preview`
  load `/forecast-data` from a live server, for local testing.
- `npm ci` works in a checkout outside git.
- Development-only dependency updates.
