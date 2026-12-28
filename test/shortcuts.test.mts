import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { OVERLAY_MODAL } from '../dist/index.js'
import {
  OVERLAY_SHORTCUT_MODALS,
  OVERLAY_SHORTCUT_REGIONS,
  crossPlatformDefaults,
  isOverlayShortcutContext,
  registerOverlayShortcut,
  registerShortcutWithFallback,
} from '../dist/shortcuts.js'

const distDir = fileURLToPath(new URL('../dist', import.meta.url))

async function collectDeclarationFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return collectDeclarationFiles(full)
    return entry.isFile() && entry.name.endsWith('.d.ts') ? [full] : []
  }))
  return nested.flat()
}

test('crossPlatformDefaults maps desktop and web slots according to options', () => {
  assert.deepEqual(crossPlatformDefaults('Mod+K'), {
    'desktop:macos': 'Mod+K',
    'desktop:windows': 'Mod+K',
    'desktop:linux': 'Mod+K',
    'web:macos': 'Mod+K',
    'web:windows': 'Mod+K',
  })
  assert.deepEqual(crossPlatformDefaults('Mod+K', { webLinux: true }), {
    'desktop:macos': 'Mod+K',
    'desktop:windows': 'Mod+K',
    'desktop:linux': 'Mod+K',
    'web:macos': 'Mod+K',
    'web:windows': 'Mod+K',
    'web:linux': 'Mod+K',
  })
  assert.deepEqual(crossPlatformDefaults('Mod+K', { web: false }), {
    'desktop:macos': 'Mod+K',
    'desktop:windows': 'Mod+K',
    'desktop:linux': 'Mod+K',
  })
  assert.deepEqual(crossPlatformDefaults('Mod+K', { web: false, webLinux: true }), {
    'desktop:macos': 'Mod+K',
    'desktop:windows': 'Mod+K',
    'desktop:linux': 'Mod+K',
  })
})

test('isOverlayShortcutContext accepts overlay scopes and rejects terminal and foreign modals', () => {
  assert.deepEqual(OVERLAY_SHORTCUT_MODALS, ['sidebar', OVERLAY_MODAL])
  assert.deepEqual(OVERLAY_SHORTCUT_REGIONS, ['page', 'editable'])

  assert.equal(isOverlayShortcutContext({ region: 'page', modal: null }), true)
  assert.equal(isOverlayShortcutContext({ region: 'editable', modal: undefined }), true)
  assert.equal(isOverlayShortcutContext({ region: 'page', modal: 'sidebar' }), true)
  assert.equal(isOverlayShortcutContext({ region: 'page', modal: OVERLAY_MODAL }), true)
  assert.equal(isOverlayShortcutContext({ region: 'page', modal: 'custom-modal' }, ['custom-modal']), true)

  assert.equal(isOverlayShortcutContext(null), false)
  assert.equal(isOverlayShortcutContext(undefined), false)
  assert.equal(isOverlayShortcutContext({ region: 'terminal', modal: null }), false)
  assert.equal(isOverlayShortcutContext({ region: 'terminal', modal: OVERLAY_MODAL }), false)
  assert.equal(isOverlayShortcutContext({ region: 'terminal', modal: 'custom-modal' }, ['custom-modal']), false)
  assert.equal(isOverlayShortcutContext({ region: 'page', modal: 'foreign-modal' }), false)
  assert.equal(isOverlayShortcutContext({ region: 'page', modal: 'foreign-modal' }, ['custom-modal']), false)
})

