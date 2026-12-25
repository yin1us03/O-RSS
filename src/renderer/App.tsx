// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  AddFeedResult,
  AppSettings,
  Article,
  ArticleQuery,
  Category,
  Feed,
  IpcResult,
  OpmlImportOutcome,
  RefreshResult,
  UnreadCount,
  ViewFilter,
} from '../shared/types'
import type { ConfirmOptions, ToastMessage, ToastType } from './types'
import Sidebar from './components/Sidebar'
import ArticleList from './components/ArticleList'
import ArticleViewer from './components/ArticleViewer'
import Toasts from './components/Toasts'
import ConfirmModal from './components/ConfirmModal'
import AddFeedModal from './components/AddFeedModal'
import FeedEditModal from './components/FeedEditModal'
import CategoryManagerModal from './components/CategoryManagerModal'
import ShortcutsModal from './components/ShortcutsModal'
import OpmlSummaryModal from './components/OpmlSummaryModal'
import { copyToClipboard } from './utils'

const PAGE_SIZE = 100
const MIN_FONT_SIZE = 13
const MAX_FONT_SIZE = 24
const DEFAULT_SETTINGS: AppSettings = { theme: 'dark', fontSize: 16 }

type ModalState =
  | { type: 'addFeed' }
  | { type: 'editFeed'; feed: Feed }
  | { type: 'categories' }
  | { type: 'shortcuts' }
  | { type: 'opmlSummary'; outcome: OpmlImportOutcome }
  | null

type ConfirmRequest = ConfirmOptions & { resolve: (accepted: boolean) => void }

