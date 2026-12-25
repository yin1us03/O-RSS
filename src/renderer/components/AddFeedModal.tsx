// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useState, type FormEvent } from 'react'
import type { AddFeedResult, Category, DiscoveredFeed } from '../../shared/types'
import Modal from './Modal'
import { AlertCircleIcon, PlusIcon, RefreshIcon } from './Icons'

interface AddFeedModalProps {
  categories: Category[]
  onClose: () => void
  onAdded: (result: AddFeedResult) => void | Promise<void>
}

export default function AddFeedModal({ categories, onClose, onAdded }: AddFeedModalProps) {
  const [url, setUrl] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [candidates, setCandidates] = useState<DiscoveredFeed[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [pendingUrl, setPendingUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const addFeedUrl = async (feedUrl: string) => {
    setLoading(true)
    setPendingUrl(feedUrl)
    setError(null)
    try {
      const result = await window.electronAPI.addFeed({
        url: feedUrl,
        category_id: categoryId ? Number(categoryId) : null,
      })
      if (!result.ok) {
        setError(result.error.message)
        setLoading(false)
        setPendingUrl(null)
        return
      }
      await onAdded(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo añadir el feed.')
      setLoading(false)
      setPendingUrl(null)
    }
  }

  const handleDiscover = async (event: FormEvent) => {
    event.preventDefault()
    if (loading) return
    const trimmed = url.trim()
    if (!trimmed) {
      setError('Introduce la URL de un feed o de una página web.')
      return
    }
    setLoading(true)
    setPendingUrl(null)
    setError(null)
    setCandidates(null)
    try {
      const result = await window.electronAPI.discoverFeeds(trimmed)
      if (!result.ok) {
        setError(result.error.message)
        setLoading(false)
        return
      }
      if (result.data.kind === 'feed') {
        await addFeedUrl(result.data.feedUrl)
        return
      }
      const list = result.data.candidates
      if (list.length === 1) {
        await addFeedUrl(list[0].url)
        return
      }
      setCandidates(list)
      setLoading(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo buscar el feed.')
      setLoading(false)
    }
  }

  return (
    <Modal
      title="Añadir feed"
      onClose={onClose}
      closeDisabled={loading}
      footer={
        candidates ? (
          <>
            <button
              type="button"
              className="btn-secondary"
              disabled={loading}
              onClick={() => {
                setCandidates(null)
                setError(null)
              }}
            >
              Volver
            </button>
            <button type="button" className="btn-secondary" disabled={loading} onClick={onClose}>
              Cancelar
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn-secondary" disabled={loading} onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" form="add-feed-form" className="btn-primary" disabled={loading}>
              {loading ? 'Buscando...' : 'Buscar y añadir'}
            </button>
          </>
        )
      }
    >
      <form id="add-feed-form" onSubmit={handleDiscover} className="space-y-4">
        <div>
          <label htmlFor="add-feed-url" className="block text-sm font-medium text-app-text mb-1.5">
            URL del feed o de la web
          </label>
          <input
            id="add-feed-url"
            type="text"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://ejemplo.com o https://ejemplo.com/feed.xml"
            className="input-field"
            autoFocus
            disabled={loading}
            autoComplete="off"
            spellCheck={false}
          />
          <p className="text-xs text-app-subtle mt-1.5">
            Si pegas la dirección de una web, se buscarán automáticamente sus feeds RSS o Atom.
          </p>
        </div>

        <div>
          <label htmlFor="add-feed-category" className="block text-sm font-medium text-app-text mb-1.5">
            Categoría
          </label>
          <select
            id="add-feed-category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="input-field"
            disabled={loading}
          >
            <option value="">Sin categoría</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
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

        {loading && (
          <div className="flex items-center gap-2 text-sm text-app-muted">
            <RefreshIcon className="w-4 h-4 animate-spin" />
            <span>{pendingUrl ? 'Añadiendo feed...' : 'Buscando feeds en la URL...'}</span>
          </div>
        )}

        {candidates && (
          <div>
            <p className="text-sm font-medium text-app-text mb-2">
              Se encontraron varios feeds en esa página. Elige cuál añadir:
            </p>
            <div className="space-y-1.5">
              {candidates.map((candidate) => {
                const isPending = pendingUrl === candidate.url
                return (
                  <button
                    key={candidate.url}
                    type="button"
                    disabled={loading}
                    onClick={() => void addFeedUrl(candidate.url)}
                    className="w-full flex items-center gap-3 text-left rounded-lg border border-app-border bg-app-surface hover:bg-app-hover px-3 py-2.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="w-7 h-7 rounded-md bg-accent/10 text-accent flex items-center justify-center shrink-0">
                      {isPending ? <RefreshIcon className="w-4 h-4 animate-spin" /> : <PlusIcon className="w-4 h-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-app-text truncate">
                        {candidate.title || candidate.url}
                      </span>
                      <span className="block text-xs text-app-subtle truncate">{candidate.url}</span>
                    </span>
                    <span className="text-[10px] uppercase tracking-wide font-semibold px-1.5 py-0.5 rounded bg-app-hover text-app-muted shrink-0">
                      {candidate.type}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
