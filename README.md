# @miorin/dsh-global-overlay

English | [简体中文](README.zh.md)

Shared global overlay coordination for DeepSeek Harness client plugins.

A page-wide manager keeps one overlay active at a time, switches when another provider opens,
and lets every managed overlay share one DSH shortcut modal scope.
See [DESIGN.md](DESIGN.md) for the invariants and focus handoff rules.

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

// Shortcut commands accept the shared modal scope and toggle their own overlay:
ctx.shortcuts.register({
  /* ... */
  modals: ['sidebar', OVERLAY_MODAL],
  resolve: context => [null, 'sidebar', OVERLAY_MODAL].includes(context.modal)
    ? { status: 'handled', run: overlay.toggle }
    : { status: 'pass' },
})
```

The overlay root should declare `data-shortcut-modal={OVERLAY_MODAL}` (native `Modal`
accepts `shortcutModal={OVERLAY_MODAL}`).
Pass `{ restoreFocus: false }` to `close()` when another surface takes over focus.
Register `{ fallbackFocus }` when the closed overlay has a specific fallback control for a disconnected origin.

## Development

Run `pnpm install --frozen-lockfile` and `npm run check`.
The build writes `dist/`; consumers bundle `@miorin/dsh-global-overlay` from there with React supplied by DSH.
