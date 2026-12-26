// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useState, type FormEvent } from 'react'
import type { Category } from '../../shared/types'
import { useI18n } from '../i18n'
import type { ConfirmOptions } from '../types'
import Modal from './Modal'
import { AlertCircleIcon, CheckIcon, FolderIcon, PencilIcon, PlusIcon, TrashIcon, XIcon } from './Icons'

interface CategoryManagerModalProps {
  categories: Category[]
  onClose: () => void
  onRefresh: () => Promise<void> | void
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

export default function CategoryManagerModal({
  categories,
  onClose,
  onRefresh,
  confirm,
}: CategoryManagerModalProps) {
  const { t } = useI18n()
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault()
    if (creating || busy) return
    const name = newName.trim()
    if (!name) {
      setError(t('categories.errorEmptyNew'))
      return
    }
    setCreating(true)
    setError(null)
    try {
      const result = await window.electronAPI.addCategory(name)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      setNewName('')
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('categories.errorCreateFailed'))
    } finally {
      setCreating(false)
    }
  }

  const startRename = (category: Category) => {
    setEditingId(category.id)
    setEditName(category.name)
    setError(null)
  }

  const cancelRename = () => {
    setEditingId(null)
    setEditName('')
    setError(null)
  }

  const saveRename = async (category: Category) => {
    if (busy) return
    const name = editName.trim()
    if (!name) {
      setError(t('categories.errorEmptyRename'))
      return
    }
    if (name === category.name) {
      cancelRename()
      return
    }
    setBusy(true)
    setError(null)
    try {
      const result = await window.electronAPI.renameCategory(category.id, name)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      setEditingId(null)
      setEditName('')
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('categories.errorRenameFailed'))
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (category: Category) => {
    if (busy) return
    const accepted = await confirm({
      title: t('categories.confirmDeleteTitle'),
      message: t('categories.confirmDeleteMessage', { name: category.name }),
      confirmLabel: t('categories.confirmDeleteLabel'),
      danger: true,
    })
    if (!accepted) return
    setBusy(true)
    setError(null)
    try {
      const result = await window.electronAPI.deleteCategory(category.id)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      if (editingId === category.id) {
        setEditingId(null)
        setEditName('')
      }
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('categories.errorDeleteFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={t('categories.title')}
      onClose={onClose}
      closeDisabled={busy || creating}
      footer={
        <button type="button" className="btn-primary" onClick={onClose} disabled={busy || creating}>
          {t('categories.close')}
        </button>
      }
    >
      <div className="space-y-4">
        <form onSubmit={handleCreate} className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder={t('categories.newPlaceholder')}
            className="input-field flex-1"
            maxLength={60}
            disabled={creating || busy}
            autoComplete="off"
          />
          <button type="submit" className="btn-primary inline-flex items-center gap-1.5 shrink-0" disabled={creating || busy}>
            <PlusIcon className="w-4 h-4" />
            {creating ? t('categories.creating') : t('categories.create')}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-500"
          >
            <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
        )}

        {categories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-app-subtle">
            <FolderIcon className="w-8 h-8 mb-2 opacity-60" />
            <p className="text-sm">{t('categories.emptyTitle')}</p>
            <p className="text-xs mt-1">{t('categories.emptyHint')}</p>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {categories.map((category) => {
              const isEditing = editingId === category.id
              return (
                <li
                  key={category.id}
                  className="flex items-center gap-2 rounded-lg border border-app-border bg-app-surface px-3 py-2"
                >
                  <FolderIcon className="w-4 h-4 text-app-subtle shrink-0" />
                  {isEditing ? (
                    <>
                      <input
                        type="text"
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        className="input-field flex-1 py-1.5"
                        maxLength={60}
                        autoFocus
                        disabled={busy}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            void saveRename(category)
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn-icon text-emerald-500"
                        onClick={() => void saveRename(category)}
                        disabled={busy}
                        title={t('categories.saveName')}
                        aria-label={t('categories.saveName')}
                      >
                        <CheckIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        className="btn-icon text-app-muted"
                        onClick={cancelRename}
                        disabled={busy}
                        title={t('categories.cancelEditTitle')}
                        aria-label={t('categories.cancelEditAria')}
                      >
                        <XIcon className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 text-sm text-app-text truncate">{category.name}</span>
                      <button
                        type="button"
                        className="btn-icon text-app-muted"
                        onClick={() => startRename(category)}
                        disabled={busy}
                        title={t('categories.renameTitle')}
                        aria-label={t('categories.renameAria', { name: category.name })}
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        className="btn-icon text-app-muted hover:text-red-500"
                        onClick={() => void handleDelete(category)}
                        disabled={busy}
                        title={t('categories.deleteTitle')}
                        aria-label={t('categories.deleteAria', { name: category.name })}
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Modal>
  )
}