test('registerShortcutWithFallback handles direct success, conflict fallback, and error paths', () => {
  const disposePrimary = () => {}
  const disposeFallback = () => {}

  // Direct success does not trigger callbacks.
  {
    const received: unknown[] = []
    let conflicts = 0
    let errors = 0
    const dispose = registerShortcutWithFallback(
      {
        register(command) {
          received.push(command)
          return disposePrimary
        },
      },
      { id: 'direct', defaults: { 'desktop:macos': 'Mod+K' } },
      { onConflict: () => { conflicts++ }, onError: () => { errors++ } },
    )
    assert.equal(dispose, disposePrimary)
    assert.equal(received.length, 1)
    assert.equal(conflicts, 0)
    assert.equal(errors, 0)
  }

  // Conflict retries once with empty defaults and reports the original error via onConflict.
  {
    const received: Array<{ id: string; defaults?: Record<string, unknown> }> = []
    const conflicts: unknown[] = []
    const errors: unknown[] = []
    const conflictError = new Error('binding conflict')
    const dispose = registerShortcutWithFallback(
      {
        register(command) {
          received.push(command)
          if (Object.keys(command.defaults ?? {}).length > 0) throw conflictError
          return disposeFallback
        },
      },
      { id: 'fallback', defaults: { 'desktop:macos': 'Mod+K' } },
      {
        onConflict: error => { conflicts.push(error) },
        onError: error => { errors.push(error) },
      },
    )
    assert.equal(dispose, disposeFallback)
    assert.deepEqual(received, [
      { id: 'fallback', defaults: { 'desktop:macos': 'Mod+K' } },
      { id: 'fallback', defaults: {} },
    ])
    assert.deepEqual(conflicts, [conflictError])
    assert.deepEqual(errors, [])
  }

  // Double failure reports onConflict then onError and returns a no-op disposer.
  {
    const firstError = new Error('conflict')
    const secondError = new Error('duplicate id')
    const conflicts: unknown[] = []
    const errors: unknown[] = []
    let calls = 0
    const dispose = registerShortcutWithFallback(
      {
        register() {
          calls++
          throw calls === 1 ? firstError : secondError
        },
      },
      { id: 'double-fail', defaults: { 'desktop:macos': 'Mod+K' } },
      {
        onConflict: error => { conflicts.push(error) },
        onError: error => { errors.push(error) },
      },
    )
    assert.equal(calls, 2)
    assert.deepEqual(conflicts, [firstError])
    assert.deepEqual(errors, [secondError])
    assert.doesNotThrow(() => { dispose() })
  }

  // fallbackUnbound: false skips retry and sends the original error straight to onError.
  {
    const error = new Error('conflict')
    let calls = 0
    let conflicts = 0
    const errors: unknown[] = []
    const dispose = registerShortcutWithFallback(
      {
        register() {
          calls++
          throw error
        },
      },
      { id: 'no-fallback', defaults: { 'desktop:macos': 'Mod+K' } },
      {
        fallbackUnbound: false,
        onConflict: () => { conflicts++ },
        onError: err => { errors.push(err) },
      },
    )
    assert.equal(calls, 1)
    assert.equal(conflicts, 0)
    assert.deepEqual(errors, [error])
    assert.doesNotThrow(() => { dispose() })
  }

  // Already-empty defaults do not retry or invoke onConflict.
  {
    const error = new Error('duplicate id')
    let calls = 0
    let conflicts = 0
    const errors: unknown[] = []
    const dispose = registerShortcutWithFallback(
      {
        register() {
          calls++
          throw error
        },
      },
      { id: 'empty-defaults', defaults: {} },
      {
        onConflict: () => { conflicts++ },
        onError: err => { errors.push(err) },
      },
    )
    assert.equal(calls, 1)
    assert.equal(conflicts, 0)
    assert.deepEqual(errors, [error])
    assert.doesNotThrow(() => { dispose() })
  }
})

test('registerOverlayShortcut builds command metadata, deduplicates modals, and delegates fallback', () => {
  const registered: Array<Record<string, unknown>> = []
  let ran = 0
  const label = () => 'Toggle dialog'
  const conflictError = new Error('taken')
  const conflicts: unknown[] = []
  const expectedDispose = () => {}

  const dispose = registerOverlayShortcut(
    {
      register(command) {
        registered.push(command)
        if (Object.keys(command.defaults as Record<string, unknown>).length > 0) throw conflictError
        return expectedDispose
      },
    },
    {
      id: 'my-plugin.toggle',
      label,
      aliases: ['old.toggle'],
      binding: 'Mod+Shift+O',
      webLinux: true,
      extraModals: ['sidebar', 'custom-modal', 'custom-modal'],
      run: () => { ran++ },
      onConflict: error => { conflicts.push(error) },
    },
  )

  assert.equal(dispose, expectedDispose)
  assert.deepEqual(conflicts, [conflictError])
  assert.equal(registered.length, 2)

  const primary = registered[0]
  assert.equal(primary.id, 'my-plugin.toggle')
  assert.equal(primary.label, label)
  assert.deepEqual(primary.aliases, ['old.toggle'])
  assert.deepEqual(primary.defaults, {
    'desktop:macos': 'Mod+Shift+O',
    'desktop:windows': 'Mod+Shift+O',
    'desktop:linux': 'Mod+Shift+O',
    'web:macos': 'Mod+Shift+O',
    'web:windows': 'Mod+Shift+O',
    'web:linux': 'Mod+Shift+O',
  })
  assert.deepEqual(primary.regions, ['page', 'editable'])
  assert.deepEqual(primary.modals, ['sidebar', OVERLAY_MODAL, 'custom-modal'])
  assert.deepEqual(registered[1].defaults, {})

  const resolve = primary.resolve as (ctx: { region?: string | null; modal?: string | null }) => { status: string; run?: () => void }
  const handled = resolve({ region: 'page', modal: 'custom-modal' })
  assert.equal(handled.status, 'handled')
  handled.run?.()
  assert.equal(ran, 1)
  assert.deepEqual(resolve({ region: 'terminal', modal: null }), { status: 'pass' })
  assert.deepEqual(resolve({ region: 'page', modal: 'other-modal' }), { status: 'pass' })
})

test('built shortcuts subpath has no react imports and declarations do not leak @deepseek-ai/', async () => {
  const shortcutsSource = await readFile(join(distDir, 'shortcuts.js'), 'utf8')
  assert.doesNotMatch(shortcutsSource, /from\s+['"]react(?:\/[^'"]*)?['"]/)
  assert.doesNotMatch(shortcutsSource, /import\s+['"]react(?:\/[^'"]*)?['"]/)

  const declarationFiles = await collectDeclarationFiles(distDir)
  assert.ok(declarationFiles.length > 0)
  for (const file of declarationFiles) {
    const content = await readFile(file, 'utf8')
    assert.equal(content.includes('@deepseek-ai/'), false, `${file} must not reference @deepseek-ai/`)
  }
})
