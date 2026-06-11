import { ipcMain } from 'electron'
import { getDatabase } from './database'

export function registerIpcHandlers(): void {
  const db = getDatabase()

  ipcMain.handle('db:getFeeds', () => {
    return db.prepare('SELECT * FROM feeds ORDER BY title ASC').all()
  })

  ipcMain.handle('db:getFeed', (_event, id: number) => {
    return db.prepare('SELECT * FROM feeds WHERE id = ?').get(id)
  })

  ipcMain.handle('db:addFeed', (_event, feed: { title: string; url: string; feed_url?: string; description?: string; icon?: string; category?: string }) => {
    const stmt = db.prepare(`
      INSERT INTO feeds (title, url, feed_url, description, icon, category)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    const result = stmt.run(feed.title, feed.url, feed.feed_url || null, feed.description || null, feed.icon || null, feed.category || null)
    return result.lastInsertRowid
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

  ipcMain.handle('db:getArticles', (_event, feedId: number | null, options?: { limit?: number; offset?: number; unreadOnly?: boolean; favoritesOnly?: boolean }) => {
    const limit = options?.limit || 50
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
    const article = db.prepare('SELECT is_favorite FROM articles WHERE id = ?').get(id) as { is_favorite: number }
    const newValue = article.is_favorite ? 0 : 1
    db.prepare('UPDATE articles SET is_favorite = ? WHERE id = ?').run(newValue, id)
    return newValue === 1
  })

  ipcMain.handle('db:toggleSaved', (_event, id: number) => {
    const article = db.prepare('SELECT is_saved FROM articles WHERE id = ?').get(id) as { is_saved: number }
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
}
