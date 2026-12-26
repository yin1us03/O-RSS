// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Article, SearchArticle } from '../../shared/types'
import { useI18n } from '../i18n'
import { formatShortDate } from '../utils'
import {
  BookmarkIcon,
  CheckIcon,
  EyeOffIcon,
  FileTextIcon,
  RefreshIcon,
  StarIcon,
} from './Icons'

interface ArticleListProps {
  title: string
  contextLabel: string | null
  articles: Article[]
  selectedArticleId: number | null
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
  isSearch: boolean
  canMarkAllRead: boolean
  emptyTitle: string
  emptyMessage: string
  onSelectArticle: (id: number) => void
  onToggleRead: (article: Article) => void
  onToggleFavorite: (article: Article) => void
  onMarkAllRead: () => void
  onLoadMore: () => void
}

export default function ArticleList({
  title,
  contextLabel,
  articles,
  selectedArticleId,
  loading,
  loadingMore,
  hasMore,
  isSearch,
  canMarkAllRead,
  emptyTitle,
  emptyMessage,
  onSelectArticle,
  onToggleRead,
  onToggleFavorite,
  onMarkAllRead,
  onLoadMore,
}: ArticleListProps) {
  const { t, tc } = useI18n()
  const selectedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (selectedRef.current) {
      selectedRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [selectedArticleId])

  const countLabel = tc(articles.length, 'articleList.count.one', 'articleList.count.other', {
    count: `${articles.length}${hasMore ? '+' : ''}`,
  })

  return (
    <div className="w-80 h-full flex flex-col bg-app-panel border-r border-app-border shrink-0">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-app-border shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-app-text truncate" title={title}>
            {title}
          </h2>
          <p className="text-[11px] text-app-subtle truncate mt-0.5">
            {loading ? t('articleList.loading') : `${countLabel}${contextLabel ? ` · ${contextLabel}` : ''}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onMarkAllRead}
          disabled={!canMarkAllRead}
          className="text-xs font-medium text-app-muted hover:text-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-app-muted shrink-0"
          title={isSearch ? t('articleList.markAllReadDisabledTitle') : t('articleList.markAllReadTitle')}
        >
          {t('articleList.markAllRead')}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-app-subtle">
            <RefreshIcon className="w-6 h-6 animate-spin" />
            <p className="text-sm">{t('articleList.loadingArticles')}</p>
          </div>
        ) : articles.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full px-6 text-center text-app-subtle">
            <FileTextIcon className="w-12 h-12 mb-3 opacity-40" />
            <p className="text-sm font-medium text-app-muted">{emptyTitle}</p>
            <p className="text-xs mt-1 leading-relaxed">{emptyMessage}</p>
          </div>
        ) : (
          <>
            {articles.map((article) => (
              <ArticleRow
                key={article.id}
                article={article}
                isSelected={article.id === selectedArticleId}
                rowRef={article.id === selectedArticleId ? selectedRef : undefined}
                onSelect={() => onSelectArticle(article.id)}
                onToggleRead={() => onToggleRead(article)}
                onToggleFavorite={() => onToggleFavorite(article)}
              />
            ))}
            {hasMore && (
              <div className="p-3">
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={loadingMore}
                  className="btn-secondary w-full inline-flex items-center justify-center gap-2"
                >
                  {loadingMore && <RefreshIcon className="w-4 h-4 animate-spin" />}
                  {loadingMore ? t('articleList.loading') : t('articleList.loadMore')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

interface ArticleRowProps {
  article: Article
  isSelected: boolean
  rowRef: RefObject<HTMLDivElement> | undefined
  onSelect: () => void
  onToggleRead: () => void
  onToggleFavorite: () => void
}

function ArticleRow({ article, isSelected, rowRef, onSelect, onToggleRead, onToggleFavorite }: ArticleRowProps) {
  const { t, language } = useI18n()
  const [imageBroken, setImageBroken] = useState(false)
  const searchArticle = article as Partial<SearchArticle>
  const title = article.title || t('articleList.untitled')
  const isRead = Boolean(article.is_read)
  const isFavorite = Boolean(article.is_favorite)
  const published = formatShortDate(article.published_at, language)

  return (
    <div
      ref={rowRef}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
      className={`article-item group ${isSelected ? 'active' : ''} ${!isRead ? 'unread' : ''}`}
    >
      <div className="flex gap-3">
        {article.image_url && !imageBroken && (
          <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-app-hover">
            <img
              src={article.image_url}
              alt=""
              className="w-full h-full object-cover"
              loading="lazy"
              onError={() => setImageBroken(true)}
            />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-1.5">
            <h3
              className={`text-sm leading-snug line-clamp-2 flex-1 min-w-0 ${
                !isRead ? 'font-semibold text-app-text' : 'font-normal text-app-muted'
              }`}
            >
              {title}
            </h3>
            <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  onToggleRead()
                }}
                className={`p-1 rounded-md hover:bg-app-border transition-colors ${
                  isRead ? 'text-app-subtle hover:text-app-text' : 'text-accent'
                }`}
                title={isRead ? t('articleList.markUnread') : t('articleList.markRead')}
                aria-label={
                  isRead
                    ? t('articleList.markUnreadAria', { title })
                    : t('articleList.markReadAria', { title })
                }
              >
                {isRead ? <EyeOffIcon className="w-3.5 h-3.5" /> : <CheckIcon className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  onToggleFavorite()
                }}
                className={`p-1 rounded-md hover:bg-app-border transition-colors ${
                  isFavorite ? 'text-accent' : 'text-app-subtle hover:text-accent'
                }`}
                title={
                  isFavorite
                    ? t('articleList.removeFavoriteTitle', { title })
                    : t('articleList.addFavoriteTitle', { title })
                }
                aria-label={
                  isFavorite
                    ? t('articleList.removeFavoriteAria', { title })
                    : t('articleList.addFavoriteAria', { title })
                }
              >
                <StarIcon className="w-3.5 h-3.5" filled={isFavorite} />
              </button>
            </div>
          </div>

          {searchArticle.feed_title && (
            <p className="text-[11px] text-accent/90 truncate mt-0.5">{searchArticle.feed_title}</p>
          )}

          {article.summary && <p className="text-xs text-app-subtle mt-1 line-clamp-2">{article.summary}</p>}

          <div className="flex items-center gap-2 mt-2 text-[11px] text-app-subtle min-w-0">
            {published && <span className="shrink-0">{published}</span>}
            {article.author && (
              <>
                <span className="shrink-0">·</span>
                <span className="truncate">{article.author}</span>
              </>
            )}
            {article.is_saved ? <BookmarkIcon filled className="w-3 h-3 text-accent ml-auto shrink-0" /> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
