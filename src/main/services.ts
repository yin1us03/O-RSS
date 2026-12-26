// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import type Database from 'better-sqlite3'
import type {
  AddFeedResult,
  DiscoveryResult,
  FetchFeedResult,
  ImportFailure,
  OpmlImportOutcome,
  RefreshResult,
} from '../shared/types'
import { ORssError, toAppError } from './errors'
import { discoverFeeds, fetchAndParseFeed, generateOpml, normalizeUrl, parseOpml } from './feed-fetcher'
import { t } from './locale'
import * as repo from './repository'

type DB = Database.Database

const REFRESH_CONCURRENCY = 3

export interface AddFeedOptions {
  categoryId?: number | null
  categoryName?: string | null
  fallbackTitle?: string
  fallbackSiteUrl?: string
}

function safeNormalize(value: string | undefined | null): string {
  if (!value) return ''
  try {
    return normalizeUrl(value)
  } catch {
    return ''
  }
}

export async function discoverFeedService(inputUrl: string): Promise<DiscoveryResult> {
  return discoverFeeds(inputUrl)
}

export async function addFeedService(db: DB, rawUrl: string, options: AddFeedOptions = {}): Promise<AddFeedResult> {
  const inputUrl = normalizeUrl(rawUrl)

  const existing = repo.findExistingFeed(db, [inputUrl])
  if (existing) {
    throw new ORssError('DUPLICATE', t('errors.feedAlreadySubscribed', { title: existing.title || existing.url }))
  }

  let categoryId: number | null = null
  if (options.categoryId !== undefined && options.categoryId !== null) {
    const category = repo.getCategoryById(db, options.categoryId)
    if (!category) throw new ORssError('INVALID_INPUT', t('errors.categorySelectedNotFound'))
    categoryId = category.id
  }

  const parsed = await fetchAndParseFeed(inputUrl)
  const finalFeedUrl = safeNormalize(parsed.feed_url) || inputUrl
  const siteUrl = safeNormalize(parsed.site_url) || safeNormalize(options.fallbackSiteUrl) || finalFeedUrl

  const duplicate = repo.findExistingFeed(db, [finalFeedUrl, inputUrl])
  if (duplicate) {
    throw new ORssError('DUPLICATE', t('errors.feedAlreadySubscribed', { title: duplicate.title || duplicate.url }))
  }

  if (categoryId === null && options.categoryName && options.categoryName.trim()) {
    categoryId = repo.ensureCategory(db, options.categoryName)
  }

  const title = (parsed.title || options.fallbackTitle || finalFeedUrl).trim().slice(0, 300) || finalFeedUrl
  const description = (parsed.description || '').slice(0, 2000)
  const icon = (parsed.icon || '').slice(0, 2000)

  let feedId = 0
  let newArticles = 0
  db.transaction(() => {
    feedId = repo.insertFeed(db, {
      title,
      url: siteUrl,
      feed_url: finalFeedUrl,
      description,
      icon,
      category_id: categoryId,
    })
    newArticles = repo.upsertArticles(db, feedId, parsed.articles)
  })()

  const feed = repo.getFeedById(db, feedId)
  if (!feed) throw new ORssError('DB_ERROR', t('errors.feedSaveFailed'))
  return { feed, newArticles }
}

