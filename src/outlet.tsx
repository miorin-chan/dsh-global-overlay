import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import type { DialogHandle } from './manager.js'

/** Whether one registered dialog is the active dialog. */
export function useDialogOpen(dialog: DialogHandle): boolean {
  return useSyncExternalStore(dialog.subscribe, dialog.isOpen, dialog.isOpen)
}

export interface DialogOutletProps {
  readonly dialog: DialogHandle
  readonly children: ReactNode
}

/** Render dialog content only while its provider is the active dialog. */
export function DialogOutlet({ dialog, children }: DialogOutletProps): ReactNode {
  return useDialogOpen(dialog) ? children : null
}
