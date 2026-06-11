import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  // Feeds
  getFeeds: () => ipcRenderer.invoke('db:getFeeds'),
  getFeed: (id: number) => ipcRenderer.invoke('db:getFeed', id),
  addFeed: (feed: { title: string; url: string; feed_url?: string; description?: string; icon?: string; category?: string }) =>
    ipcRenderer.invoke('db:addFeed', feed),
  deleteFeed: (id: number) => ipcRenderer.invoke('db:deleteFeed', id),
  updateFeed: (id: number, feed: { title?: string; category?: string }) => ipcRenderer.invoke('db:updateFeed', id, feed),

  // Categories
  getCategories: () => ipcRenderer.invoke('db:getCategories'),
  addCategory: (name: string) => ipcRenderer.invoke('db:addCategory', name),
  deleteCategory: (id: number) => ipcRenderer.invoke('db:deleteCategory', id),

  // Articles
  getArticles: (feedId: number | null, options?: { limit?: number; offset?: number; unreadOnly?: boolean; favoritesOnly?: boolean }) =>
    ipcRenderer.invoke('db:getArticles', feedId, options),
  getArticle: (id: number) => ipcRenderer.invoke('db:getArticle', id),
  addArticle: (article: {
    feed_id: number; guid: string; title: string; author?: string;
    summary?: string; content?: string; content_html?: string;
    url?: string; image_url?: string; published_at?: string
  }) => ipcRenderer.invoke('db:addArticle', article),

  markArticleRead: (id: number, isRead: boolean) => ipcRenderer.invoke('db:markArticleRead', id, isRead),
  markAllRead: (feedId: number) => ipcRenderer.invoke('db:markAllRead', feedId),
  toggleFavorite: (id: number) => ipcRenderer.invoke('db:toggleFavorite', id),
  toggleSaved: (id: number) => ipcRenderer.invoke('db:toggleSaved', id),

  searchArticles: (query: string) => ipcRenderer.invoke('db:searchArticles', query),
  getUnreadCounts: () => ipcRenderer.invoke('db:getUnreadCounts'),

  // Event listeners (menu actions from main process)
  onMenuAddFeed: (callback: () => void) => {
    ipcRenderer.on('menu:addFeed', callback)
    return () => ipcRenderer.removeListener('menu:addFeed', callback)
  },
  onMenuImportOpml: (callback: () => void) => {
    ipcRenderer.on('menu:importOpml', callback)
    return () => ipcRenderer.removeListener('menu:importOpml', callback)
  },
  onMenuExportOpml: (callback: () => void) => {
    ipcRenderer.on('menu:exportOpml', callback)
    return () => ipcRenderer.removeListener('menu:exportOpml', callback)
  },
  onMenuToggleDarkMode: (callback: (isDark: boolean) => void) => {
    ipcRenderer.on('menu:toggleDarkMode', (_event, isDark) => callback(isDark))
    return () => ipcRenderer.removeListener('menu:toggleDarkMode', callback)
  },
})
