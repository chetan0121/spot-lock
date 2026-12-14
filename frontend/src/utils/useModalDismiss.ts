import { useEffect, type MouseEvent } from 'react'

export function useModalDismiss(onClose: () => void, isDisabled = false) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isDisabled) {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isDisabled])

  return function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !isDisabled) {
      onClose()
    }
  }
}
