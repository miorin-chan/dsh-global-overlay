export {
  OVERLAY_MODAL,
  createOverlayManager,
  getOverlayManager,
  type OverlayCloseOptions,
  type OverlayHandle,
  type OverlayManager,
  type OverlayOptions,
} from './manager.js'
export { OverlayOutlet, useOverlayOpen, type OverlayOutletProps } from './outlet.js'
export {
  OVERLAY_SHORTCUT_MODALS,
  OVERLAY_SHORTCUT_REGIONS,
  crossPlatformDefaults,
  isOverlayShortcutContext,
  registerOverlayShortcut,
  registerShortcutWithFallback,
  type CrossPlatformDefaultsOptions,
  type OverlayShortcutSpec,
  type RegisterShortcutOptions,
  type ShortcutPlatformSlot,
  type ShortcutResolveContextLike,
} from './shortcuts.js'
