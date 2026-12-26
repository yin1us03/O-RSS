// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import type { OpmlImportOutcome } from '../../shared/types'
import { useI18n } from '../i18n'
import Modal from './Modal'
import { AlertTriangleIcon } from './Icons'

interface OpmlSummaryModalProps {
  outcome: OpmlImportOutcome
  onClose: () => void
}

export default function OpmlSummaryModal({ outcome, onClose }: OpmlSummaryModalProps) {
  const { t, tc } = useI18n()
  const total = outcome.imported + outcome.duplicates + outcome.failed.length
  return (
    <Modal
      title={t('opmlSummary.title')}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      footer={
        <button type="button" onClick={onClose} className="btn-primary">
          {t('opmlSummary.close')}
        </button>
      }
    >
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-app-border bg-app-surface p-4">
          <p className="text-2xl font-semibold text-emerald-500">{outcome.imported}</p>
          <p className="text-xs text-app-muted mt-1">{t('opmlSummary.imported')}</p>
        </div>
        <div className="rounded-xl border border-app-border bg-app-surface p-4">
          <p className="text-2xl font-semibold text-amber-500">{outcome.duplicates}</p>
          <p className="text-xs text-app-muted mt-1">{t('opmlSummary.duplicates')}</p>
        </div>
        <div className="rounded-xl border border-app-border bg-app-surface p-4">
          <p className="text-2xl font-semibold text-red-500">{outcome.failed.length}</p>
          <p className="text-xs text-app-muted mt-1">{t('opmlSummary.failed')}</p>
        </div>
      </div>

      {total === 0 && <p className="text-sm text-app-muted mt-4">{t('opmlSummary.empty')}</p>}

      {outcome.duplicates > 0 && (
        <p className="text-sm text-app-muted mt-4">
          {tc(outcome.duplicates, 'opmlSummary.skipped.one', 'opmlSummary.skipped.other', {
            count: outcome.duplicates,
          })}
        </p>
      )}

      {outcome.failed.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-app-text flex items-center gap-2 mb-2">
            <AlertTriangleIcon className="w-4 h-4 text-amber-500" />
            {t('opmlSummary.failedHeading')}
          </h3>
          <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {outcome.failed.map((failure, index) => (
              <li
                key={`${failure.url}-${index}`}
                className="rounded-lg border border-app-border bg-app-surface px-3 py-2"
              >
                <p className="text-sm font-medium text-app-text break-words">{failure.title || failure.url}</p>
                <p className="text-xs text-app-subtle break-all mt-0.5">{failure.url}</p>
                <p className="text-xs text-red-500 mt-1 break-words">{failure.message}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  )
}
