import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import type { OverlayHandle } from './manager.js'

/** Whether one registered overlay is the active overlay. */
export function useOverlayOpen(overlay: OverlayHandle): boolean {
  return useSyncExternalStore(overlay.subscribe, overlay.isOpen, overlay.isOpen)
}

export interface OverlayOutletProps {
  readonly overlay: OverlayHandle
  readonly children: ReactNode
}

/** Render overlay content only while its provider is the active overlay. */
export function OverlayOutlet({ overlay, children }: OverlayOutletProps): ReactNode {
  return useOverlayOpen(overlay) ? children : null
}
