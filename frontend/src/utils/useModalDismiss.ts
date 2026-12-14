import { useEffect, type MouseEvent } from 'react'

export function useModalDismiss(onClose: () => void, isDisabled = false, isOpen = true) {
  useEffect(() => {
    if (!isOpen) {
      return
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusTarget = document.querySelector<HTMLElement>(
      '[role="dialog"] input:not([disabled]), [role="dialog"] button:not([disabled])'
    )
    focusTarget?.focus()

    return () => {
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isDisabled) {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isDisabled, isOpen])

  return function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !isDisabled) {
      onClose()
    }
  }
}
