import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createOverlayManager, OVERLAY_MODAL, getOverlayManager } from '../dist/index.js'

test('only one overlay is active and another open request switches to it', () => {
  const manager = createOverlayManager()
  const a = manager.register('a')
  const b = manager.register('b')
  const changes: (string | null)[] = []
  const stop = manager.subscribe(() => { changes.push(manager.getSnapshot()) })

  assert.equal(manager.getSnapshot(), null)
  a.open()
  assert.equal(manager.getSnapshot(), 'a')
  assert.deepEqual([a.isOpen(), b.isOpen()], [true, false])
  // Opening the active overlay again does not notify.
  a.open()
  b.open()
  assert.equal(manager.getSnapshot(), 'b')
  assert.deepEqual([a.isOpen(), b.isOpen()], [false, true])
  // A stale close for the overlay that was replaced does not close the new one.
  a.close()
  assert.equal(manager.getSnapshot(), 'b')
  b.toggle()
  assert.equal(manager.getSnapshot(), null)
  b.toggle()
  assert.equal(manager.getSnapshot(), 'b')
  b.close()
  assert.equal(manager.getSnapshot(), null)
  assert.deepEqual(changes, ['a', 'b', null, 'b', null])
  stop()
  a.open()
  assert.deepEqual(changes, ['a', 'b', null, 'b', null])
})

test('registration rejects empty and duplicate ids and unregistering closes the active overlay', () => {
  const manager = createOverlayManager()
  assert.throws(() => manager.register(''), TypeError)
  assert.throws(() => manager.register('   '), TypeError)
  const a = manager.register('a')
  assert.throws(() => manager.register('a'), /already registered/)
  a.open()
  const changes: (string | null)[] = []
  manager.subscribe(() => { changes.push(manager.getSnapshot()) })
  a.dispose()
  assert.equal(manager.getSnapshot(), null)
  assert.equal(a.isOpen(), false)
  assert.deepEqual(changes, [null])
  // Disposing twice and calling methods on a stale handle are harmless.
  a.dispose()
  a.open()
  assert.equal(manager.getSnapshot(), null)
  // A new provider with the same id is unaffected by the old handle.
  const next = manager.register('a')
  next.open()
  a.close()
  assert.equal(manager.getSnapshot(), 'a')
  next.dispose()
})

test('unknown overlay ids do not open, toggle, or close anything', () => {
  const manager = createOverlayManager()
  const a = manager.register('a')
  manager.open('missing')
  manager.toggle('missing')
  assert.equal(manager.getSnapshot(), null)
  a.open()
  manager.close('missing')
  assert.equal(manager.getSnapshot(), 'a')
  manager.close()
  assert.equal(manager.getSnapshot(), null)
})

test('switching retains the original focus target and closing restores it once', (t) => {
  const frames: (() => void)[] = []
  let focused = 0
  const origin = { isConnected: true, focus() { focused++ } }
  const document = { activeElement: origin, defaultView: {
    requestAnimationFrame(callback: () => void) {
      frames.push(callback)
      return frames.length
    },
    cancelAnimationFrame() {},
  } }
  t.after(() => { delete (globalThis as { document?: unknown }).document })
  Object.assign(globalThis, { document })
  const manager = createOverlayManager()
  const a = manager.register('a')
  const b = manager.register('b')
  a.open()
  b.open()
  assert.equal(frames.length, 0)
  b.close()
  assert.equal(frames.length, 1)
  frames.shift()!()
  assert.equal(focused, 1)
  // Closing again with nothing active does not schedule another restoration.
  manager.close()
  assert.equal(frames.length, 0)
})

test('a close followed by another open before restore keeps the original focus target', (t) => {
  const frames: (() => void)[] = []
  let focused: string[] = []
  const origin = { isConnected: true, focus() { focused.push('origin') } }
  const overlay = { isConnected: true, focus() { focused.push('overlay') } }
  const document = { activeElement: origin, defaultView: {
    requestAnimationFrame(callback: () => void) {
      frames.push(callback)
      return frames.length
    },
    cancelAnimationFrame() { frames.length = 0 },
  } }
  t.after(() => { delete (globalThis as { document?: unknown }).document })
  Object.assign(globalThis, { document })
  const manager = createOverlayManager()
  const a = manager.register('a')
  a.open()
  assert.equal(frames.length, 0)
  a.close()
  assert.equal(frames.length, 1)
  document.activeElement = overlay
  a.open()
  assert.equal(frames.length, 0)
  a.close()
  assert.equal(frames.length, 1)
  frames.shift()!()
  assert.deepEqual(focused, ['origin'])
})

test('restoreFocus false hands focus to another surface and clears the saved origin', (t) => {
  const frames: (() => void)[] = []
  let focused = 0
  const origin = { isConnected: true, focus() { focused++ } }
  const document = { activeElement: origin, defaultView: {
    requestAnimationFrame(callback: () => void) {
      frames.push(callback)
      return frames.length
    },
    cancelAnimationFrame() {},
  } }
  t.after(() => { delete (globalThis as { document?: unknown }).document })
  Object.assign(globalThis, { document })
  const manager = createOverlayManager()
  const a = manager.register('a')
  a.open()
  a.close({ restoreFocus: false })
  assert.equal(frames.length, 0)
  assert.equal(focused, 0)
  document.activeElement = { isConnected: true, focus() {} }
  a.open()
  a.close()
  frames.shift()!()
  assert.equal(focused, 0)
})

test('a disconnected origin falls back only when focus would otherwise stay on the body', (t) => {
  const frames: (() => void)[] = []
  const body = { isConnected: true, focus() {} }
  let fallback = 0
  const document: { activeElement: unknown, body: unknown, defaultView: {
    requestAnimationFrame(callback: () => void): number
    cancelAnimationFrame(): void
  } } = {
    activeElement: { isConnected: false, focus() {} },
    body,
    defaultView: {
      requestAnimationFrame(callback: () => void) {
        frames.push(callback)
        return frames.length
      },
      cancelAnimationFrame() {},
    },
  }
  t.after(() => { delete (globalThis as { document?: unknown }).document })
  Object.assign(globalThis, { document })
  const manager = createOverlayManager()
  const a = manager.register('a', { fallbackFocus: () => { fallback++ } })
  a.open()
  document.activeElement = body
  a.close()
  frames.shift()!()
  assert.equal(fallback, 1)
  // When another control already owns focus, the fallback leaves it alone.
  document.activeElement = { isConnected: true, focus() {} }
  a.open()
  document.activeElement = body
  a.close()
  frames.shift()!()
  assert.equal(fallback, 1)
})

test('the page-wide manager is shared and the shortcut scope is stable', () => {
  assert.equal(getOverlayManager(), getOverlayManager())
  assert.equal(OVERLAY_MODAL, 'dsh-global-overlay')
})
