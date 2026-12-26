// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useI18n } from '../i18n'
import type { ToastMessage } from '../types'
import { AlertCircleIcon, CheckCircleIcon, InfoIcon, XIcon } from './Icons'

interface ToastsProps {
  toasts: ToastMessage[]
  onDismiss: (id: number) => void
}

const STYLES: Record<ToastMessage['type'], { border: string; icon: string }> = {
  success: { border: 'border-l-emerald-500', icon: 'text-emerald-500' },
  error: { border: 'border-l-red-500', icon: 'text-red-500' },
  info: { border: 'border-l-sky-500', icon: 'text-sky-500' },
}

export default function Toasts({ toasts, onDismiss }: ToastsProps) {
  const { t } = useI18n()
  if (toasts.length === 0) return null
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[min(24rem,calc(100vw-2rem))] pointer-events-none">
      {toasts.map((toast) => {
        const styles = STYLES[toast.type]
        return (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`toast-item pointer-events-auto flex items-start gap-3 rounded-xl border border-app-border border-l-4 ${styles.border} bg-app-panel px-4 py-3 shadow-2xl`}
          >
            <span className={`mt-0.5 shrink-0 ${styles.icon}`}>
              {toast.type === 'success' && <CheckCircleIcon className="w-4 h-4" />}
              {toast.type === 'error' && <AlertCircleIcon className="w-4 h-4" />}
              {toast.type === 'info' && <InfoIcon className="w-4 h-4" />}
            </span>
            <p className="flex-1 text-sm text-app-text leading-snug break-words">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="shrink-0 text-app-subtle hover:text-app-text transition-colors"
              aria-label={t('toasts.dismiss')}
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
