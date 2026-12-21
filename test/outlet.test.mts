import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JSDOM } from 'jsdom'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { createOverlayManager, OverlayOutlet, useOverlayOpen, type OverlayHandle } from '../dist/index.js'

const { window } = new JSDOM('<body/>', { url: 'https://example.invalid/' })
const { document } = window
Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })

function OverlayContent({ overlay, label }: { overlay: OverlayHandle, label: string }) {
  return h('div', { 'data-open': useOverlayOpen(overlay) ? 'true' : 'false' }, label)
}

test('OverlayOutlet mounts only the active provider and updates on switches', async (t) => {
  const manager = createOverlayManager()
  const a = manager.register('a')
  const b = manager.register('b')
  const root = createRoot(document.body)
  t.after(async () => {
    await act(async () => { root.unmount() })
  })

  await act(async () => {
    root.render(h('div', null,
      h(OverlayOutlet, { overlay: a, children: h(OverlayContent, { overlay: a, label: 'A' }) }),
      h(OverlayOutlet, { overlay: b, children: h(OverlayContent, { overlay: b, label: 'B' }) }),
    ))
  })
  assert.equal(document.body.textContent, '')

  await act(async () => { a.open() })
  assert.equal(document.body.textContent, 'A')

  await act(async () => { b.open() })
  assert.equal(document.body.textContent, 'B')
  assert.equal(document.querySelectorAll('[data-open="true"]').length, 1)

  await act(async () => { b.close({ restoreFocus: false }) })
  assert.equal(document.body.textContent, '')
  a.dispose()
  b.dispose()
})
