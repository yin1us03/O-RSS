// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import type Database from 'better-sqlite3'
import type {
  AppSettings,
  Article,
  ArticleQuery,
  Category,
  Feed,
  MarkAllReadInput,
  SearchArticle,
  ThemePreference,
  UnreadCount,
  UpdateFeedPatch,
} from '../shared/types'
import { DEFAULT_LANGUAGE, isLanguage, type Language } from '../shared/i18n'
import { ORssError } from './errors'
import { t } from './locale'

type DB = Database.Database

export const DEFAULT_FONT_SIZE = 16
export const MIN_FONT_SIZE = 13
export const MAX_FONT_SIZE = 24

const FEED_SELECT = `
  SELECT f.id, f.title, f.url, f.feed_url, f.description, f.icon, f.category_id,
         c.name AS category, f.created_at, f.updated_at
  FROM feeds f
  LEFT JOIN categories c ON c.id = f.category_id
`

export function listFeeds(db: DB): Feed[] {
  return db
    .prepare(`${FEED_SELECT} ORDER BY (c.name IS NULL) ASC, c.name COLLATE NOCASE ASC, f.title COLLATE NOCASE ASC, f.id ASC`)
    .all() as Feed[]
}

export function getFeedById(db: DB, id: number): Feed | undefined {
  return db.prepare(`${FEED_SELECT} WHERE f.id = ?`).get(id) as Feed | undefined
}

export function findExistingFeed(db: DB, urls: (string | null | undefined)[]): Feed | undefined {
  const unique = [...new Set(urls.map((u) => (u ?? '').trim()).filter((u) => u.length > 0))]
  for (const url of unique) {
    const row = db
      .prepare(`${FEED_SELECT} WHERE f.url = ? OR f.feed_url = ? ORDER BY f.id ASC LIMIT 1`)
      .get(url, url) as Feed | undefined
    if (row) return row
  }
  return undefined
}

