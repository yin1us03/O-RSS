import { useState, useEffect, useCallback } from 'react'
import Sidebar from './components/Sidebar'
import ArticleList from './components/ArticleList'
import ArticleViewer from './components/ArticleViewer'

export interface Feed {
  id: number
  title: string
  url: string
  feed_url: string | null
  description: string | null
  icon: string | null
  category: string | null
}

export interface Article {
  id: number
  feed_id: number
  guid: string
  title: string
  author: string | null
  summary: string | null
  content: string | null
  content_html: string | null
  url: string | null
  image_url: string | null
  is_read: number
  is_favorite: number
  is_saved: number
  published_at: string | null
}

export interface UnreadCount {
  id: number
  title: string
  unread_count: number
}

declare global {
  interface Window {
    electronAPI: {
      getFeeds: () => Promise<Feed[]>
      getFeed: (id: number) => Promise<Feed>
      addFeed: (feed: { title: string; url: string; feed_url?: string; description?: string; icon?: string; category?: string }) => Promise<number>
      deleteFeed: (id: number) => Promise<boolean>
      updateFeed: (id: number, feed: { title?: string; category?: string }) => Promise<boolean>
      getCategories: () => Promise<{ id: number; name: string }[]>
      addCategory: (name: string) => Promise<number>
      deleteCategory: (id: number) => Promise<boolean>
      getArticles: (feedId: number | null, options?: { limit?: number; offset?: number; unreadOnly?: boolean; favoritesOnly?: boolean }) => Promise<Article[]>
      getArticle: (id: number) => Promise<Article>
      addArticle: (article: {
        feed_id: number; guid: string; title: string; author?: string
        summary?: string; content?: string; content_html?: string
        url?: string; image_url?: string; published_at?: string
      }) => Promise<number>
      markArticleRead: (id: number, isRead: boolean) => Promise<boolean>
      markAllRead: (feedId: number) => Promise<boolean>
      toggleFavorite: (id: number) => Promise<boolean>
      toggleSaved: (id: number) => Promise<boolean>
      searchArticles: (query: string) => Promise<(Article & { feed_title: string })[]>
      getUnreadCounts: () => Promise<UnreadCount[]>
      onMenuAddFeed: (callback: () => void) => () => void
      onMenuImportOpml: (callback: () => void) => () => void
      onMenuExportOpml: (callback: () => void) => () => void
      onMenuToggleDarkMode: (callback: (isDark: boolean) => void) => () => void
    }
  }
}

