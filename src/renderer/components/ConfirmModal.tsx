// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useI18n } from '../i18n'
import Modal from './Modal'

interface ConfirmModalProps {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmModal({
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { t } = useI18n()
  return (
    <Modal
      title={title}
      onClose={onCancel}
      zClass="z-[70]"
      maxWidthClass="max-w-md"
      footer={
        <>
          <button type="button" onClick={onCancel} className="btn-secondary">
            {cancelLabel ?? t('confirm.defaultCancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={
              danger
                ? 'px-3.5 py-2 rounded-lg text-sm font-medium text-white bg-red-600 hover:bg-red-500 transition-colors'
                : 'btn-primary'
            }
          >
            {confirmLabel ?? t('confirm.defaultConfirm')}
          </button>
        </>
      }
    >
      <p className="text-sm text-app-muted leading-relaxed whitespace-pre-line">{message}</p>
    </Modal>
  )
}
