// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Language } from './i18n'

export type ViewFilter = 'all' | 'unread' | 'favorites' | 'saved'
export type ThemePreference = 'dark' | 'light'

export type ErrorCode =
  | 'INVALID_URL'
  | 'INVALID_INPUT'
  | 'DUPLICATE'
  | 'NOT_FOUND'
  | 'FETCH_FAILED'
  | 'PARSE_FAILED'
  | 'TIMEOUT'
  | 'HTTP_ERROR'
  | 'NO_FEED_FOUND'
  | 'TOO_MANY_REDIRECTS'
  | 'INVALID_CONTENT_TYPE'
  | 'RESPONSE_TOO_LARGE'
  | 'DB_ERROR'
  | 'UNKNOWN'

export interface AppError {
  code: ErrorCode
  message: string
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: AppError }

export interface Feed {
  id: number
  title: string
  url: string
  feed_url: string | null
  description: string | null
  icon: string | null
  category_id: number | null
  category: string | null
  created_at?: string
  updated_at?: string
}

export interface Category {
  id: number
  name: string
  created_at?: string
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
  created_at?: string
}

export interface SearchArticle extends Article {
  feed_title: string
}

export interface UnreadCount {
  id: number
  title: string
  unread_count: number
}

export interface ArticleQuery {
  limit?: number
  offset?: number
  unreadOnly?: boolean
  favoritesOnly?: boolean
  savedOnly?: boolean
}

export interface SearchOptions {
  limit?: number
  offset?: number
}

export interface AppSettings {
  theme: ThemePreference
  fontSize: number
  language: Language
}

export interface DiscoveredFeed {
  title: string
  url: string
  type: string
}

export type DiscoveryResult =
  | { kind: 'feed'; feedUrl: string; title: string }
  | { kind: 'candidates'; candidates: DiscoveredFeed[] }

export interface AddFeedInput {
  url: string
  category_id?: number | null
}

export interface AddFeedResult {
  feed: Feed
  newArticles: number
}

export interface FetchFeedResult {
  title: string
  newArticles: number
}

export interface RefreshError {
  feedId: number
  title: string
  message: string
}

export interface RefreshResult {
  processed: number
  ok: number
  failed: number
  newArticles: number
  errors: RefreshError[]
  trigger?: 'manual' | 'startup' | 'interval'
}

export interface ImportFailure {
  title: string
  url: string
  message: string
}

export interface OpmlImportOutcome {
  cancelled: boolean
  imported: number
  duplicates: number
  failed: ImportFailure[]
}

export interface OpmlExportOutcome {
  cancelled: boolean
  exported: number
}

export interface MarkAllReadInput {
  feedId: number | null
  filter: ViewFilter
}

export interface MarkAllReadResult {
  updated: number
}

export interface UpdateFeedPatch {
  title?: string
  category_id?: number | null
}

export interface ElectronApi {
  // Feeds
  getFeeds: () => Promise<IpcResult<Feed[]>>
  updateFeed: (id: number, patch: UpdateFeedPatch) => Promise<IpcResult<Feed>>
  deleteFeed: (id: number) => Promise<IpcResult<{ deleted: boolean }>>
  discoverFeeds: (inputUrl: string) => Promise<IpcResult<DiscoveryResult>>
  addFeed: (input: AddFeedInput) => Promise<IpcResult<AddFeedResult>>

  // Categories
  getCategories: () => Promise<IpcResult<Category[]>>
  addCategory: (name: string) => Promise<IpcResult<Category>>
  renameCategory: (id: number, name: string) => Promise<IpcResult<Category>>
  deleteCategory: (id: number) => Promise<IpcResult<{ deleted: boolean }>>

  // Articles
  getArticles: (feedId: number | null, options?: ArticleQuery) => Promise<IpcResult<Article[]>>
  getArticle: (id: number) => Promise<IpcResult<Article>>
  markArticleRead: (id: number, isRead: boolean) => Promise<IpcResult<{ is_read: number }>>
  markAllRead: (input: MarkAllReadInput) => Promise<IpcResult<MarkAllReadResult>>
  toggleFavorite: (id: number) => Promise<IpcResult<{ is_favorite: number }>>
  toggleSaved: (id: number) => Promise<IpcResult<{ is_saved: number }>>
  searchArticles: (query: string, options?: SearchOptions) => Promise<IpcResult<SearchArticle[]>>
  getUnreadCounts: () => Promise<IpcResult<UnreadCount[]>>

  // Fetch / refresh
  fetchFeed: (id: number) => Promise<IpcResult<FetchFeedResult>>
  refreshAllFeeds: () => Promise<IpcResult<RefreshResult>>

  // OPML
  importOpml: () => Promise<IpcResult<OpmlImportOutcome>>
  exportOpml: () => Promise<IpcResult<OpmlExportOutcome>>

  // Settings
  getSettings: () => Promise<IpcResult<AppSettings>>
  updateSettings: (patch: Partial<AppSettings>) => Promise<IpcResult<AppSettings>>

  // Events from main process
  onMenuAddFeed: (callback: () => void) => () => void
  onMenuImportOpml: (callback: () => void) => () => void
  onMenuExportOpml: (callback: () => void) => () => void
  onMenuToggleDarkMode: (callback: (isDark: boolean) => void) => () => void
  onFeedsUpdated: (callback: (result: RefreshResult) => void) => () => void
}
