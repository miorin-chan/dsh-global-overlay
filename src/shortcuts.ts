/**
 * Cross-platform shortcut defaults, overlay context matching, and conflict-fallback
 * registration helpers. Kept free of React and host SDK dependencies so consumers
 * can import `@miorin/dsh-global-overlay/shortcuts` without React.
 */

import { OVERLAY_MODAL } from './manager.js'

/** Platform slots recognized by DSH shortcut default bindings. */
export type ShortcutPlatformSlot =
  | 'desktop:macos'
  | 'desktop:windows'
  | 'desktop:linux'
  | 'web:macos'
  | 'web:windows'
  | 'web:linux'

export interface CrossPlatformDefaultsOptions {
  /** Include web macOS and web Windows slots. Defaults to `true`. */
  readonly web?: boolean
  /** Include the `web:linux` slot when `web` is enabled. Defaults to `false`. */
  readonly webLinux?: boolean
}

/**
 * Expand a single binding into DSH desktop and web platform slots.
 * Always covers the three desktop slots; includes `web:macos` and `web:windows`
 * unless `options.web` is `false`, and includes `web:linux` only when
 * `options.webLinux` is `true`.
 */
export function crossPlatformDefaults<TBinding>(
  binding: TBinding,
  options?: CrossPlatformDefaultsOptions,
): Partial<Record<ShortcutPlatformSlot, TBinding>> {
  const defaults: Partial<Record<ShortcutPlatformSlot, TBinding>> = {
    'desktop:macos': binding,
    'desktop:windows': binding,
    'desktop:linux': binding,
  }
  if (options?.web !== false) {
    defaults['web:macos'] = binding
    defaults['web:windows'] = binding
    if (options?.webLinux === true) {
      defaults['web:linux'] = binding
    }
  }
  return defaults
}

/** Default modal scopes where overlay shortcuts remain active. */
export const OVERLAY_SHORTCUT_MODALS = ['sidebar', OVERLAY_MODAL] as const

/** Default focus regions where overlay shortcuts remain active. */
export const OVERLAY_SHORTCUT_REGIONS = ['page', 'editable'] as const

/** Structural subset of a DSH shortcut resolve context. */
export interface ShortcutResolveContextLike {
  readonly region?: string | null
  readonly modal?: string | null
}

/**
 * Return `true` when an overlay shortcut should handle the current focus context.
 * Excludes `'terminal'` regions and accepts no modal, `'sidebar'`,
 * `OVERLAY_MODAL`, or any scope listed in `extraModals`.
 */
export function isOverlayShortcutContext(
  context: ShortcutResolveContextLike | null | undefined,
  extraModals?: readonly string[],
): boolean {
  return Boolean(
    context
      && context.region !== 'terminal'
      && (
        context.modal === null
        || context.modal === undefined
        || context.modal === 'sidebar'
        || context.modal === OVERLAY_MODAL
        || (extraModals !== undefined && extraModals.includes(context.modal))
      ),
  )
}

export interface RegisterShortcutOptions {
  /** Retry with `defaults: {}` when initial registration throws. Defaults to `true`. */
  readonly fallbackUnbound?: boolean
  /** Called with the original error before retrying with empty defaults. */
  readonly onConflict?: (error: unknown) => void
  /** Called when registration fails without a successful fallback. */
  readonly onError?: (error: unknown) => void
}

/**
 * Register a shortcut command, retrying unbound (`defaults: {}`) if the initial
 * registration throws due to a binding conflict or rejection.
 */
export function registerShortcutWithFallback<
  TCommand extends { readonly defaults?: Record<string, unknown> },
>(
  shortcuts: { register(command: TCommand): () => void },
  command: TCommand,
  options?: RegisterShortcutOptions,
): () => void {
  try {
    return shortcuts.register(command)
  } catch (error) {
    const hasDefaults = command.defaults !== undefined && Object.keys(command.defaults).length > 0
    if (options?.fallbackUnbound !== false && hasDefaults) {
      options?.onConflict?.(error)
      try {
        return shortcuts.register({ ...command, defaults: {} } as TCommand)
      } catch (fallbackError) {
        options?.onError?.(fallbackError)
        return () => {}
      }
    }
    options?.onError?.(error)
    return () => {}
  }
}

export interface OverlayShortcutSpec<TId extends string = string, TBinding = unknown> {
  readonly id: TId
  readonly label: string | (() => string)
  readonly aliases?: readonly string[]
  readonly binding: TBinding
  readonly webLinux?: boolean
  readonly extraModals?: readonly string[]
  readonly run: () => void
  readonly fallbackUnbound?: boolean
  readonly onConflict?: (error: unknown) => void
  readonly onError?: (error: unknown) => void
}

/**
 * Build a cross-platform overlay shortcut command wired to `OVERLAY_SHORTCUT_REGIONS`,
 * `OVERLAY_SHORTCUT_MODALS`, and `isOverlayShortcutContext`, then register it via
 * `registerShortcutWithFallback`.
 */
export function registerOverlayShortcut<TId extends string = string, TBinding = unknown>(
  shortcuts: { register(command: any): () => void },
  spec: OverlayShortcutSpec<TId, TBinding>,
): () => void {
  const modals = spec.extraModals
    ? [...new Set([...OVERLAY_SHORTCUT_MODALS, ...spec.extraModals])]
    : [...OVERLAY_SHORTCUT_MODALS]
  const command = {
    id: spec.id,
    label: spec.label,
    ...(spec.aliases ? { aliases: [...spec.aliases] } : {}),
    defaults: crossPlatformDefaults(spec.binding, { webLinux: spec.webLinux }),
    regions: [...OVERLAY_SHORTCUT_REGIONS],
    modals,
    resolve: (ctx: ShortcutResolveContextLike) => (
      isOverlayShortcutContext(ctx, spec.extraModals)
        ? { status: 'handled' as const, run: spec.run }
        : { status: 'pass' as const }
    ),
  }
  return registerShortcutWithFallback(shortcuts, command, {
    fallbackUnbound: spec.fallbackUnbound,
    onConflict: spec.onConflict,
    onError: spec.onError,
  })
}
