import { useState } from 'react'
import type { Feed, UnreadCount } from '../App'

interface Props {
  feeds: Feed[]
  unreadCounts: UnreadCount[]
  selectedFeedId: number | null
  viewFilter: 'all' | 'unread' | 'favorites' | 'saved'
  searchQuery: string
  onSelectFeed: (id: number | null) => void
  onSetViewFilter: (filter: 'all' | 'unread' | 'favorites' | 'saved') => void
  onAddFeed: (url: string) => void
  onRefresh: () => void
  onSearch: (query: string) => void
}

export default function Sidebar({ feeds, unreadCounts, selectedFeedId, viewFilter, searchQuery, onSelectFeed, onSetViewFilter, onAddFeed, onRefresh, onSearch }: Props) {
  const [isAdding, setIsAdding] = useState(false)
  const [newFeedUrl, setNewFeedUrl] = useState('')

  const getUnreadCount = (feedId: number) => {
    const item = unreadCounts.find(u => u.id === feedId)
    return item ? item.unread_count : 0
  }

  const handleSubmitFeed = async () => {
    if (newFeedUrl.trim()) {
      onAddFeed(newFeedUrl.trim())
      setNewFeedUrl('')
      setIsAdding(false)
    }
  }

  const filteredFeeds = searchQuery
    ? feeds.filter(f => f.title.toLowerCase().includes(searchQuery.toLowerCase()) || f.url.toLowerCase().includes(searchQuery.toLowerCase()))
    : feeds

  const categories = [...new Set(filteredFeeds.filter(f => f.category).map(f => f.category as string))].sort()

  return (
    <aside className="w-64 h-full bg-[#1a1a2e] flex flex-col shrink-0 border-r border-white/5">
      <div className="p-4 border-b border-white/5">
        <h1 className="text-lg font-bold text-white tracking-tight">OpenRSS</h1>
      </div>

      <div className="px-3 py-2">
        <div className="relative">
          <input
            type="text"
            placeholder="Buscar artículos..."
            value={searchQuery}
            onChange={(e) => onSearch(e.target.value)}
            className="w-full bg-white/5 text-sm text-gray-200 placeholder-gray-500 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-accent/50"
          />
          <svg className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      <nav className="px-2 py-1 space-y-1">
        <button onClick={() => { onSelectFeed(null); onSetViewFilter('all') }}
          className={`feed-item w-full ${selectedFeedId === null && viewFilter === 'all' ? 'active' : ''}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
          </svg>
          <span>Todos los artículos</span>
        </button>

        <button onClick={() => { onSelectFeed(null); onSetViewFilter('unread' as const) }}
          className={`feed-item w-full ${viewFilter === 'unread' ? 'active' : ''}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <span>No leídos</span>
        </button>

        <button onClick={() => { onSelectFeed(null); onSetViewFilter('favorites' as const) }}
          className={`feed-item w-full ${viewFilter === 'favorites' ? 'active' : ''}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
          </svg>
          <span>Favoritos</span>
        </button>

        <button onClick={() => { onSelectFeed(null); onSetViewFilter('saved' as const) }}
          className={`feed-item w-full ${viewFilter === 'saved' ? 'active' : ''}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
          <span>Leer más tarde</span>
        </button>
      </nav>

      <div className="px-3 py-2 mt-1 flex items-center justify-between border-t border-white/5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">Feeds</h2>
        <div className="flex items-center gap-1">
          <button
            onClick={onRefresh}
            className="btn-icon"
            title="Actualizar feeds"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          <button
            onClick={() => setIsAdding(!isAdding)}
            className="btn-icon"
            title="Añadir feed"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>
      </div>

      {isAdding && (
        <div className="px-3 py-2 border-b border-white/5">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="URL del feed RSS..."
              value={newFeedUrl}
              onChange={(e) => setNewFeedUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmitFeed()}
              className="flex-1 bg-white/5 text-sm text-gray-200 placeholder-gray-500 rounded-lg px-3 py-1.5 outline-none focus:ring-1 focus:ring-accent/50"
              autoFocus
            />
            <button onClick={handleSubmitFeed} className="bg-accent text-white px-3 py-1.5 rounded-lg text-sm hover:bg-accent-hover transition-colors">
              +
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
        {categories.map(cat => (
          <div key={cat}>
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wider px-3 py-1.5 mt-2">{cat}</div>
            {filteredFeeds.filter(f => f.category === cat).map(feed => (
              <FeedItem
                key={feed.id}
                feed={feed}
                unreadCount={getUnreadCount(feed.id)}
                isActive={selectedFeedId === feed.id}
                onClick={() => onSelectFeed(feed.id)}
              />
            ))}
          </div>
        ))}
        {filteredFeeds.filter(f => !f.category).map(feed => (
          <FeedItem
            key={feed.id}
            feed={feed}
            unreadCount={getUnreadCount(feed.id)}
            isActive={selectedFeedId === feed.id}
            onClick={() => onSelectFeed(feed.id)}
          />
        ))}
      </div>
    </aside>
  )
}

function FeedItem({ feed, unreadCount, isActive, onClick }: {
  feed: Feed
  unreadCount: number
  isActive: boolean
  onClick: () => void
}) {
  return (
    <button onClick={onClick} className={`feed-item w-full group ${isActive ? 'active' : ''}`}>
      <div className="w-5 h-5 rounded bg-white/10 flex items-center justify-center text-xs shrink-0 overflow-hidden">
        {feed.icon ? (
          <img src={feed.icon} alt="" className="w-full h-full object-cover" />
        ) : (
          <svg className="w-3 h-3 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6.18 15.64a2.18 2.18 0 010 4.36 2.18 2.18 0 010-4.36M4 4.44A15.56 15.56 0 0119.56 20h-2.83A12.73 12.73 0 004 7.27V4.44m0 5.66a9.9 9.9 0 019.9 9.9h-2.83A7.07 7.07 0 004 12.93v-2.83z" />
          </svg>
        )}
      </div>
      <span className="truncate flex-1 text-left">{feed.title || feed.url}</span>
      {unreadCount > 0 && (
        <span className="text-xs bg-accent/20 text-accent px-1.5 py-0.5 rounded-full font-medium">{unreadCount > 99 ? '99+' : unreadCount}</span>
      )}
    </button>
  )
}
