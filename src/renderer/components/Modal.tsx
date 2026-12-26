// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '../i18n'
import { XIcon } from './Icons'

const modalStack: symbol[] = []

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  maxWidthClass?: string
  zClass?: string
  closeDisabled?: boolean
}

export default function Modal({
  title,
  onClose,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
  zClass = 'z-50',
  closeDisabled = false,
}: ModalProps) {
  const { t } = useI18n()
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const closeDisabledRef = useRef(closeDisabled)
  closeDisabledRef.current = closeDisabled

  useEffect(() => {
    const token = Symbol('modal')
    modalStack.push(token)
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panelRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (modalStack[modalStack.length - 1] !== token) return
      if (closeDisabledRef.current) return
      event.preventDefault()
      event.stopPropagation()
      onCloseRef.current()
    }
    document.addEventListener('keydown', handleKeyDown, true)

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      const index = modalStack.indexOf(token)
      if (index >= 0) modalStack.splice(index, 1)
      previous?.focus?.()
    }
  }, [])

  return createPortal(
    <div
      className={`fixed inset-0 ${zClass} flex items-center justify-center bg-black/60 backdrop-blur-sm p-4`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} max-h-[85vh] flex flex-col bg-app-panel border border-app-border rounded-2xl shadow-2xl outline-none`}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-app-border shrink-0">
          <h2 id={titleId} className="text-base font-semibold text-app-text truncate">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="btn-icon text-app-muted hover:text-app-text disabled:opacity-40"
            aria-label={t('modal.closeAria')}
            title={t('modal.closeTitle')}
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-4 border-t border-app-border flex items-center justify-end gap-2 shrink-0">{footer}</div>
        )}
      </div>
    </div>,
    document.body
  )
}
