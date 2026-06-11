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

  // Fetch/refresh
  fetchFeed: (id: number) => ipcRenderer.invoke('db:fetchFeed', id),
  refreshAllFeeds: () => ipcRenderer.invoke('db:refreshAllFeeds'),

  // OPML
  importOpml: () => ipcRenderer.invoke('db:importOpml'),
  exportOpml: () => ipcRenderer.invoke('db:exportOpml'),

  // Event listeners (menu actions from main process)
  onMenuAddFeed: (callback: () => void) => {
    const handler = () => callback()
    ipcRenderer.on('menu:addFeed', handler)
    return () => ipcRenderer.removeListener('menu:addFeed', handler)
  },
  onMenuImportOpml: (callback: () => void) => {
    const handler = () => callback()
    ipcRenderer.on('menu:importOpml', handler)
    return () => ipcRenderer.removeListener('menu:importOpml', handler)
  },
  onMenuExportOpml: (callback: () => void) => {
    const handler = () => callback()
    ipcRenderer.on('menu:exportOpml', handler)
    return () => ipcRenderer.removeListener('menu:exportOpml', handler)
  },
  onMenuToggleDarkMode: (callback: (isDark: boolean) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, isDark: boolean) => callback(isDark)
    ipcRenderer.on('menu:toggleDarkMode', handler)
    return () => ipcRenderer.removeListener('menu:toggleDarkMode', handler)
  },
})