export default function App() {
  const [selectedFeedId, setSelectedFeedId] = useState<number | null>(null)
  const [selectedArticleId, setSelectedArticleId] = useState<number | null>(null)
  const [feeds, setFeeds] = useState<Feed[]>([])
  const [articles, setArticles] = useState<Article[]>([])
  const [unreadCounts, setUnreadCounts] = useState<UnreadCount[]>([])
  const [viewFilter, setViewFilter] = useState<'all' | 'unread' | 'favorites' | 'saved'>('all')
  const [isDark, setIsDark] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null)

  const loadFeeds = useCallback(async () => {
    const data = await window.electronAPI.getFeeds()
    setFeeds(data)
  }, [])

  const loadUnreadCounts = useCallback(async () => {
    const data = await window.electronAPI.getUnreadCounts()
    setUnreadCounts(data)
  }, [])

  const loadArticles = useCallback(async () => {
    let feedId: number | null = selectedFeedId
    if (viewFilter === 'favorites') feedId = null
    if (viewFilter === 'saved') feedId = null

    let data: Article[]
    if (viewFilter === 'favorites') {
      data = await window.electronAPI.getArticles(null, { favoritesOnly: true, limit: 200 })
    } else if (viewFilter === 'saved') {
      data = await window.electronAPI.getArticles(null, { limit: 200 })
      data = data.filter(a => a.is_saved)
    } else if (viewFilter === 'unread' && feedId) {
      data = await window.electronAPI.getArticles(feedId, { unreadOnly: true, limit: 200 })
    } else {
      data = await window.electronAPI.getArticles(feedId, { limit: 200 })
    }
    setArticles(data)
  }, [selectedFeedId, viewFilter])

  useEffect(() => {
    loadFeeds()
    loadUnreadCounts()
  }, [loadFeeds, loadUnreadCounts])

  useEffect(() => {
    loadArticles()
    setSelectedArticleId(null)
    setSelectedArticle(null)
  }, [loadArticles])

  const handleSelectFeed = useCallback((feedId: number | null) => {
    setSelectedFeedId(feedId)
    setViewFilter('all')
  }, [])

  const handleSelectArticle = useCallback(async (articleId: number) => {
    setSelectedArticleId(articleId)
    const article = articles.find(a => a.id === articleId)
    if (article && !article.is_read) {
      await window.electronAPI.markArticleRead(articleId, true)
      setArticles(prev => prev.map(a => a.id === articleId ? { ...a, is_read: 1 } : a))
      loadUnreadCounts()
    }
    const fullArticle = await window.electronAPI.getArticle(articleId)
    setSelectedArticle(fullArticle)
  }, [articles, loadUnreadCounts])

  const handleToggleFavorite = useCallback(async (articleId: number) => {
    const result = await window.electronAPI.toggleFavorite(articleId)
    setArticles(prev => prev.map(a => a.id === articleId ? { ...a, is_favorite: result ? 1 : 0 } : a))
    if (selectedArticle && selectedArticle.id === articleId) {
      setSelectedArticle({ ...selectedArticle, is_favorite: result ? 1 : 0 })
    }
  }, [selectedArticle])

  const handleToggleSaved = useCallback(async (articleId: number) => {
    const result = await window.electronAPI.toggleSaved(articleId)
    setArticles(prev => prev.map(a => a.id === articleId ? { ...a, is_saved: result ? 1 : 0 } : a))
    if (selectedArticle && selectedArticle.id === articleId) {
      setSelectedArticle({ ...selectedArticle, is_saved: result ? 1 : 0 })
    }
  }, [selectedArticle])

  const handleNavigateArticle = useCallback((direction: 'next' | 'prev') => {
    if (articles.length === 0) return
    const currentIndex = selectedArticleId ? articles.findIndex(a => a.id === selectedArticleId) : -1
    let newIndex: number
    if (direction === 'next') {
      newIndex = currentIndex < articles.length - 1 ? currentIndex + 1 : 0
    } else {
      newIndex = currentIndex > 0 ? currentIndex - 1 : articles.length - 1
    }
    if (articles[newIndex]) {
      handleSelectArticle(articles[newIndex].id)
    }
  }, [articles, selectedArticleId, handleSelectArticle])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      switch (e.key.toLowerCase()) {
        case 'j':
          e.preventDefault()
          handleNavigateArticle('next')
          break
        case 'k':
          e.preventDefault()
          handleNavigateArticle('prev')
          break
        case 'm':
          e.preventDefault()
          if (selectedArticleId) {
            const article = articles.find(a => a.id === selectedArticleId)
            if (article) {
              window.electronAPI.markArticleRead(selectedArticleId, !!article.is_read)
              setArticles(prev => prev.map(a => a.id === selectedArticleId ? { ...a, is_read: a.is_read ? 0 : 1 } : a))
              loadUnreadCounts()
            }
          }
          break
        case 'f':
          e.preventDefault()
          if (selectedArticleId) {
            handleToggleFavorite(selectedArticleId)
          }
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedArticleId, articles, handleNavigateArticle, handleToggleFavorite, loadUnreadCounts])

  useEffect(() => {
    const cleanupAddFeed = window.electronAPI.onMenuAddFeed(() => {
      const url = prompt('Introduce la URL del feed RSS:')
      if (url) {
        handleAddFeed(url)
      }
    })
    return cleanupAddFeed
  }, [feeds])

  const handleAddFeed = useCallback(async (url: string) => {
    try {
      const feedData = await window.electronAPI.addFeed({
        title: url,
        url: url,
      })
      if (feedData) {
        loadFeeds()
        loadUnreadCounts()
      }
    } catch (err) {
      console.error('Error adding feed:', err)
    }
  }, [loadFeeds, loadUnreadCounts])

  return (
    <div className="flex h-screen w-screen bg-[#0f0f1a]">
      <Sidebar
        feeds={feeds}
        unreadCounts={unreadCounts}
        selectedFeedId={selectedFeedId}
        viewFilter={viewFilter}
        onSelectFeed={handleSelectFeed}
        onSetViewFilter={setViewFilter}
        onAddFeed={handleAddFeed}
        onRefresh={loadFeeds}
      />
      <ArticleList
        articles={articles}
        selectedArticleId={selectedArticleId}
        onSelectArticle={handleSelectArticle}
        onToggleFavorite={handleToggleFavorite}
        onMarkAllRead={() => selectedFeedId && window.electronAPI.markAllRead(selectedFeedId).then(() => { loadArticles(); loadUnreadCounts() })}
      />
      <ArticleViewer
        article={selectedArticle}
        onToggleFavorite={handleToggleFavorite}
        onToggleSaved={handleToggleSaved}
        feeds={feeds}
      />
    </div>
  )
}
