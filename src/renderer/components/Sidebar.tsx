// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { useEffect, useMemo, useState } from 'react'
import type { TranslationKey } from '../../shared/i18n'
import type { Language } from '../../shared/i18n'
import type { Category, Feed, UnreadCount, ViewFilter } from '../../shared/types'
import { useI18n } from '../i18n'
import {
  BookmarkIcon,
  EyeIcon,
  FolderIcon,
  FolderPlusIcon,
  KeyboardIcon,
  ListIcon,
  MoonIcon,
  MoreIcon,
  ORssMark,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  RssIcon,
  SearchIcon,
  StarIcon,
  SunIcon,
  TrashIcon,
  XIcon,
} from './Icons'

interface SidebarProps {
  feeds: Feed[]
  categories: Category[]
  unreadCounts: UnreadCount[]
  selectedFeedId: number | null
  viewFilter: ViewFilter
  searchQuery: string
  isDark: boolean
  isRefreshing: boolean
  onSelectNav: (filter: ViewFilter) => void
  onSelectFeed: (id: number) => void
  onSearch: (query: string) => void
  onAddFeed: () => void
  onRefreshAll: () => void
  onEditFeed: (feed: Feed) => void
  onDeleteFeed: (feed: Feed) => void
  onManageCategories: () => void
  onToggleTheme: () => void
  onShowShortcuts: () => void
  onChangeLanguage?: (language: Language) => void
}

const NAV_ITEMS: { filter: ViewFilter; labelKey: TranslationKey; icon: typeof ListIcon }[] = [
  { filter: 'all', labelKey: 'sidebar.nav.all', icon: ListIcon },
  { filter: 'unread', labelKey: 'sidebar.nav.unread', icon: EyeIcon },
  { filter: 'favorites', labelKey: 'sidebar.nav.favorites', icon: StarIcon },
  { filter: 'saved', labelKey: 'sidebar.nav.saved', icon: BookmarkIcon },
]

const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  es: 'Español',
}

