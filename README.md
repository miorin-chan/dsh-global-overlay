# @miorin/dsh-global-overlay

English | [简体中文](README.zh.md)

Shared global overlay coordination and cross-platform shortcut registration helpers for DeepSeek Harness client plugins.

A page-wide manager keeps one overlay active at a time, switches when another provider opens,
and lets every managed overlay share one DSH shortcut modal scope.
See [DESIGN.md](DESIGN.md) for the invariants, shortcut helper rules, and focus handoff behavior.

## Installation

Add this package to `devDependencies` so esbuild inlines it into each plugin's `client.js`
while keeping `react` external.

```sh
pnpm add -D @miorin/dsh-global-overlay
```

## Usage

Register an overlay in the plugin's effect and wrap its `shell.overlay` entry:

```tsx
import { OVERLAY_MODAL, OverlayOutlet, getOverlayManager } from '@miorin/dsh-global-overlay'

const overlay = getOverlayManager().register('my-dialog')
ctx.effect(() => () => { overlay.dispose() }, 'my-dialog')

ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'my-dialog', locale: NS }, () =>
  <OverlayOutlet overlay={overlay}>
    <MyDialog onClose={() => overlay.close()} />
  </OverlayOutlet>))
```

Register a shortcut that accepts the shared modal scope and falls back to unbound on conflict:

```ts
import { registerOverlayShortcut } from '@miorin/dsh-global-overlay/shortcuts'

const stopShortcut = registerOverlayShortcut(ctx.shortcuts, {
  id: 'my-dialog.toggle',
  label: 'Toggle dialog',
  binding: 'Mod+Shift+O',
  run: overlay.toggle,
})
```

The `./shortcuts` subpath has no React dependency (`react` is an optional peer dependency)
and exports `crossPlatformDefaults`, `OVERLAY_SHORTCUT_MODALS`, `OVERLAY_SHORTCUT_REGIONS`,
`isOverlayShortcutContext`, `registerShortcutWithFallback`, and `registerOverlayShortcut`.
All shortcut helpers and types are also re-exported from the root `@miorin/dsh-global-overlay` entry.

The overlay root should declare `data-shortcut-modal={OVERLAY_MODAL}` (native `Modal`
accepts `shortcutModal={OVERLAY_MODAL}`).
Pass `{ restoreFocus: false }` to `close()` when another surface takes over focus.
Register `{ fallbackFocus }` when the closed overlay has a specific fallback control for a disconnected origin.

## Development

Run `pnpm install --frozen-lockfile` and `pnpm run check`.
The build writes `dist/`; consumers bundle `@miorin/dsh-global-overlay` from there with React supplied by DSH.