export default function App() {
  const [feeds, setFeeds] = useState<Feed[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [unreadCounts, setUnreadCounts] = useState<UnreadCount[]>([])
  const [articles, setArticles] = useState<Article[]>([])
  const [selectedFeedId, setSelectedFeedId] = useState<number | null>(null)
  const [viewFilter, setViewFilter] = useState<ViewFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedArticleId, setSelectedArticleId] = useState<number | null>(null)
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null)
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [loadingList, setLoadingList] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [modal, setModal] = useState<ModalState>(null)
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null)

  const listSeqRef = useRef(0)
  const selectSeqRef = useRef(0)
  const toastIdRef = useRef(0)
  const toastTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map())

  // -------------------------------------------------------------------------
  // Toasts
  // -------------------------------------------------------------------------
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
    const timer = toastTimersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      toastTimersRef.current.delete(id)
    }
  }, [])

  const addToast = useCallback(
    (type: ToastType, message: string) => {
      const id = ++toastIdRef.current
      setToasts((prev) => [...prev.slice(-3), { id, type, message }])
      const timer = setTimeout(
        () => dismissToast(id),
        type === 'error' ? 6500 : 4000
      )
      toastTimersRef.current.set(id, timer)
    },
    [dismissToast]
  )

  useEffect(() => {
    const timers = toastTimersRef.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  // -------------------------------------------------------------------------
  // Data loading
  // -------------------------------------------------------------------------
  const loadUnreadCounts = useCallback(async () => {
    try {
      const result = await window.electronAPI.getUnreadCounts()
      if (result.ok) setUnreadCounts(result.data)
      else console.error('No se pudieron cargar los contadores:', result.error.message)
    } catch (err) {
      console.error('No se pudieron cargar los contadores:', err)
    }
  }, [])

  const loadSidebar = useCallback(async () => {
    try {
      const [feedsResult, categoriesResult, countsResult] = await Promise.all([
        window.electronAPI.getFeeds(),
        window.electronAPI.getCategories(),
        window.electronAPI.getUnreadCounts(),
      ])
      if (feedsResult.ok) setFeeds(feedsResult.data)
      else addToast('error', `No se pudieron cargar los feeds: ${feedsResult.error.message}`)
      if (categoriesResult.ok) setCategories(categoriesResult.data)
      else addToast('error', `No se pudieron cargar las categorías: ${categoriesResult.error.message}`)
      if (countsResult.ok) setUnreadCounts(countsResult.data)
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'No se pudieron cargar los datos.')
    }
  }, [addToast])

  const loadArticlesPage = useCallback(
    async (reset: boolean, offset = 0) => {
      const seq = ++listSeqRef.current
      if (reset) {
        setLoadingList(true)
        setHasMore(false)
      } else {
        setLoadingMore(true)
      }

      const query = searchQuery.trim()
      try {
        let result: IpcResult<Article[]>
        if (query) {
          result = await window.electronAPI.searchArticles(query, { limit: PAGE_SIZE, offset })
        } else {
          const feedId = viewFilter === 'favorites' || viewFilter === 'saved' ? null : selectedFeedId
          const options: ArticleQuery = { limit: PAGE_SIZE, offset }
          if (viewFilter === 'unread') options.unreadOnly = true
          else if (viewFilter === 'favorites') options.favoritesOnly = true
          else if (viewFilter === 'saved') options.savedOnly = true
          result = await window.electronAPI.getArticles(feedId, options)
        }

        if (seq !== listSeqRef.current) return
        if (!result.ok) {
          if (reset) {
            setArticles([])
            setHasMore(false)
          }
          addToast('error', `No se pudieron cargar los artículos: ${result.error.message}`)
          return
        }

        const data = result.data
        if (reset) {
          setArticles(data)
        } else {
          setArticles((prev) => {
            const seen = new Set(prev.map((article) => article.id))
            return [...prev, ...data.filter((article) => !seen.has(article.id))]
          })
        }
        setHasMore(data.length === PAGE_SIZE)
      } catch (err) {
        if (seq !== listSeqRef.current) return
        if (reset) {
          setArticles([])
          setHasMore(false)
        }
        addToast('error', err instanceof Error ? err.message : 'No se pudieron cargar los artículos.')
      } finally {
        if (seq === listSeqRef.current) {
          if (reset) setLoadingList(false)
          else setLoadingMore(false)
        }
      }
    },
    [searchQuery, selectedFeedId, viewFilter, addToast]
  )

  useEffect(() => {
    let cancelled = false
    const init = async () => {
      try {
        const result = await window.electronAPI.getSettings()
        if (!cancelled && result.ok) setSettings(result.data)
      } catch (err) {
        console.error('No se pudieron cargar los ajustes:', err)
      }
      if (!cancelled) await loadSidebar()
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [loadSidebar])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark')
  }, [settings.theme])

  useEffect(() => {
    selectSeqRef.current += 1
    setSelectedArticleId(null)
    setSelectedArticle(null)
    void loadArticlesPage(true, 0)
  }, [loadArticlesPage])

  // -------------------------------------------------------------------------
  // Theme and font size
  // -------------------------------------------------------------------------
  const handleToggleTheme = useCallback(async () => {
    const previous = settings.theme
    const next = previous === 'dark' ? 'light' : 'dark'
    setSettings((prev) => ({ ...prev, theme: next }))
    try {
      const result = await window.electronAPI.updateSettings({ theme: next })
      if (!result.ok) {
        setSettings((prev) => ({ ...prev, theme: previous }))
        addToast('error', `No se pudo guardar el tema: ${result.error.message}`)
        return
      }
      setSettings((prev) => ({ ...prev, ...result.data }))
    } catch (err) {
      setSettings((prev) => ({ ...prev, theme: previous }))
      addToast('error', err instanceof Error ? err.message : 'No se pudo guardar el tema.')
    }
  }, [settings.theme, addToast])

  const changeFontSize = useCallback(
    async (delta: number) => {
      const previous = settings.fontSize
      const next = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, previous + delta))
      if (next === previous) return
      setSettings((prev) => ({ ...prev, fontSize: next }))
      try {
        const result = await window.electronAPI.updateSettings({ fontSize: next })
        if (!result.ok) {
          setSettings((prev) => ({ ...prev, fontSize: previous }))
          addToast('error', `No se pudo guardar el tamaño de letra: ${result.error.message}`)
          return
        }
        setSettings((prev) => ({ ...prev, ...result.data }))
      } catch (err) {
        setSettings((prev) => ({ ...prev, fontSize: previous }))
        addToast('error', err instanceof Error ? err.message : 'No se pudo guardar el tamaño de letra.')
      }
    },
    [settings.fontSize, addToast]
  )

  // -------------------------------------------------------------------------
  // Confirm dialog helper
  // -------------------------------------------------------------------------
  const requestConfirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setConfirmRequest({ ...options, resolve })
    })
  }, [])

  const resolveConfirm = useCallback(
    (accepted: boolean) => {
      const current = confirmRequest
      setConfirmRequest(null)
      current?.resolve(accepted)
    },
    [confirmRequest]
  )

  // -------------------------------------------------------------------------
  // Navigation and selection
  // -------------------------------------------------------------------------
  const handleSelectNav = useCallback((filter: ViewFilter) => {
    setSearchQuery('')
    setSelectedFeedId(null)
    setViewFilter(filter)
  }, [])

  const handleSelectFeed = useCallback((id: number) => {
    setSearchQuery('')
    setSelectedFeedId(id)
    setViewFilter((prev) => (prev === 'favorites' || prev === 'saved' ? 'all' : prev))
  }, [])

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query)
  }, [])

  const handleSelectArticle = useCallback(
    async (id: number) => {
      const seq = ++selectSeqRef.current
      setSelectedArticleId(id)
      try {
        const result = await window.electronAPI.getArticle(id)
        if (selectSeqRef.current !== seq) return
        if (!result.ok) {
          addToast('error', `No se pudo abrir el artículo: ${result.error.message}`)
          return
        }
        const full = result.data
        setSelectedArticle(full)
        if (!full.is_read) {
          const markResult = await window.electronAPI.markArticleRead(id, true)
          if (markResult.ok) {
            setArticles((prev) => prev.map((article) => (article.id === id ? { ...article, is_read: 1 } : article)))
            setSelectedArticle((prev) => (prev && prev.id === id ? { ...prev, is_read: 1 } : prev))
            void loadUnreadCounts()
          } else {
            addToast('error', `No se pudo marcar como leído: ${markResult.error.message}`)
          }
        }
      } catch (err) {
        addToast('error', err instanceof Error ? err.message : 'No se pudo abrir el artículo.')
      }
    },
    [addToast, loadUnreadCounts]
  )

  const handleToggleRead = useCallback(
    async (article: Article) => {
      const current =
        selectedArticle?.id === article.id ? selectedArticle : articles.find((item) => item.id === article.id) ?? article
      const target = !current.is_read
      try {
        const result = await window.electronAPI.markArticleRead(current.id, target)
        if (!result.ok) {
          addToast('error', `No se pudo actualizar el artículo: ${result.error.message}`)
          return
        }
        const nextRead = result.data.is_read
        setArticles((prev) => prev.map((item) => (item.id === current.id ? { ...item, is_read: nextRead } : item)))
        setSelectedArticle((prev) => (prev && prev.id === current.id ? { ...prev, is_read: nextRead } : prev))
        void loadUnreadCounts()
        if (viewFilter === 'unread' && !searchQuery.trim()) {
          void loadArticlesPage(true, 0)
        }
      } catch (err) {
        addToast('error', err instanceof Error ? err.message : 'No se pudo actualizar el artículo.')
      }
    },
    [selectedArticle, articles, viewFilter, searchQuery, addToast, loadUnreadCounts, loadArticlesPage]
  )

  const handleToggleFavorite = useCallback(
    async (article: Article) => {
      const current =
        selectedArticle?.id === article.id ? selectedArticle : articles.find((item) => item.id === article.id) ?? article
      try {
        const result = await window.electronAPI.toggleFavorite(current.id)
        if (!result.ok) {
          addToast('error', `No se pudo actualizar favoritos: ${result.error.message}`)
          return
        }
        const next = result.data.is_favorite
        setArticles((prev) => prev.map((item) => (item.id === current.id ? { ...item, is_favorite: next } : item)))
        setSelectedArticle((prev) => (prev && prev.id === current.id ? { ...prev, is_favorite: next } : prev))
        if (viewFilter === 'favorites' && !searchQuery.trim() && next === 0) {
          void loadArticlesPage(true, 0)
        }
      } catch (err) {
        addToast('error', err instanceof Error ? err.message : 'No se pudo actualizar favoritos.')
      }
    },
    [selectedArticle, articles, viewFilter, searchQuery, addToast, loadArticlesPage]
  )

  const handleToggleSaved = useCallback(
    async (article: Article) => {
      const current =
        selectedArticle?.id === article.id ? selectedArticle : articles.find((item) => item.id === article.id) ?? article
      try {
        const result = await window.electronAPI.toggleSaved(current.id)
        if (!result.ok) {
          addToast('error', `No se pudo actualizar la lista de lectura: ${result.error.message}`)
          return
        }
        const next = result.data.is_saved
        setArticles((prev) => prev.map((item) => (item.id === current.id ? { ...item, is_saved: next } : item)))
        setSelectedArticle((prev) => (prev && prev.id === current.id ? { ...prev, is_saved: next } : prev))
        if (viewFilter === 'saved' && !searchQuery.trim() && next === 0) {
          void loadArticlesPage(true, 0)
        }
      } catch (err) {
        addToast('error', err instanceof Error ? err.message : 'No se pudo actualizar la lista de lectura.')
      }
    },
    [selectedArticle, articles, viewFilter, searchQuery, addToast, loadArticlesPage]
  )

  const handleLoadMore = useCallback(() => {
    if (loadingMore || !hasMore) return
    void loadArticlesPage(false, articles.length)
  }, [loadingMore, hasMore, loadArticlesPage, articles.length])

  // -------------------------------------------------------------------------
  // Mark all read
  // -------------------------------------------------------------------------
  const handleMarkAllRead = useCallback(async () => {
    const query = searchQuery.trim()
    if (query) return
    const scopeFeedId = selectedFeedId
    const filter = viewFilter
    const unreadLoaded = articles.filter((article) => !article.is_read).length
    if (unreadLoaded === 0 && !hasMore) return

    const needsConfirm = scopeFeedId === null || unreadLoaded >= 20
    if (needsConfirm) {
      const scopeFeed = feeds.find((feed) => feed.id === scopeFeedId)
      const scopeText = scopeFeedId === null ? 'de todas las fuentes' : `del feed "${scopeFeed?.title || scopeFeed?.url || ''}"`
      const filterText =
        filter === 'favorites' ? ' (solo favoritos)' : filter === 'saved' ? ' (solo leer más tarde)' : ''
      const accepted = await requestConfirm({
        title: 'Marcar como leídos',
        message: `Se marcarán como leídos los artículos no leídos ${scopeText}${filterText} de esta vista.${
          unreadLoaded > 0 ? `\n\nArtículos no leídos cargados ahora mismo: ${unreadLoaded}.` : ''
        }`,
        confirmLabel: 'Marcar como leídos',
      })
      if (!accepted) return
    }

    try {
      const result = await window.electronAPI.markAllRead({ feedId: scopeFeedId, filter })
      if (!result.ok) {
        addToast('error', `No se pudieron marcar como leídos: ${result.error.message}`)
        return
      }
      addToast(
        'success',
        result.data.updated > 0
          ? `${result.data.updated} artículo(s) marcados como leídos.`
          : 'No había artículos sin leer en esta vista.'
      )
      await Promise.all([loadArticlesPage(true, 0), loadSidebar()])
      if (selectedArticle) {
        const fresh = await window.electronAPI.getArticle(selectedArticle.id)
        if (fresh.ok) setSelectedArticle(fresh.data)
      }
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'No se pudieron marcar como leídos.')
    }
  }, [
    searchQuery,
    selectedFeedId,
    viewFilter,
    articles,
    hasMore,
    feeds,
    requestConfirm,
    addToast,
    loadArticlesPage,
    loadSidebar,
    selectedArticle,
  ])

  // -------------------------------------------------------------------------
  // Refresh, OPML and feed CRUD
  // -------------------------------------------------------------------------
  const handleRefreshAll = useCallback(async () => {
    if (isRefreshing) return
    setIsRefreshing(true)
    try {
      const result = await window.electronAPI.refreshAllFeeds()
      if (!result.ok) {
        addToast('error', `No se pudieron actualizar los feeds: ${result.error.message}`)
        return
      }
      const data = result.data
      if (data.processed === 0) {
        addToast('info', 'No hay feeds para actualizar.')
      } else if (data.failed > 0) {
        const firstError = data.errors[0]
        const detail = firstError ? ` (${firstError.title}: ${firstError.message})` : ''
        addToast(
          'error',
          `Actualización: ${data.ok} correcto(s), ${data.failed} fallido(s), ${data.newArticles} artículo(s) nuevo(s).${detail}`
        )
      } else {
        addToast('success', `Se actualizaron ${data.ok} feed(s): ${data.newArticles} artículo(s) nuevo(s).`)
      }
      await Promise.all([loadSidebar(), loadArticlesPage(true, 0)])
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'No se pudieron actualizar los feeds.')
    } finally {
      setIsRefreshing(false)
    }
  }, [isRefreshing, addToast, loadSidebar, loadArticlesPage])

  const handleImportOpml = useCallback(async () => {
    try {
      const result = await window.electronAPI.importOpml()
      if (!result.ok) {
        addToast('error', `No se pudo importar el OPML: ${result.error.message}`)
        return
      }
      if (result.data.cancelled) return
      setModal({ type: 'opmlSummary', outcome: result.data })
      await Promise.all([loadSidebar(), loadArticlesPage(true, 0)])
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'No se pudo importar el OPML.')
    }
  }, [addToast, loadSidebar, loadArticlesPage])

  const handleExportOpml = useCallback(async () => {
    try {
      const result = await window.electronAPI.exportOpml()
      if (!result.ok) {
        addToast('error', `No se pudo exportar el OPML: ${result.error.message}`)
        return
      }
      if (result.data.cancelled) return
      addToast('success', `Se exportaron ${result.data.exported} feed(s) a OPML.`)
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'No se pudo exportar el OPML.')
    }
  }, [addToast])

  const handleFeedAdded = useCallback(
    async (result: AddFeedResult) => {
      setModal(null)
      setSearchQuery('')
      setViewFilter('all')
      setSelectedFeedId(result.feed.id)
      addToast('success', `Feed añadido: ${result.feed.title} (${result.newArticles} artículo(s)).`)
      await loadSidebar()
    },
    [addToast, loadSidebar]
  )

  const handleFeedSaved = useCallback(
    async (updated: Feed) => {
      setModal(null)
      addToast('success', `Feed actualizado: ${updated.title}`)
      await loadSidebar()
      void loadArticlesPage(true, 0)
    },
    [addToast, loadSidebar, loadArticlesPage]
  )

  const handleDeleteFeed = useCallback(
    async (feed: Feed) => {
      const accepted = await requestConfirm({
        title: 'Eliminar feed',
        message: `¿Eliminar "${feed.title || feed.url}"?\n\nTambién se eliminarán todos sus artículos guardados. Esta acción no se puede deshacer.`,
        confirmLabel: 'Eliminar feed',
        danger: true,
      })
      if (!accepted) return
      try {
        const result = await window.electronAPI.deleteFeed(feed.id)
        if (!result.ok) {
          addToast('error', `No se pudo eliminar el feed: ${result.error.message}`)
          return
        }
        setModal((prev) => (prev && prev.type === 'editFeed' && prev.feed.id === feed.id ? null : prev))
        if (selectedFeedId === feed.id) setSelectedFeedId(null)
        if (selectedArticle?.feed_id === feed.id) {
          selectSeqRef.current += 1
          setSelectedArticleId(null)
          setSelectedArticle(null)
        }
        addToast('success', `Feed eliminado: ${feed.title || feed.url}`)
        await Promise.all([loadSidebar(), loadArticlesPage(true, 0)])
      } catch (err) {
        addToast('error', err instanceof Error ? err.message : 'No se pudo eliminar el feed.')
      }
    },
    [requestConfirm, addToast, selectedFeedId, selectedArticle, loadSidebar, loadArticlesPage]
  )

  const handleCopyLink = useCallback(
    async (article: Article) => {
      if (!article.url) return
      const ok = await copyToClipboard(article.url)
      if (ok) addToast('success', 'Enlace copiado al portapapeles.')
      else addToast('error', 'No se pudo copiar el enlace.')
    },
    [addToast]
  )

  // -------------------------------------------------------------------------
  // Keyboard navigation
  // -------------------------------------------------------------------------
  const navigateArticle = useCallback(
    (direction: 'next' | 'prev') => {
      if (articles.length === 0) return
      const currentIndex = selectedArticleId !== null ? articles.findIndex((article) => article.id === selectedArticleId) : -1
      let nextIndex: number
      if (currentIndex === -1) nextIndex = direction === 'next' ? 0 : articles.length - 1
      else if (direction === 'next') nextIndex = (currentIndex + 1) % articles.length
      else nextIndex = (currentIndex - 1 + articles.length) % articles.length
      const next = articles[nextIndex]
      if (next) void handleSelectArticle(next.id)
    },
    [articles, selectedArticleId, handleSelectArticle]
  )

  const modalOpen = modal !== null || confirmRequest !== null

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (modalOpen) return

      if (event.key === '?') {
        event.preventDefault()
        setModal({ type: 'shortcuts' })
        return
      }
      const key = event.key.toLowerCase()
      if (key === 'j') {
        event.preventDefault()
        navigateArticle('next')
      } else if (key === 'k') {
        event.preventDefault()
        navigateArticle('prev')
      } else if (key === 'm') {
        if (!selectedArticle) return
        event.preventDefault()
        void handleToggleRead(selectedArticle)
      } else if (key === 'f') {
        if (!selectedArticle) return
        event.preventDefault()
        void handleToggleFavorite(selectedArticle)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [modalOpen, navigateArticle, selectedArticle, handleToggleRead, handleToggleFavorite])

  // -------------------------------------------------------------------------
  // Native menu and background refresh events
  // -------------------------------------------------------------------------
  useEffect(() => {
    const offAdd = window.electronAPI.onMenuAddFeed(() => setModal({ type: 'addFeed' }))
    const offImport = window.electronAPI.onMenuImportOpml(() => {
      void handleImportOpml()
    })
    const offExport = window.electronAPI.onMenuExportOpml(() => {
      void handleExportOpml()
    })
    const offDarkMode = window.electronAPI.onMenuToggleDarkMode((isDark) => {
      setSettings((prev) => ({ ...prev, theme: isDark ? 'dark' : 'light' }))
    })
    return () => {
      offAdd()
      offImport()
      offExport()
      offDarkMode()
    }
  }, [handleImportOpml, handleExportOpml])

  useEffect(() => {
    const off = window.electronAPI.onFeedsUpdated((result: RefreshResult) => {
      void loadSidebar()
      void loadArticlesPage(true, 0)
      if (result.newArticles > 0) {
        addToast('success', `Actualización automática: ${result.newArticles} artículo(s) nuevo(s).`)
      }
      if (result.failed > 0) {
        const first = result.errors[0]
        addToast(
          'error',
          `${result.failed} feed(s) no se pudieron actualizar${first ? `: ${first.title} — ${first.message}` : '.'}`
        )
      }
    })
    return off
  }, [loadSidebar, loadArticlesPage, addToast])

  // -------------------------------------------------------------------------
  // Derived view info
  // -------------------------------------------------------------------------
  const query = searchQuery.trim()
  const isSearch = query.length > 0
  const selectedFeed = useMemo(
    () => (selectedFeedId !== null ? feeds.find((feed) => feed.id === selectedFeedId) ?? null : null),
    [feeds, selectedFeedId]
  )

  const totalUnreadAll = useMemo(
    () => unreadCounts.reduce((sum, item) => sum + item.unread_count, 0),
    [unreadCounts]
  )
  const unreadLoaded = useMemo(() => articles.filter((article) => !article.is_read).length, [articles])

  const canMarkAllRead = useMemo(() => {
    if (isSearch || loadingList) return false
    if (viewFilter === 'favorites' || viewFilter === 'saved') return unreadLoaded > 0 || hasMore
    const feedUnread =
      selectedFeedId === null
        ? totalUnreadAll
        : unreadCounts.find((item) => item.id === selectedFeedId)?.unread_count ?? 0
    return feedUnread > 0
  }, [isSearch, loadingList, viewFilter, unreadLoaded, hasMore, selectedFeedId, totalUnreadAll, unreadCounts])

  let listTitle = 'Todos los artículos'
  if (isSearch) listTitle = `Búsqueda: "${query}"`
  else if (viewFilter === 'unread') listTitle = 'No leídos'
  else if (viewFilter === 'favorites') listTitle = 'Favoritos'
  else if (viewFilter === 'saved') listTitle = 'Leer más tarde'
  else if (selectedFeed) listTitle = selectedFeed.title || selectedFeed.url

  let contextLabel: string | null = null
  if (isSearch) contextLabel = 'En todos los feeds'
  else if (selectedFeed && viewFilter !== 'all') contextLabel = selectedFeed.title || selectedFeed.url

  let emptyTitle = 'No hay artículos'
  let emptyMessage = 'Actualiza tus feeds para buscar novedades.'
  if (isSearch) {
    emptyTitle = 'Sin resultados'
    emptyMessage = `No se encontraron artículos que coincidan con "${query}".`
  } else if (viewFilter === 'favorites') {
    emptyTitle = 'No hay favoritos'
    emptyMessage = 'Marca artículos con la estrella (F) para verlos aquí.'
  } else if (viewFilter === 'saved') {
    emptyTitle = 'No hay artículos guardados'
    emptyMessage = 'Usa el marcador para leer artículos más tarde.'
  } else if (viewFilter === 'unread') {
    emptyTitle = 'Todo leído'
    emptyMessage = 'No hay artículos sin leer en esta vista.'
  } else if (selectedFeed) {
    emptyTitle = 'Sin artículos'
    emptyMessage = 'Actualiza el feed para buscar nuevos artículos.'
  } else if (feeds.length === 0) {
    emptyTitle = 'No hay artículos'
    emptyMessage = 'Añade un feed para empezar a leer.'
  }

  const viewerFeedTitle = useMemo(() => {
    if (!selectedArticle) return null
    const feed = feeds.find((item) => item.id === selectedArticle.feed_id)
    return feed ? feed.title || feed.url : null
  }, [selectedArticle, feeds])

  return (
    <div className="flex h-screen w-screen bg-app-bg text-app-text overflow-hidden">
      <Sidebar
        feeds={feeds}
        categories={categories}
        unreadCounts={unreadCounts}
        selectedFeedId={selectedFeedId}
        viewFilter={viewFilter}
        searchQuery={searchQuery}
        isDark={settings.theme === 'dark'}
        isRefreshing={isRefreshing}
        onSelectNav={handleSelectNav}
        onSelectFeed={handleSelectFeed}
        onSearch={handleSearch}
        onAddFeed={() => setModal({ type: 'addFeed' })}
        onRefreshAll={() => void handleRefreshAll()}
        onEditFeed={(feed) => setModal({ type: 'editFeed', feed })}
        onDeleteFeed={(feed) => void handleDeleteFeed(feed)}
        onManageCategories={() => setModal({ type: 'categories' })}
        onToggleTheme={() => void handleToggleTheme()}
        onShowShortcuts={() => setModal({ type: 'shortcuts' })}
      />

      <ArticleList
        title={listTitle}
        contextLabel={contextLabel}
        articles={articles}
        selectedArticleId={selectedArticleId}
        loading={loadingList}
        loadingMore={loadingMore}
        hasMore={hasMore}
        isSearch={isSearch}
        canMarkAllRead={canMarkAllRead}
        emptyTitle={emptyTitle}
        emptyMessage={emptyMessage}
        onSelectArticle={(id) => void handleSelectArticle(id)}
        onToggleRead={(article) => void handleToggleRead(article)}
        onToggleFavorite={(article) => void handleToggleFavorite(article)}
        onMarkAllRead={() => void handleMarkAllRead()}
        onLoadMore={handleLoadMore}
      />

      <ArticleViewer
        article={selectedArticle}
        feedTitle={viewerFeedTitle}
        fontSize={settings.fontSize}
        minFontSize={MIN_FONT_SIZE}
        maxFontSize={MAX_FONT_SIZE}
        onToggleRead={(article) => void handleToggleRead(article)}
        onToggleFavorite={(article) => void handleToggleFavorite(article)}
        onToggleSaved={(article) => void handleToggleSaved(article)}
        onFontDecrease={() => void changeFontSize(-1)}
        onFontIncrease={() => void changeFontSize(1)}
        onCopyLink={(article) => void handleCopyLink(article)}
      />

      {modal?.type === 'addFeed' && (
        <AddFeedModal categories={categories} onClose={() => setModal(null)} onAdded={handleFeedAdded} />
      )}
      {modal?.type === 'editFeed' && (
        <FeedEditModal
          feed={modal.feed}
          categories={categories}
          onClose={() => setModal(null)}
          onSaved={handleFeedSaved}
          onDelete={handleDeleteFeed}
        />
      )}
      {modal?.type === 'categories' && (
        <CategoryManagerModal
          categories={categories}
          onClose={() => setModal(null)}
          onRefresh={loadSidebar}
          confirm={requestConfirm}
        />
      )}
      {modal?.type === 'shortcuts' && <ShortcutsModal onClose={() => setModal(null)} />}
      {modal?.type === 'opmlSummary' && (
        <OpmlSummaryModal outcome={modal.outcome} onClose={() => setModal(null)} />
      )}
      {confirmRequest && (
        <ConfirmModal
          title={confirmRequest.title}
          message={confirmRequest.message}
          confirmLabel={confirmRequest.confirmLabel}
          cancelLabel={confirmRequest.cancelLabel}
          danger={confirmRequest.danger}
          onConfirm={() => resolveConfirm(true)}
          onCancel={() => resolveConfirm(false)}
        />
      )}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