export async function fetchFeedService(db: DB, feedId: number): Promise<FetchFeedResult> {
  const feed = repo.getFeedById(db, feedId)
  if (!feed) throw new ORssError('NOT_FOUND', t('errors.feedNotFound'))

  const candidates: string[] = []
  for (const candidate of [feed.feed_url, feed.url]) {
    if (candidate && !candidates.includes(candidate)) candidates.push(candidate)
  }
  if (candidates.length === 0) throw new ORssError('INVALID_URL', t('errors.feedNoValidUrl'))

  let parsed = null
  let usedUrl = ''
  let firstError: unknown = null
  for (const candidate of candidates) {
    try {
      parsed = await fetchAndParseFeed(candidate)
      usedUrl = candidate
      break
    } catch (err) {
      if (!firstError) firstError = err
    }
  }
  if (!parsed) throw firstError ?? new ORssError('FETCH_FAILED', t('errors.feedRefreshFailed'))

  const resolvedFeedUrl = safeNormalize(parsed.feed_url) || usedUrl
  const resolvedSiteUrl = safeNormalize(parsed.site_url) || feed.url || resolvedFeedUrl
  // Keep the user's custom feed name: only use the upstream title when the feed has no title yet.
  const title = (feed.title || parsed.title || resolvedFeedUrl).slice(0, 300)
  const description = (parsed.description || feed.description || '').slice(0, 2000)
  const icon = (parsed.icon || feed.icon || '').slice(0, 2000)

  let newArticles = 0
  db.transaction(() => {
    repo.updateFeedMetadata(db, feedId, {
      title,
      description,
      icon,
      feed_url: resolvedFeedUrl,
      url: resolvedSiteUrl,
    })
    newArticles = repo.upsertArticles(db, feedId, parsed.articles)
  })()

  return { title, newArticles }
}

export async function refreshAllFeedsService(
  db: DB,
  options: { trigger?: 'manual' | 'startup' | 'interval'; staleMinutes?: number } = {}
): Promise<RefreshResult> {
  const feeds = repo.listFeedsForRefresh(db, options.staleMinutes)
  const queue = [...feeds]
  const errors: RefreshResult['errors'] = []
  let ok = 0
  let processed = 0
  let newArticles = 0

  const worker = async (): Promise<void> => {
    for (;;) {
      const feed = queue.shift()
      if (!feed) return
      processed += 1
      try {
        const result = await fetchFeedService(db, feed.id)
        ok += 1
        newArticles += result.newArticles
      } catch (err) {
        const appError = toAppError(err)
        errors.push({
          feedId: feed.id,
          title: feed.title || feed.url,
          message: appError.message,
        })
        console.error(`Error refreshing feed ${feed.id} (${feed.url}): ${appError.message}`)
      }
    }
  }

  const workerCount = Math.min(REFRESH_CONCURRENCY, Math.max(1, feeds.length))
  if (feeds.length > 0) {
    await Promise.all(Array.from({ length: workerCount }, () => worker()))
  }
  errors.sort((a, b) => a.feedId - b.feedId)

  return {
    processed,
    ok,
    failed: errors.length,
    newArticles,
    errors,
    trigger: options.trigger ?? 'manual',
  }
}

export type OpmlImportResult = Omit<OpmlImportOutcome, 'cancelled'>

export async function importOpmlContent(db: DB, content: string): Promise<OpmlImportResult> {
  const feeds = parseOpml(content)
  let imported = 0
  let duplicates = 0
  const failed: ImportFailure[] = []

  for (const feed of feeds) {
    const existing = repo.findExistingFeed(db, [feed.feed_url])
    if (existing) {
      duplicates += 1
      continue
    }
    try {
      await addFeedService(db, feed.feed_url, {
        categoryName: feed.category,
        fallbackTitle: feed.title,
        fallbackSiteUrl: feed.url !== feed.feed_url ? feed.url : undefined,
      })
      imported += 1
    } catch (err) {
      const appError = toAppError(err)
      if (appError.code === 'DUPLICATE') {
        duplicates += 1
      } else {
        failed.push({ title: feed.title, url: feed.feed_url, message: appError.message })
        console.error(`Error importing OPML feed ${feed.feed_url}: ${appError.message}`)
      }
    }
  }

  return { imported, duplicates, failed }
}

export function exportOpmlContent(db: DB): string {
  const feeds = repo.listFeeds(db).map((feed) => ({
    title: feed.title,
    url: feed.url,
    feed_url: feed.feed_url || feed.url,
    category: feed.category,
  }))
  return generateOpml(feeds)
}
