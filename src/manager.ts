/**
 * Shared single-dialog coordination across independently bundled DSH plugins.
 *
 * Each plugin inlines this package into its own client bundle, so the manager
 * lives on a namespaced `Symbol.for` slot of `globalThis`. Providers register
 * a dialog id and render their content only while that id is active.
 */

/** The DSH shortcut modal scope shared by every managed dialog. */
export const DIALOG_MODAL = 'dsh-dialog'

export interface DialogCloseOptions {
  /**
   * Restore focus captured before the first dialog opened. Set to `false` when
   * another surface, such as the archived-session viewer, takes focus itself.
   */
  readonly restoreFocus?: boolean
}

export interface DialogOptions {
  /**
   * Runs after a close returns to the no-dialog state when the original focus
   * target is gone and focus would otherwise stay on the page body.
   */
  readonly fallbackFocus?: () => void
}

export interface DialogHandle {
  readonly id: string
  readonly open: () => void
  readonly close: (options?: DialogCloseOptions) => void
  readonly toggle: (options?: DialogCloseOptions) => void
  readonly isOpen: () => boolean
  readonly subscribe: (listener: () => void) => () => void
  readonly dispose: () => void
}

export interface DialogManager {
  /** The active dialog id, or `null` when none is open. */
  readonly getSnapshot: () => string | null
  readonly subscribe: (listener: () => void) => () => void
  readonly register: (id: string, options?: DialogOptions) => DialogHandle
  readonly open: (id: string) => void
  readonly close: (id?: string, options?: DialogCloseOptions) => void
  readonly toggle: (id: string, options?: DialogCloseOptions) => void
}

interface Registration {
  readonly options: DialogOptions
}

interface FocusTarget {
  isConnected?: boolean
  focus?: (options?: { preventScroll?: boolean }) => void
}

interface RestoreFrame {
  cancel(): void
}

function currentDocument(): Document | undefined {
  return typeof document === 'undefined' ? undefined : document
}

function focusable(value: unknown): value is FocusTarget {
  return typeof value === 'object' && value !== null && typeof (value as FocusTarget).focus === 'function'
}

function scheduleRestore(document: Document | undefined, callback: () => void): RestoreFrame {
  const view = document?.defaultView ?? (typeof window === 'undefined' ? undefined : window)
  if (view !== undefined && typeof view.requestAnimationFrame === 'function') {
    const frame = view.requestAnimationFrame(callback)
    return { cancel: () => { view.cancelAnimationFrame?.(frame) } }
  }
  if (typeof setTimeout === 'function') {
    const timer = setTimeout(callback, 0)
    return { cancel: () => { clearTimeout(timer) } }
  }
  callback()
  return { cancel() {} }
}

export function createDialogManager(): DialogManager {
  const registrations = new Map<string, Registration>()
  const listeners = new Set<() => void>()
  let active: string | null = null
  let origin: FocusTarget | null = null
  let restore: RestoreFrame | undefined

  function notify(): void {
    for (const listener of [...listeners]) {
      try { listener() } catch { /* A view must not interrupt other listeners. */ }
    }
  }

  function cancelRestore(): void {
    restore?.cancel()
    restore = undefined
  }

  function register(id: string, options: DialogOptions = {}): DialogHandle {
    if (typeof id !== 'string' || id.trim() === '') throw new TypeError('dialog id must be a non-empty string')
    if (registrations.has(id)) throw new Error(`dialog "${id}" is already registered`)
    const entry: Registration = { options }
    registrations.set(id, entry)
    let disposed = false
    const owned = (): boolean => !disposed && registrations.get(id) === entry
    return {
      id,
      open: () => { if (owned()) open(id) },
      close: closeOptions => { if (owned()) close(id, closeOptions) },
      toggle: closeOptions => { if (owned()) toggle(id, closeOptions) },
      isOpen: () => owned() && active === id,
      subscribe,
      dispose: () => {
        if (!owned()) return
        disposed = true
        registrations.delete(id)
        if (active === id) {
          cancelRestore()
          origin = null
          active = null
          notify()
        }
      },
    }
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }

  function open(id: string): void {
    if (!registrations.has(id) || active === id) return
    if (active === null) {
      // A pending close restoration still owns the origin captured for this dialog session.
      if (restore === undefined) {
        const focused = currentDocument()?.activeElement ?? null
        origin = focusable(focused) ? focused : null
      }
      cancelRestore()
    }
    active = id
    notify()
  }

  function close(id?: string, options: DialogCloseOptions = {}): void {
    if (active === null || (id !== undefined && id !== active)) return
    const closing = active
    const fallback = registrations.get(closing)?.options.fallbackFocus
    active = null
    notify()
    if (options.restoreFocus === false) {
      cancelRestore()
      origin = null
      return
    }
    const document = currentDocument()
    const target = origin
    cancelRestore()
    restore = scheduleRestore(document, () => {
      restore = undefined
      origin = null
      const activeElement = document?.activeElement ?? null
      if (target !== null && target.isConnected !== false && typeof target.focus === 'function') {
        target.focus({ preventScroll: true })
        return
      }
      if (activeElement === null || activeElement === document?.body || activeElement === document?.documentElement) {
        try { fallback?.() } catch { /* A provider fallback must not break closing. */ }
      }
    })
  }

  function toggle(id: string, options?: DialogCloseOptions): void {
    if (!registrations.has(id)) return
    if (active === id) close(id, options)
    else open(id)
  }

  return {
    getSnapshot: () => active,
    subscribe,
    register,
    open,
    close,
    toggle,
  }
}

const MANAGER_KEY = Symbol.for('@miorin/dsh-dialog/manager/v1')

/**
 * The dialog manager shared by every plugin copied into this page.
 * @returns the page-wide manager.
 */
export function getDialogManager(): DialogManager {
  const scope = globalThis as Record<symbol, DialogManager | undefined>
  return scope[MANAGER_KEY] ??= createDialogManager()
}
