// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import Database from 'better-sqlite3'

let db: Database.Database | null = null

interface OldArticleRow {
  id: number
  feed_id: number
  guid: string
  title: string | null
  author: string | null
  summary: string | null
  content: string | null
  content_html: string | null
  url: string | null
  image_url: string | null
  is_read: number | null
  is_favorite: number | null
  is_saved: number | null
  published_at: string | null
  created_at: string | null
}

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS feeds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL,
    feed_url TEXT,
    description TEXT DEFAULT '',
    icon TEXT DEFAULT '',
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    feed_id INTEGER NOT NULL,
    guid TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    author TEXT DEFAULT '',
    summary TEXT DEFAULT '',
    content TEXT DEFAULT '',
    content_html TEXT DEFAULT '',
    url TEXT DEFAULT '',
    image_url TEXT DEFAULT '',
    is_read INTEGER NOT NULL DEFAULT 0,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    is_saved INTEGER NOT NULL DEFAULT 0,
    published_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(feed_id, guid),
    FOREIGN KEY (feed_id) REFERENCES feeds(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_articles_feed_id ON articles(feed_id);
  CREATE INDEX IF NOT EXISTS idx_articles_feed_url ON articles(feed_id, url);
  CREATE INDEX IF NOT EXISTS idx_articles_is_read ON articles(is_read);
  CREATE INDEX IF NOT EXISTS idx_articles_is_favorite ON articles(is_favorite);
  CREATE INDEX IF NOT EXISTS idx_articles_is_saved ON articles(is_saved);
  CREATE INDEX IF NOT EXISTS idx_articles_published_at ON articles(published_at);
  CREATE INDEX IF NOT EXISTS idx_feeds_category_id ON feeds(category_id);
  CREATE INDEX IF NOT EXISTS idx_feeds_url ON feeds(url);
  CREATE INDEX IF NOT EXISTS idx_feeds_feed_url ON feeds(feed_url);
`

function tableExists(conn: Database.Database, name: string): boolean {
  const row = conn
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name) as { name: string } | undefined
  return Boolean(row)
}

function columnNames(conn: Database.Database, table: string): string[] {
  const rows = conn.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
  return rows.map((r) => r.name)
}

function mergeArticle(keep: OldArticleRow, dup: OldArticleRow): void {
  keep.is_read = Math.max(keep.is_read ?? 0, dup.is_read ?? 0)
  keep.is_favorite = Math.max(keep.is_favorite ?? 0, dup.is_favorite ?? 0)
  keep.is_saved = Math.max(keep.is_saved ?? 0, dup.is_saved ?? 0)
  if ((dup.content_html?.length ?? 0) > (keep.content_html?.length ?? 0)) keep.content_html = dup.content_html
  if ((dup.content?.length ?? 0) > (keep.content?.length ?? 0)) keep.content = dup.content
  if ((dup.summary?.length ?? 0) > (keep.summary?.length ?? 0)) keep.summary = dup.summary
  if (!keep.author && dup.author) keep.author = dup.author
  if (!keep.url && dup.url) keep.url = dup.url
  if (!keep.image_url && dup.image_url) keep.image_url = dup.image_url
  if (!keep.published_at && dup.published_at) keep.published_at = dup.published_at
  if (!keep.title && dup.title) keep.title = dup.title
}

function dedupeArticles(rows: OldArticleRow[]): OldArticleRow[] {
  const merged = new Map<string, OldArticleRow>()
  const result: OldArticleRow[] = []
  for (const row of rows) {
    const title = (row.title ?? '').trim()
    const url = (row.url ?? '').trim()
    if (url || title) {
      const key = `${row.feed_id}\u0000${url}\u0000${title}`
      const existing = merged.get(key)
      if (existing) {
        mergeArticle(existing, row)
        continue
      }
      merged.set(key, row)
    }
    result.push(row)
  }
  return result
}

function migrateToV1(conn: Database.Database, dbPath: string): void {
  const hadOldFeeds = tableExists(conn, 'feeds')
  const hadOldArticles = tableExists(conn, 'articles')
  const hadOldCategories = tableExists(conn, 'categories')
  const oldFeeds = hadOldFeeds && columnNames(conn, 'feeds').includes('category')

  // Schema already new (e.g. created previously without stamping user_version).
  if (hadOldFeeds && !oldFeeds) {
    conn.exec(SCHEMA_SQL)
    conn.pragma('user_version = 1')
    return
  }

  if (oldFeeds && dbPath !== ':memory:') {
    let rows = 0
    if (hadOldFeeds) rows += (conn.prepare('SELECT COUNT(*) AS c FROM feeds').get() as { c: number }).c
    if (hadOldArticles) rows += (conn.prepare('SELECT COUNT(*) AS c FROM articles').get() as { c: number }).c
    if (hadOldCategories) rows += (conn.prepare('SELECT COUNT(*) AS c FROM categories').get() as { c: number }).c
    if (rows > 0) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      const backupPath = `${dbPath}.bak-v0-${stamp}`
      conn.prepare('VACUUM INTO ?').run(backupPath)
      console.log('Database backup created at:', backupPath)
    }
  }

  conn.pragma('foreign_keys = OFF')
  try {
    const migrate = conn.transaction(() => {
      if (hadOldArticles) conn.exec('ALTER TABLE articles RENAME TO _old_articles')
      if (hadOldFeeds) conn.exec('ALTER TABLE feeds RENAME TO _old_feeds')
      if (hadOldCategories) conn.exec('ALTER TABLE categories RENAME TO _old_categories')

      conn.exec(SCHEMA_SQL)

      if (oldFeeds) {
        const categoryIds = new Map<string, number>()

        if (hadOldCategories) {
          const oldCats = conn.prepare('SELECT id, name, created_at FROM _old_categories ORDER BY id').all() as {
            id: number
            name: string
            created_at: string | null
          }[]
          const insertCat = conn.prepare('INSERT OR IGNORE INTO categories (id, name, created_at) VALUES (?, ?, ?)')
          for (const cat of oldCats) {
            const name = (cat.name ?? '').trim()
            if (!name) continue
            insertCat.run(cat.id, name, cat.created_at || new Date().toISOString())
            const row = conn.prepare('SELECT id FROM categories WHERE name = ?').get(name) as { id: number } | undefined
            if (row) categoryIds.set(name.toLowerCase(), row.id)
          }
        }

        const oldFeedRows = conn.prepare('SELECT * FROM _old_feeds ORDER BY id').all() as Record<string, unknown>[]
        const insertCat = conn.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)')
        for (const feed of oldFeedRows) {
          const catName = String(feed.category ?? '').trim()
          if (!catName) continue
          if (!categoryIds.has(catName.toLowerCase())) {
            insertCat.run(catName)
            const row = conn.prepare('SELECT id FROM categories WHERE name = ?').get(catName) as { id: number } | undefined
            if (row) categoryIds.set(catName.toLowerCase(), row.id)
          }
        }

        const looksLikeFeedUrl = (value: string): boolean =>
          /(\.xml|\.rss|\.atom|\.rdf)(\?|#|$)|\/(feed|feeds|rss|atom|rdf)\/?(\?|#|$)|feedburner|feeds\./i.test(value)

        const insertFeed = conn.prepare(`
          INSERT INTO feeds (id, title, url, feed_url, description, icon, category_id, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        for (const feed of oldFeedRows) {
          const catName = String(feed.category ?? '').trim()
          const oldUrl = String(feed.url ?? '')
          const oldFeedUrl = feed.feed_url ? String(feed.feed_url) : ''
          let newSiteUrl = oldUrl
          let newFeedUrl = oldFeedUrl || oldUrl
          // Old versions stored the site link in feed_url for feeds added one by one,
          // but the XML URL in feed_url for OPML imports. Detect the common cases.
          if (oldFeedUrl && oldFeedUrl !== oldUrl && looksLikeFeedUrl(oldUrl) && !looksLikeFeedUrl(oldFeedUrl)) {
            newSiteUrl = oldFeedUrl
            newFeedUrl = oldUrl
          } else if (oldFeedUrl && oldFeedUrl !== oldUrl && !looksLikeFeedUrl(oldUrl) && looksLikeFeedUrl(oldFeedUrl)) {
            newSiteUrl = oldUrl
            newFeedUrl = oldFeedUrl
          } else if (oldFeedUrl && oldFeedUrl === oldUrl) {
            newSiteUrl = oldUrl
            newFeedUrl = oldUrl
          }
          insertFeed.run(
            feed.id,
            String(feed.title ?? feed.url ?? ''),
            newSiteUrl,
            newFeedUrl || null,
            String(feed.description ?? ''),
            String(feed.icon ?? ''),
            catName ? (categoryIds.get(catName.toLowerCase()) ?? null) : null,
            String(feed.created_at ?? new Date().toISOString()),
            String(feed.updated_at ?? new Date().toISOString())
          )
        }

        if (hadOldArticles) {
          const feedIds = new Set(oldFeedRows.map((f) => Number(f.id)))
          const oldArticles = conn.prepare('SELECT * FROM _old_articles ORDER BY id').all() as OldArticleRow[]
          const valid = oldArticles.filter((a) => feedIds.has(Number(a.feed_id)))
          const merged = dedupeArticles(valid)
          const insertArticle = conn.prepare(`
            INSERT INTO articles (id, feed_id, guid, title, author, summary, content, content_html, url, image_url, is_read, is_favorite, is_saved, published_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          for (const a of merged) {
            insertArticle.run(
              a.id,
              a.feed_id,
              String(a.guid),
              a.title ?? '',
              a.author ?? '',
              a.summary ?? '',
              a.content ?? '',
              a.content_html ?? '',
              a.url ?? '',
              a.image_url ?? '',
              a.is_read ?? 0,
              a.is_favorite ?? 0,
              a.is_saved ?? 0,
              a.published_at || null,
              a.created_at || new Date().toISOString()
            )
          }
        }
      }

      conn.exec('DROP TABLE IF EXISTS _old_articles')
      conn.exec('DROP TABLE IF EXISTS _old_feeds')
      conn.exec('DROP TABLE IF EXISTS _old_categories')
    })
    migrate()
  } finally {
    conn.pragma('foreign_keys = ON')
  }

  const fkErrors = conn.pragma('foreign_key_check') as unknown[]
  if (Array.isArray(fkErrors) && fkErrors.length > 0) {
    throw new Error('Database migration produced foreign key violations')
  }
  conn.pragma('user_version = 1')
}

function migrateToV2(conn: Database.Database): void {
  const migrate = conn.transaction(() => {
    conn
      .prepare("UPDATE articles SET guid = 'o-rss:' || substr(guid, 9) WHERE guid LIKE 'openrss:%'")
      .run()
  })
  migrate()
  conn.pragma('user_version = 2')
}

export function initDatabase(dbPath: string): Database.Database {
  if (db) {
    try {
      db.close()
    } catch {
      // ignore close errors on re-init
    }
    db = null
  }

  const conn = new Database(dbPath)
  conn.pragma('journal_mode = WAL')
  conn.pragma('foreign_keys = ON')
  conn.pragma('busy_timeout = 5000')

  const version = conn.pragma('user_version', { simple: true }) as number
  if (version < 1) {
    migrateToV1(conn, dbPath)
  }
  if (version < 2) {
    migrateToV2(conn)
  }

  db = conn
  return conn
}

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return db
}

export function isDatabaseOpen(): boolean {
  return db !== null
}

export function closeDatabase(): void {
  if (db) {
    try {
      db.close()
    } catch (err) {
      console.error('Error closing database:', err)
    }
    db = null
  }
}
