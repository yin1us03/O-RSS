// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { contextBridge, ipcRenderer } from 'electron'
import type { ElectronApi } from '../shared/types'

function subscribe<T extends unknown[]>(channel: string, listener: (...args: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, ...args: unknown[]): void => {
    listener(...(args as T))
  }
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

const api: ElectronApi = {
  // Feeds
  getFeeds: () => ipcRenderer.invoke('db:getFeeds'),
  updateFeed: (id, patch) => ipcRenderer.invoke('db:updateFeed', id, patch),
  deleteFeed: (id) => ipcRenderer.invoke('db:deleteFeed', id),
  discoverFeeds: (inputUrl) => ipcRenderer.invoke('feeds:discover', inputUrl),
  addFeed: (input) => ipcRenderer.invoke('feeds:add', input),

  // Categories
  getCategories: () => ipcRenderer.invoke('categories:get'),
  addCategory: (name) => ipcRenderer.invoke('categories:add', name),
  renameCategory: (id, name) => ipcRenderer.invoke('categories:rename', id, name),
  deleteCategory: (id) => ipcRenderer.invoke('categories:delete', id),

  // Articles
  getArticles: (feedId, options) => ipcRenderer.invoke('articles:get', feedId, options),
  getArticle: (id) => ipcRenderer.invoke('articles:getOne', id),
  markArticleRead: (id, isRead) => ipcRenderer.invoke('articles:markRead', id, isRead),
  markAllRead: (input) => ipcRenderer.invoke('articles:markAllRead', input),
  toggleFavorite: (id) => ipcRenderer.invoke('articles:toggleFavorite', id),
  toggleSaved: (id) => ipcRenderer.invoke('articles:toggleSaved', id),
  searchArticles: (query, options) => ipcRenderer.invoke('articles:search', query, options),
  getUnreadCounts: () => ipcRenderer.invoke('articles:unreadCounts'),

  // Fetch / refresh
  fetchFeed: (id) => ipcRenderer.invoke('feeds:fetch', id),
  refreshAllFeeds: () => ipcRenderer.invoke('feeds:refreshAll'),

  // OPML
  importOpml: () => ipcRenderer.invoke('opml:import'),
  exportOpml: () => ipcRenderer.invoke('opml:export'),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),

  // Events
  onMenuAddFeed: (callback) => subscribe('menu:addFeed', () => callback()),
  onMenuImportOpml: (callback) => subscribe('menu:importOpml', () => callback()),
  onMenuExportOpml: (callback) => subscribe('menu:exportOpml', () => callback()),
  onMenuToggleDarkMode: (callback) => subscribe<[boolean]>('menu:toggleDarkMode', (isDark) => callback(isDark)),
  onFeedsUpdated: (callback) => subscribe<[Parameters<typeof callback>[0]]>('app:feedsUpdated', (result) => callback(result)),
}

contextBridge.exposeInMainWorld('electronAPI', api)
