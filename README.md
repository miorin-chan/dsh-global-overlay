# @miorin/dsh-dialog

English | [简体中文](README.zh.md)

Shared single-dialog coordination for DeepSeek Harness client plugins.

A page-wide manager keeps one dialog active at a time, switches when another provider opens,
and lets every managed dialog share one DSH shortcut modal scope.
See [DESIGN.md](DESIGN.md) for the invariants and focus handoff rules.

## Installation

Add this package to `devDependencies` so esbuild inlines it into each plugin's `client.js`
while keeping `react` external.

```sh
pnpm add -D @miorin/dsh-dialog
```

## Usage

Register a dialog in the plugin's effect and wrap its `shell.overlay` entry:

```tsx
import { DIALOG_MODAL, DialogOutlet, getDialogManager } from '@miorin/dsh-dialog'

const dialog = getDialogManager().register('my-dialog')
ctx.effect(() => () => { dialog.dispose() }, 'my-dialog')

ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'my-dialog', locale: NS }, () =>
  <DialogOutlet dialog={dialog}>
    <MyDialog onClose={() => dialog.close()} />
  </DialogOutlet>))

// Shortcut commands accept the shared modal scope and toggle their own dialog:
ctx.shortcuts.register({
  /* ... */
  modals: ['sidebar', DIALOG_MODAL],
  resolve: context => [null, 'sidebar', DIALOG_MODAL].includes(context.modal)
    ? { status: 'handled', run: dialog.toggle }
    : { status: 'pass' },
})
```

The dialog root should declare `data-shortcut-modal={DIALOG_MODAL}` (native `Modal` accepts
`shortcutModal={DIALOG_MODAL}`).
Pass `{ restoreFocus: false }` to `close()` when another surface takes over focus.
Register `{ fallbackFocus }` when the closed dialog has a specific fallback control for a disconnected origin.

## Development

Run `pnpm install --frozen-lockfile` and `npm run check`.
The build writes `dist/`; consumers bundle `@miorin/dsh-dialog` from there with React supplied by DSH.
