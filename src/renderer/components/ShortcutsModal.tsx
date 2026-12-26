// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TranslationKey } from '../../shared/i18n'
import { useI18n } from '../i18n'
import Modal from './Modal'

interface ShortcutsModalProps {
  onClose: () => void
}

const SHORTCUTS: { keys: string[]; labelKey: TranslationKey }[] = [
  { keys: ['J'], labelKey: 'shortcuts.nextArticle' },
  { keys: ['K'], labelKey: 'shortcuts.prevArticle' },
  { keys: ['M'], labelKey: 'shortcuts.toggleRead' },
  { keys: ['F'], labelKey: 'shortcuts.toggleFavorite' },
  { keys: ['?'], labelKey: 'shortcuts.showHelp' },
  { keys: ['Esc'], labelKey: 'shortcuts.closeDialogs' },
]

export default function ShortcutsModal({ onClose }: ShortcutsModalProps) {
  const { t } = useI18n()
  return (
    <Modal
      title={t('shortcuts.title')}
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <button type="button" onClick={onClose} className="btn-primary">
          {t('shortcuts.gotIt')}
        </button>
      }
    >
      <p className="text-sm text-app-muted mb-4">{t('shortcuts.intro')}</p>
      <ul className="divide-y divide-app-border">
        {SHORTCUTS.map((shortcut) => {
          const label = t(shortcut.labelKey)
          return (
            <li key={shortcut.labelKey} className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-sm text-app-text">{label}</span>
              <span className="flex items-center gap-1 shrink-0">
                {shortcut.keys.map((key) => (
                  <kbd
                    key={key}
                    className="min-w-[1.75rem] text-center px-2 py-0.5 rounded-md border border-app-border bg-app-surface text-xs font-semibold text-app-muted"
                  >
                    {key}
                  </kbd>
                ))}
              </span>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
