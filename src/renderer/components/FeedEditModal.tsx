// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useState, type FormEvent } from 'react'
import type { Category, Feed } from '../../shared/types'
import { useI18n } from '../i18n'
import Modal from './Modal'
import { AlertCircleIcon, TrashIcon } from './Icons'

interface FeedEditModalProps {
  feed: Feed
  categories: Category[]
  onClose: () => void
  onSaved: (feed: Feed) => void | Promise<void>
  onDelete: (feed: Feed) => void | Promise<void>
}

export default function FeedEditModal({ feed, categories, onClose, onSaved, onDelete }: FeedEditModalProps) {
  const { t } = useI18n()
  const [title, setTitle] = useState(feed.title)
  const [categoryId, setCategoryId] = useState(feed.category_id !== null ? String(feed.category_id) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    const trimmed = title.trim()
    if (!trimmed) {
      setError(t('feedEdit.errorEmptyTitle'))
      return
    }
    setSaving(true)
    setError(null)
    try {
      const result = await window.electronAPI.updateFeed(feed.id, {
        title: trimmed,
        category_id: categoryId ? Number(categoryId) : null,
      })
      if (!result.ok) {
        setError(result.error.message)
        setSaving(false)
        return
      }
      await onSaved(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('feedEdit.errorSaveFailed'))
      setSaving(false)
    }
  }

  return (
    <Modal
      title={t('feedEdit.title')}
      onClose={onClose}
      closeDisabled={saving}
      footer={
        <>
          <button
            type="button"
            onClick={() => void onDelete(feed)}
            disabled={saving}
            className="mr-auto inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-medium text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <TrashIcon className="w-4 h-4" />
            {t('feedEdit.delete')}
          </button>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            {t('feedEdit.cancel')}
          </button>
          <button type="submit" form="edit-feed-form" className="btn-primary" disabled={saving}>
            {saving ? t('feedEdit.saving') : t('feedEdit.save')}
          </button>
        </>
      }
    >
      <form id="edit-feed-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="edit-feed-title" className="block text-sm font-medium text-app-text mb-1.5">
            {t('feedEdit.nameLabel')}
          </label>
          <input
            id="edit-feed-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="input-field"
            autoFocus
            disabled={saving}
            maxLength={300}
          />
        </div>

        <div>
          <label htmlFor="edit-feed-category" className="block text-sm font-medium text-app-text mb-1.5">
            {t('feedEdit.categoryLabel')}
          </label>
          <select
            id="edit-feed-category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="input-field"
            disabled={saving}
          >
            <option value="">{t('feedEdit.noCategory')}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-app-border bg-app-surface px-3 py-2.5">
          <p className="text-xs text-app-subtle break-all">
            <span className="font-medium text-app-muted">{t('feedEdit.web')}</span> {feed.url || '—'}
          </p>
          <p className="text-xs text-app-subtle break-all mt-1">
            <span className="font-medium text-app-muted">{t('feedEdit.feed')}</span> {feed.feed_url || feed.url || '—'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-500"
          >
            <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
        )}
      </form>
    </Modal>
  )
}