export function insertFeed(
  db: DB,
  feed: { title: string; url: string; feed_url: string | null; description: string; icon: string; category_id: number | null }
): number {
  const result = db
    .prepare('INSERT INTO feeds (title, url, feed_url, description, icon, category_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run(feed.title, feed.url, feed.feed_url, feed.description, feed.icon, feed.category_id)
  return Number(result.lastInsertRowid)
}

export function updateFeedMetadata(
  db: DB,
  id: number,
  meta: { title: string; description: string; icon: string; feed_url: string; url?: string | null }
): void {
  db.prepare(
    `UPDATE feeds
     SET title = ?, description = ?, icon = ?, feed_url = ?, url = COALESCE(?, url), updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(meta.title, meta.description, meta.icon, meta.feed_url, meta.url ?? null, id)
}

export function updateFeedRecord(db: DB, id: number, patch: UpdateFeedPatch): Feed {
  const existing = getFeedById(db, id)
  if (!existing) throw new ORssError('NOT_FOUND', t('errors.feedNotFound'))

  const title = patch.title !== undefined ? validateTitle(patch.title, t('fields.feedTitle')) : existing.title
  let categoryId = existing.category_id

  if (patch.category_id !== undefined) {
    if (patch.category_id === null) {
      categoryId = null
    } else {
      const category = db.prepare('SELECT id FROM categories WHERE id = ?').get(patch.category_id) as { id: number } | undefined
      if (!category) throw new ORssError('INVALID_INPUT', t('errors.categorySelectedNotFound'))
      categoryId = category.id
    }
  }

  db.prepare('UPDATE feeds SET title = ?, category_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(title, categoryId, id)
  const updated = getFeedById(db, id)
  if (!updated) throw new ORssError('NOT_FOUND', t('errors.feedNotFound'))
  return updated
}

export function deleteFeedRecord(db: DB, id: number): void {
  const result = db.prepare('DELETE FROM feeds WHERE id = ?').run(id)
  if (result.changes === 0) throw new ORssError('NOT_FOUND', t('errors.feedNotFound'))
}

export interface RefreshableFeed {
  id: number
  title: string
  url: string
  feed_url: string | null
  updated_at: string | null
}

export function listFeedsForRefresh(db: DB, staleMinutes?: number): RefreshableFeed[] {
  if (staleMinutes !== undefined && staleMinutes > 0) {
    return db
      .prepare(
        `SELECT id, title, url, feed_url, updated_at FROM feeds
         WHERE updated_at IS NULL OR datetime(updated_at) <= datetime('now', ?)
         ORDER BY id ASC`
      )
      .all(`-${Math.floor(staleMinutes)} minutes`) as RefreshableFeed[]
  }
  return db.prepare('SELECT id, title, url, feed_url, updated_at FROM feeds ORDER BY id ASC').all() as RefreshableFeed[]
}

// ---------------------------------------------------------------------------
// Articles
// ---------------------------------------------------------------------------

export interface ArticleInsert {
  guid: string
  title: string
  author: string
  summary: string
  content: string
  content_html: string
  url: string
  image_url: string
  published_at: string
}

export function upsertArticles(db: DB, feedId: number, articles: ArticleInsert[]): number {
  const existsByGuid = db.prepare('SELECT id FROM articles WHERE feed_id = ? AND guid = ?')
  const existsByUrl = db.prepare("SELECT id FROM articles WHERE feed_id = ? AND url = ? AND url <> ''")
  const insert = db.prepare(`
    INSERT OR IGNORE INTO articles (feed_id, guid, title, author, summary, content, content_html, url, image_url, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  let inserted = 0
  for (const article of articles) {
    if (existsByGuid.get(feedId, article.guid)) continue
    if (article.url && existsByUrl.get(feedId, article.url)) continue
    const result = insert.run(
      feedId,
      article.guid,
      article.title,
      article.author,
      article.summary,
      article.content,
      article.content_html,
      article.url,
      article.image_url,
      article.published_at || null
    )
    if (result.changes > 0) inserted += 1
  }
  return inserted
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

export function listArticles(db: DB, feedId: number | null, options: ArticleQuery = {}): Article[] {
  const limit = clampInt(options.limit, 100, 1, 500)
  const offset = clampInt(options.offset, 0, 0, Number.MAX_SAFE_INTEGER)
  const where: string[] = []
  const params: (number | string)[] = []

  if (feedId !== null && feedId !== undefined) {
    where.push('feed_id = ?')
    params.push(feedId)
  }
  if (options.unreadOnly) where.push('is_read = 0')
  if (options.favoritesOnly) where.push('is_favorite = 1')
  if (options.savedOnly) where.push('is_saved = 1')

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''
  params.push(limit, offset)
  return db
    .prepare(`SELECT * FROM articles ${whereSql} ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...params) as Article[]
}

export function getArticleById(db: DB, id: number): Article | undefined {
  return db.prepare('SELECT * FROM articles WHERE id = ?').get(id) as Article | undefined
}

export function escapeLikePattern(query: string): string {
  return query.replace(/[\\%_]/g, '\\$&')
}

export function searchArticles(db: DB, query: string, options: { limit?: number; offset?: number } = {}): SearchArticle[] {
  const term = query.trim()
  if (!term) return []
  const limit = clampInt(options.limit, 100, 1, 200)
  const offset = clampInt(options.offset, 0, 0, Number.MAX_SAFE_INTEGER)
  const pattern = `%${escapeLikePattern(term)}%`
  return db
    .prepare(
      `SELECT a.*, f.title AS feed_title
       FROM articles a
       JOIN feeds f ON f.id = a.feed_id
       WHERE a.title LIKE ? ESCAPE '\\'
          OR a.summary LIKE ? ESCAPE '\\'
          OR a.content LIKE ? ESCAPE '\\'
          OR a.content_html LIKE ? ESCAPE '\\'
       ORDER BY a.published_at DESC, a.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(pattern, pattern, pattern, pattern, limit, offset) as SearchArticle[]
}

export function markArticleRead(db: DB, id: number, isRead: boolean): number {
  const result = db.prepare('UPDATE articles SET is_read = ? WHERE id = ?').run(isRead ? 1 : 0, id)
  if (result.changes === 0) throw new ORssError('NOT_FOUND', t('errors.articleNotFound'))
  return isRead ? 1 : 0
}

export function markAllRead(db: DB, input: MarkAllReadInput): number {
  const where: string[] = ['is_read = 0']
  const params: (number | string)[] = []
  if (input.feedId !== null && input.feedId !== undefined) {
    where.push('feed_id = ?')
    params.push(input.feedId)
  }
  if (input.filter === 'favorites') where.push('is_favorite = 1')
  else if (input.filter === 'saved') where.push('is_saved = 1')
  const result = db.prepare(`UPDATE articles SET is_read = 1 WHERE ${where.join(' AND ')}`).run(...params)
  return result.changes
}

export function toggleFavorite(db: DB, id: number): number {
  const row = db.prepare('SELECT is_favorite FROM articles WHERE id = ?').get(id) as { is_favorite: number } | undefined
  if (!row) throw new ORssError('NOT_FOUND', t('errors.articleNotFound'))
  const next = row.is_favorite ? 0 : 1
  db.prepare('UPDATE articles SET is_favorite = ? WHERE id = ?').run(next, id)
  return next
}

export function toggleSaved(db: DB, id: number): number {
  const row = db.prepare('SELECT is_saved FROM articles WHERE id = ?').get(id) as { is_saved: number } | undefined
  if (!row) throw new ORssError('NOT_FOUND', t('errors.articleNotFound'))
  const next = row.is_saved ? 0 : 1
  db.prepare('UPDATE articles SET is_saved = ? WHERE id = ?').run(next, id)
  return next
}

export function getUnreadCounts(db: DB): UnreadCount[] {
  return db
    .prepare(
      `SELECT f.id, f.title, COUNT(a.id) AS unread_count
       FROM feeds f
       LEFT JOIN articles a ON a.feed_id = f.id AND a.is_read = 0
       GROUP BY f.id
       ORDER BY f.title COLLATE NOCASE ASC`
    )
    .all() as UnreadCount[]
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

function validateCategoryName(name: string): string {
  const trimmed = (name ?? '').trim().replace(/\s+/g, ' ')
  if (!trimmed) throw new ORssError('INVALID_INPUT', t('errors.categoryNameEmpty'))
  if (trimmed.length > 60) throw new ORssError('INVALID_INPUT', t('errors.categoryNameTooLong'))
  return trimmed
}

function validateTitle(title: string, label: string): string {
  const trimmed = (title ?? '').trim()
  if (!trimmed) throw new ORssError('INVALID_INPUT', t('errors.fieldEmpty', { field: label }))
  if (trimmed.length > 300) throw new ORssError('INVALID_INPUT', t('errors.fieldTooLong', { field: label, max: 300 }))
  return trimmed
}

export function listCategories(db: DB): Category[] {
  return db.prepare('SELECT id, name, created_at FROM categories ORDER BY name COLLATE NOCASE ASC').all() as Category[]
}

export function getCategoryById(db: DB, id: number): Category | undefined {
  return db.prepare('SELECT id, name, created_at FROM categories WHERE id = ?').get(id) as Category | undefined
}

export function addCategory(db: DB, rawName: string): Category {
  const name = validateCategoryName(rawName)
  const existing = db.prepare('SELECT id FROM categories WHERE name = ?').get(name) as { id: number } | undefined
  if (existing) throw new ORssError('DUPLICATE', t('errors.categoryDuplicate', { name }))
  const result = db.prepare('INSERT INTO categories (name) VALUES (?)').run(name)
  const created = getCategoryById(db, Number(result.lastInsertRowid))
  if (!created) throw new ORssError('DB_ERROR', t('errors.categoryCreateFailed'))
  return created
}

export function ensureCategory(db: DB, rawName: string): number | null {
  const name = (rawName ?? '').trim().replace(/\s+/g, ' ')
  if (!name) return null
  const safeName = name.slice(0, 60)
  const existing = db.prepare('SELECT id FROM categories WHERE name = ?').get(safeName) as { id: number } | undefined
  if (existing) return existing.id
  const result = db.prepare('INSERT INTO categories (name) VALUES (?)').run(safeName)
  return Number(result.lastInsertRowid)
}

export function renameCategory(db: DB, id: number, rawName: string): Category {
  const name = validateCategoryName(rawName)
  const current = getCategoryById(db, id)
  if (!current) throw new ORssError('NOT_FOUND', t('errors.categoryNotFound'))
  const clash = db.prepare('SELECT id FROM categories WHERE name = ? AND id <> ?').get(name, id) as { id: number } | undefined
  if (clash) throw new ORssError('DUPLICATE', t('errors.categoryDuplicate', { name }))
  db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, id)
  const updated = getCategoryById(db, id)
  if (!updated) throw new ORssError('NOT_FOUND', t('errors.categoryNotFound'))
  return updated
}

export function deleteCategoryRecord(db: DB, id: number): void {
  const current = getCategoryById(db, id)
  if (!current) throw new ORssError('NOT_FOUND', t('errors.categoryNotFound'))
  db.transaction(() => {
    db.prepare('UPDATE feeds SET category_id = NULL WHERE category_id = ?').run(id)
    db.prepare('DELETE FROM categories WHERE id = ?').run(id)
  })()
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export function getStoredLanguage(db: DB): Language | undefined {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'language'").get() as
    | { value: string }
    | undefined
  return row && isLanguage(row.value) ? row.value : undefined
}

export function getSettings(db: DB): AppSettings {
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]
  const map = new Map(rows.map((r) => [r.key, r.value]))
  const themeValue = map.get('theme')
  const theme: ThemePreference = themeValue === 'light' ? 'light' : 'dark'
  const parsedFont = Number(map.get('fontSize'))
  const fontSize =
    Number.isFinite(parsedFont) && parsedFont >= MIN_FONT_SIZE && parsedFont <= MAX_FONT_SIZE
      ? Math.floor(parsedFont)
      : DEFAULT_FONT_SIZE
  const storedLanguage = map.get('language')
  const language: Language = isLanguage(storedLanguage) ? storedLanguage : DEFAULT_LANGUAGE
  return { theme, fontSize, language }
}

export function updateSettings(db: DB, patch: Partial<AppSettings>): AppSettings {
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  if (patch.theme !== undefined) {
    if (patch.theme !== 'dark' && patch.theme !== 'light') {
      throw new ORssError('INVALID_INPUT', t('errors.themeInvalid'))
    }
    upsert.run('theme', patch.theme)
  }
  if (patch.fontSize !== undefined) {
    const size = Number(patch.fontSize)
    if (!Number.isFinite(size) || size < MIN_FONT_SIZE || size > MAX_FONT_SIZE) {
      throw new ORssError(
        'INVALID_INPUT',
        t('errors.fontSizeInvalid', { min: MIN_FONT_SIZE, max: MAX_FONT_SIZE })
      )
    }
    upsert.run('fontSize', String(Math.round(size)))
  }
  if (patch.language !== undefined) {
    if (!isLanguage(patch.language)) {
      throw new ORssError('INVALID_INPUT', t('errors.languageInvalid'))
    }
    upsert.run('language', patch.language)
  }
  return getSettings(db)
}