export default function Sidebar({
  feeds,
  categories,
  unreadCounts,
  selectedFeedId,
  viewFilter,
  searchQuery,
  isDark,
  isRefreshing,
  onSelectNav,
  onSelectFeed,
  onSearch,
  onAddFeed,
  onRefreshAll,
  onEditFeed,
  onDeleteFeed,
  onManageCategories,
  onToggleTheme,
  onShowShortcuts,
  onChangeLanguage,
}: SidebarProps) {
  const { t, language } = useI18n()
  const [menuOpenId, setMenuOpenId] = useState<number | null>(null)
  const searchActive = searchQuery.trim().length > 0

  const unreadByFeed = useMemo(() => {
    const map = new Map<number, number>()
    for (const item of unreadCounts) map.set(item.id, item.unread_count)
    return map
  }, [unreadCounts])

  const totalUnread = useMemo(
    () => unreadCounts.reduce((sum, item) => sum + item.unread_count, 0),
    [unreadCounts]
  )

  const groupedFeeds = useMemo(() => {
    const groups = categories
      .map((category) => ({
        category,
        feeds: feeds.filter((feed) => feed.category_id === category.id),
      }))
      .filter((group) => group.feeds.length > 0)
    const uncategorized = feeds.filter(
      (feed) => feed.category_id === null || !categories.some((category) => category.id === feed.category_id)
    )
    return { groups, uncategorized }
  }, [feeds, categories])

  useEffect(() => {
    if (menuOpenId === null) return
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Element | null
      if (target && target.closest(`[data-feed-menu="${menuOpenId}"]`)) return
      setMenuOpenId(null)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpenId(null)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpenId])

  const handleNavClick = (filter: ViewFilter) => {
    setMenuOpenId(null)
    onSelectNav(filter)
  }

  return (
    <aside className="w-60 h-full bg-app-sidebar flex flex-col shrink-0 border-r border-app-border">
      <div className="p-4 pb-3 border-b border-app-border flex items-center gap-2">
        <span className="w-7 h-7 text-accent flex items-center justify-center shrink-0">
          <ORssMark className="w-7 h-7" />
        </span>
        <h1 className="text-base font-bold text-app-text tracking-tight">
          O-<span className="text-accent">RSS</span>
        </h1>
      </div>

      <div className="px-3 py-3 border-b border-app-border">
        <div className="relative">
          <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-app-subtle pointer-events-none" />
          <input
            type="text"
            placeholder={t('sidebar.searchPlaceholder')}
            value={searchQuery}
            onChange={(event) => onSearch(event.target.value)}
            className="input-field !pl-8 !pr-8 !py-1.5 text-sm"
            aria-label={t('sidebar.searchAria')}
            spellCheck={false}
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => onSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-app-subtle hover:text-app-text transition-colors"
              aria-label={t('sidebar.clearSearch')}
              title={t('sidebar.clearSearch')}
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {searchActive && <p className="text-[11px] text-app-subtle mt-1.5">{t('sidebar.searchingAll')}</p>}
      </div>

      <nav className="px-2 py-2 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = !searchActive && selectedFeedId === null && viewFilter === item.filter
          return (
            <button
              key={item.filter}
              type="button"
              onClick={() => handleNavClick(item.filter)}
              className={`feed-item w-full ${active ? 'active' : ''}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1 text-left truncate">{t(item.labelKey)}</span>
              {item.filter === 'unread' && totalUnread > 0 && (
                <span className="text-[11px] leading-none bg-accent/20 text-accent px-1.5 py-1 rounded-full font-medium shrink-0">
                  {totalUnread > 999 ? '999+' : totalUnread}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="px-3 py-2 mt-1 flex items-center justify-between border-t border-app-border">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-app-subtle">{t('sidebar.feeds')}</h2>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onManageCategories}
            className="btn-icon text-app-muted hover:text-app-text"
            title={t('sidebar.manageCategories')}
            aria-label={t('sidebar.manageCategories')}
          >
            <FolderPlusIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRefreshAll}
            disabled={isRefreshing || feeds.length === 0}
            className="btn-icon text-app-muted hover:text-app-text"
            title={t('sidebar.refreshAll')}
            aria-label={t('sidebar.refreshAll')}
          >
            <RefreshIcon className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onAddFeed}
            className="btn-icon text-app-muted hover:text-app-text"
            title={t('sidebar.addFeedTitle')}
            aria-label={t('sidebar.addFeed')}
          >
            <PlusIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-1">
        {feeds.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <RssIcon className="w-8 h-8 mx-auto text-app-subtle opacity-50 mb-2" />
            <p className="text-sm text-app-muted">{t('sidebar.emptyFeeds')}</p>
            <button
              type="button"
              onClick={onAddFeed}
              className="mt-3 text-xs font-medium text-accent hover:text-accent-hover transition-colors"
            >
              {t('sidebar.addFirstFeed')}
            </button>
          </div>
        ) : (
          <>
            {groupedFeeds.groups.map((group) => (
              <div key={group.category.id}>
                <div className="flex items-center gap-1.5 px-3 py-1.5 mt-2 text-[11px] font-semibold text-app-subtle uppercase tracking-wider">
                  <FolderIcon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{group.category.name}</span>
                </div>
                {group.feeds.map((feed) => (
                  <FeedRow
                    key={feed.id}
                    feed={feed}
                    unreadCount={unreadByFeed.get(feed.id) ?? 0}
                    isActive={!searchActive && selectedFeedId === feed.id}
                    menuOpen={menuOpenId === feed.id}
                    onSelect={() => {
                      setMenuOpenId(null)
                      onSelectFeed(feed.id)
                    }}
                    onToggleMenu={(open) => setMenuOpenId(open ? feed.id : null)}
                    onEdit={() => onEditFeed(feed)}
                    onDelete={() => onDeleteFeed(feed)}
                  />
                ))}
              </div>
            ))}

            {groupedFeeds.uncategorized.length > 0 && (
              <div>
                {groupedFeeds.groups.length > 0 && (
                  <div className="px-3 py-1.5 mt-2 text-[11px] font-semibold text-app-subtle uppercase tracking-wider">
                    {t('sidebar.uncategorized')}
                  </div>
                )}
                {groupedFeeds.uncategorized.map((feed) => (
                  <FeedRow
                    key={feed.id}
                    feed={feed}
                    unreadCount={unreadByFeed.get(feed.id) ?? 0}
                    isActive={!searchActive && selectedFeedId === feed.id}
                    menuOpen={menuOpenId === feed.id}
                    onSelect={() => {
                      setMenuOpenId(null)
                      onSelectFeed(feed.id)
                    }}
                    onToggleMenu={(open) => setMenuOpenId(open ? feed.id : null)}
                    onEdit={() => onEditFeed(feed)}
                    onDelete={() => onDeleteFeed(feed)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <div className="px-2 py-2 border-t border-app-border">
        <div className="flex items-center justify-between gap-2 px-1 pb-2">
          <label htmlFor="language-select" className="text-[11px] text-app-subtle">
            {t('sidebar.language')}
          </label>
          <select
            id="language-select"
            value={language}
            onChange={(event) => onChangeLanguage?.(event.target.value as Language)}
            disabled={!onChangeLanguage}
            aria-label={t('sidebar.changeLanguage')}
            title={t('sidebar.changeLanguage')}
            className="bg-app-surface border border-app-border rounded-md px-1.5 py-1 text-xs text-app-text outline-none focus:border-accent/60 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {(['es', 'en'] as const).map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_NAMES[code]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onShowShortcuts}
            className="btn-icon text-app-muted hover:text-app-text"
            title={t('sidebar.shortcutsTitle')}
            aria-label={t('sidebar.shortcuts')}
          >
            <KeyboardIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="btn-icon text-app-muted hover:text-app-text"
            title={isDark ? t('sidebar.themeToLight') : t('sidebar.themeToDark')}
            aria-label={isDark ? t('sidebar.themeToLight') : t('sidebar.themeToDark')}
          >
            {isDark ? <SunIcon className="w-4 h-4" /> : <MoonIcon className="w-4 h-4" />}
          </button>
          <span className="ml-auto text-[11px] text-app-subtle pr-1">O-RSS</span>
        </div>
      </div>
    </aside>
  )
}

interface FeedRowProps {
  feed: Feed
  unreadCount: number
  isActive: boolean
  menuOpen: boolean
  onSelect: () => void
  onToggleMenu: (open: boolean) => void
  onEdit: () => void
  onDelete: () => void
}

function FeedRow({
  feed,
  unreadCount,
  isActive,
  menuOpen,
  onSelect,
  onToggleMenu,
  onEdit,
  onDelete,
}: FeedRowProps) {
  const { t } = useI18n()
  const label = feed.title || feed.url
  return (
    <div className="relative group" data-feed-menu={feed.id}>
      <div
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onContextMenu={(event) => {
          event.preventDefault()
          onToggleMenu(true)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onSelect()
          }
        }}
        className={`feed-item w-full !pr-8 ${isActive ? 'active' : ''}`}
        title={label}
      >
        <div className="w-5 h-5 rounded bg-app-hover flex items-center justify-center text-xs shrink-0 overflow-hidden">
          {feed.icon ? (
            <img
              src={feed.icon}
              alt=""
              className="w-full h-full object-cover"
              onError={(event) => event.currentTarget.classList.add('hidden')}
            />
          ) : (
            <RssIcon className="w-3 h-3 text-app-subtle" />
          )}
        </div>
        <span className="truncate flex-1 text-left">{label}</span>
        {unreadCount > 0 && (
          <span className="text-[11px] leading-none bg-accent/20 text-accent px-1.5 py-1 rounded-full font-medium shrink-0">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onToggleMenu(!menuOpen)
        }}
        className={`absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded-md text-app-muted hover:text-app-text hover:bg-app-border transition-opacity ${
          menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
        }`}
        aria-label={t('sidebar.feedOptions', { title: label })}
        title={t('sidebar.feedOptionsTitle')}
      >
        <MoreIcon className="w-4 h-4" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-1 top-[calc(100%-2px)] z-30 w-48 rounded-lg border border-app-border bg-app-panel shadow-xl py-1"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onToggleMenu(false)
              onEdit()
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm text-app-text hover:bg-app-hover transition-colors"
          >
            <PencilIcon className="w-4 h-4 text-app-muted" />
            {t('sidebar.renameCategory')}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onToggleMenu(false)
              onDelete()
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm text-red-500 hover:bg-red-500/10 transition-colors"
          >
            <TrashIcon className="w-4 h-4" />
            {t('sidebar.deleteFeed')}
          </button>
        </div>
      )}
    </div>
  )
}
