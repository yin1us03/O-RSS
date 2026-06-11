import { ipcMain, dialog } from 'electron'
import { getDatabase } from './database'
import { fetchAndParseFeed, generateOpml, parseOpml } from './feed-fetcher'
import fs from 'fs'

export function registerIpcHandlers(): void {
  const db = getDatabase()

  ipcMain.handle('db:getFeeds', () => {
    return db.prepare('SELECT * FROM feeds ORDER BY title ASC').all()
  })

  ipcMain.handle('db:getFeed', (_event, id: number) => {
    return db.prepare('SELECT * FROM feeds WHERE id = ?').get(id)
  })

  ipcMain.handle('db:addFeed', async (_event, feed: { title: string; url: string; feed_url?: string; description?: string; icon?: string; category?: string }) => {
    const stmt = db.prepare(`
      INSERT INTO feeds (title, url, feed_url, description, icon, category)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    const result = stmt.run(feed.title, feed.url, feed.feed_url || null, feed.description || null, feed.icon || null, feed.category || null)
    const feedId = result.lastInsertRowid as number

    try {
      const parsed = await fetchAndParseFeed(feed.url)
      db.prepare('UPDATE feeds SET title = ?, description = ?, icon = ?, feed_url = ? WHERE id = ?').run(
        parsed.title || feed.title, parsed.description || '', parsed.icon || '', parsed.feed_url || feed.url, feedId
      )
      const insertArticle = db.prepare(`
        INSERT OR IGNORE INTO articles (feed_id, guid, title, author, summary, content, content_html, url, image_url, published_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const article of parsed.articles) {
        insertArticle.run(feedId, article.guid, article.title, article.author, article.summary, article.content, article.content_html, article.url, article.image_url, article.published_at || null)
      }
    } catch (err) {
      console.error('Error fetching feed after add:', err)
    }

    return feedId
  })

  ipcMain.handle('db:deleteFeed', (_event, id: number) => {
    db.prepare('DELETE FROM feeds WHERE id = ?').run(id)
    return true
  })

  ipcMain.handle('db:updateFeed', (_event, id: number, feed: { title?: string; category?: string }) => {
    const updates: string[] = []
    const params: (string | number)[] = []

    if (feed.title !== undefined) { updates.push('title = ?'); params.push(feed.title) }
    if (feed.category !== undefined) { updates.push('category = ?'); params.push(feed.category) }

    if (updates.length > 0) {
      updates.push("updated_at = CURRENT_TIMESTAMP")
      params.push(id)
      db.prepare(`UPDATE feeds SET ${updates.join(', ')} WHERE id = ?`).run(...params)
    }
    return true
  })

  ipcMain.handle('db:getCategories', () => {
    return db.prepare('SELECT * FROM categories ORDER BY name ASC').all()
  })

  ipcMain.handle('db:addCategory', (_event, name: string) => {
    const stmt = db.prepare('INSERT INTO categories (name) VALUES (?)')
    const result = stmt.run(name)
    return result.lastInsertRowid
  })

  ipcMain.handle('db:deleteCategory', (_event, id: number) => {
    db.prepare('UPDATE feeds SET category = NULL WHERE category = (SELECT name FROM categories WHERE id = ?)').run(id)
    db.prepare('DELETE FROM categories WHERE id = ?').run(id)
    return true
  })

  ipcMain.handle('db:getArticles', (_event, feedId: number | null, options?: { limit?: number; offset?: number; unreadOnly?: boolean; favoritesOnly?: boolean; savedOnly?: boolean }) => {
    const limit = options?.limit || 200
    const offset = options?.offset || 0
    let query = 'SELECT * FROM articles WHERE 1=1'
    const params: (number | string)[] = []

    if (feedId) {
      query += ' AND feed_id = ?'
      params.push(feedId)
    }
    if (options?.unreadOnly) {
      query += ' AND is_read = 0'
    }
    if (options?.favoritesOnly) {
      query += ' AND is_favorite = 1'
    }
    if (options?.savedOnly) {
      query += ' AND is_saved = 1'
    }

    query += ' ORDER BY published_at DESC LIMIT ? OFFSET ?'
    params.push(limit, offset)
    return db.prepare(query).all(...params)
  })

  ipcMain.handle('db:getArticle', (_event, id: number) => {
    return db.prepare('SELECT * FROM articles WHERE id = ?').get(id)
  })

  ipcMain.handle('db:addArticle', (_event, article: {
    feed_id: number; guid: string; title: string; author?: string;
    summary?: string; content?: string; content_html?: string;
    url?: string; image_url?: string; published_at?: string
  }) => {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO articles (feed_id, guid, title, author, summary, content, content_html, url, image_url, published_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const result = stmt.run(
      article.feed_id, article.guid, article.title, article.author || null,
      article.summary || null, article.content || null, article.content_html || null,
      article.url || null, article.image_url || null, article.published_at || null
    )
    return result.lastInsertRowid
  })

  ipcMain.handle('db:markArticleRead', (_event, id: number, isRead: boolean) => {
    db.prepare('UPDATE articles SET is_read = ? WHERE id = ?').run(isRead ? 1 : 0, id)
    return true
  })

  ipcMain.handle('db:markAllRead', (_event, feedId: number) => {
    db.prepare('UPDATE articles SET is_read = 1 WHERE feed_id = ?').run(feedId)
    return true
  })

  ipcMain.handle('db:toggleFavorite', (_event, id: number) => {
    const article = db.prepare('SELECT is_favorite FROM articles WHERE id = ?').get(id) as { is_favorite: number } | undefined
    if (!article) return false
    const newValue = article.is_favorite ? 0 : 1
    db.prepare('UPDATE articles SET is_favorite = ? WHERE id = ?').run(newValue, id)
    return newValue === 1
  })

  ipcMain.handle('db:toggleSaved', (_event, id: number) => {
    const article = db.prepare('SELECT is_saved FROM articles WHERE id = ?').get(id) as { is_saved: number } | undefined
    if (!article) return false
    const newValue = article.is_saved ? 0 : 1
    db.prepare('UPDATE articles SET is_saved = ? WHERE id = ?').run(newValue, id)
    return newValue === 1
  })

  ipcMain.handle('db:searchArticles', (_event, query: string) => {
    const searchTerm = `%${query}%`
    return db.prepare(`
      SELECT a.*, f.title as feed_title
      FROM articles a
      JOIN feeds f ON a.feed_id = f.id
      WHERE a.title LIKE ? OR a.summary LIKE ? OR a.content LIKE ?
      ORDER BY a.published_at DESC
      LIMIT 100
    `).all(searchTerm, searchTerm, searchTerm)
  })

  ipcMain.handle('db:getUnreadCounts', () => {
    return db.prepare(`
      SELECT f.id, f.title, COUNT(a.id) as unread_count
      FROM feeds f
      LEFT JOIN articles a ON a.feed_id = f.id AND a.is_read = 0
      GROUP BY f.id
    `).all()
  })

  ipcMain.handle('db:fetchFeed', async (_event, feedId: number) => {
    const feed = db.prepare('SELECT * FROM feeds WHERE id = ?').get(feedId) as { id: number; url: string; title: string }
    if (!feed) throw new Error('Feed not found')
    const parsed = await fetchAndParseFeed(feed.url)
    db.prepare('UPDATE feeds SET title = ?, description = ?, icon = ?, feed_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
      parsed.title || feed.title, parsed.description || '', parsed.icon || '', parsed.feed_url || feed.url, feedId
    )
    let newArticles = 0
    const insertArticle = db.prepare(`
      INSERT OR IGNORE INTO articles (feed_id, guid, title, author, summary, content, content_html, url, image_url, published_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    for (const article of parsed.articles) {
      const result = insertArticle.run(feedId, article.guid, article.title, article.author, article.summary, article.content, article.content_html, article.url, article.image_url, article.published_at || null)
      if (result.changes > 0) newArticles++
    }
    return { title: parsed.title || feed.title, newArticles }
  })

  ipcMain.handle('db:refreshAllFeeds', async () => {
    const feeds = db.prepare('SELECT id, url, title FROM feeds').all() as { id: number; url: string; title: string }[]
    let total = 0
    const insertArticle = db.prepare(`
      INSERT OR IGNORE INTO articles (feed_id, guid, title, author, summary, content, content_html, url, image_url, published_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    for (const feed of feeds) {
      try {
        const parsed = await fetchAndParseFeed(feed.url)
        db.prepare('UPDATE feeds SET title = ?, description = ?, icon = ?, feed_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
          parsed.title || feed.title, parsed.description || '', parsed.icon || '', parsed.feed_url || feed.url, feed.id
        )
        for (const article of parsed.articles) {
          const result = insertArticle.run(feed.id, article.guid, article.title, article.author, article.summary, article.content, article.content_html, article.url, article.image_url, article.published_at || null)
          if (result.changes > 0) total++
        }
      } catch (err) {
        console.error(`Error refreshing feed ${feed.id}:`, err)
      }
    }
    return total
  })

  ipcMain.handle('db:importOpml', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Importar OPML',
      filters: [{ name: 'OPML', extensions: ['opml', 'xml'] }],
      properties: ['openFile'],
    })
    if (result.canceled || result.filePaths.length === 0) return 0

    const content = fs.readFileSync(result.filePaths[0], 'utf-8')
    const feeds = parseOpml(content)
    let count = 0
    for (const feed of feeds) {
      try {
        const stmt = db.prepare('INSERT OR IGNORE INTO feeds (title, url, feed_url, category) VALUES (?, ?, ?, ?)')
        const insertResult = stmt.run(feed.title, feed.url, feed.feed_url, feed.category)
        if (insertResult.changes > 0) {
          const feedId = insertResult.lastInsertRowid as number
          try {
            const parsed = await fetchAndParseFeed(feed.url)
            db.prepare('UPDATE feeds SET title = ?, description = ?, icon = ?, feed_url = ? WHERE id = ?').run(
              parsed.title || feed.title, parsed.description || '', parsed.icon || '', parsed.feed_url || feed.url, feedId
            )
            const insertArticle = db.prepare(`
              INSERT OR IGNORE INTO articles (feed_id, guid, title, author, summary, content, content_html, url, image_url, published_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            for (const article of parsed.articles) {
              insertArticle.run(feedId, article.guid, article.title, article.author, article.summary, article.content, article.content_html, article.url, article.image_url, article.published_at || null)
            }
          } catch (err) {
            console.error(`Error fetching imported feed ${feed.title}:`, err)
          }
          count++
        }
      } catch (err) {
        console.error(`Error adding imported feed ${feed.title}:`, err)
      }
    }
    return count
  })

  ipcMain.handle('db:exportOpml', async () => {
    const feeds = db.prepare('SELECT title, url, feed_url, category FROM feeds ORDER BY title ASC').all() as { title: string; url: string; feed_url: string | null; category: string | null }[]
    const opml = generateOpml(feeds)

    const result = await dialog.showSaveDialog({
      title: 'Exportar OPML',
      defaultPath: 'openrss-feeds.opml',
      filters: [{ name: 'OPML', extensions: ['opml'] }],
    })
    if (result.canceled || !result.filePath) return false

    fs.writeFileSync(result.filePath, opml, 'utf-8')
    return true
  })
}
