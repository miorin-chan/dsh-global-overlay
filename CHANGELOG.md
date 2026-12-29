# Changelog

All notable changes to `@miorin/dsh-global-overlay` will be documented in this file.

## 0.1.1 — 2026-12-29

- Added the `./shortcuts` subpath export (`crossPlatformDefaults`, `isOverlayShortcutContext`,
  `registerShortcutWithFallback`, `registerOverlayShortcut`).
- Marked `react` as an optional peer dependency so shortcut-only consumers do not require React.

## 0.1.0 — 2026-12-21

- Initial shared single-overlay manager with page-wide registration, provider handles, `OverlayOutlet`,
  focus handoff with fallback, and the shared `OVERLAY_MODAL` shortcut scope.
