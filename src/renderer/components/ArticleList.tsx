import { useRef, useEffect } from 'react'
import type { Article } from '../App'

interface Props {
  articles: Article[]
  selectedArticleId: number | null
  onSelectArticle: (id: number) => void
  onToggleFavorite: (id: number) => void
  onMarkAllRead: () => void
}

export default function ArticleList({ articles, selectedArticleId, onSelectArticle, onToggleFavorite, onMarkAllRead }: Props) {
  const listRef = useRef<HTMLDivElement>(null)
  const selectedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (selectedRef.current) {
      selectedRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [selectedArticleId])

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return ''
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) return date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
    if (days === 1) return 'Ayer'
    if (days < 7) return date.toLocaleDateString('es', { weekday: 'long' })
    return date.toLocaleDateString('es', { day: 'numeric', month: 'short' })
  }

  return (
    <div className="w-96 h-full flex flex-col bg-[#12121e] border-r border-white/5 shrink-0">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <h2 className="text-sm font-semibold text-gray-300">
          Artículos {articles.length > 0 && <span className="text-gray-500 font-normal">({articles.length})</span>}
        </h2>
        <button
          onClick={onMarkAllRead}
          className="text-xs text-gray-500 hover:text-accent transition-colors"
          title="Marcar todos como leídos"
        >
          Leer todo
        </button>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto">
        {articles.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-600 px-4">
            <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
            </svg>
            <p className="text-sm">No hay artículos</p>
            <p className="text-xs mt-1">Añade un feed para empezar</p>
          </div>
        ) : (
          articles.map(article => (
            <div
              key={article.id}
              ref={article.id === selectedArticleId ? selectedRef : null}
              onClick={() => onSelectArticle(article.id)}
              className={`article-item ${article.id === selectedArticleId ? 'active' : ''} ${!article.is_read ? 'unread' : ''}`}
            >
              <div className="flex gap-3">
                {article.image_url && (
                  <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-white/5">
                    <img
                      src={article.image_url}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                    />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className={`text-sm leading-snug line-clamp-2 ${!article.is_read ? 'font-semibold text-white' : 'font-normal text-gray-300'}`}>
                    {article.title}
                  </h3>
                  {article.summary && (
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{article.summary}</p>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs text-gray-600">{formatDate(article.published_at)}</span>
                    {article.is_favorite ? 1 : 0 ? (
                      <span className="text-accent">
                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                        </svg>
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
