// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { BrowserWindow, dialog, ipcMain, Menu, nativeTheme } from 'electron'
import type { IpcMainInvokeEvent } from 'electron'
import fs from 'fs'
import type {
  AddFeedInput,
  AppSettings,
  ArticleQuery,
  IpcResult,
  MarkAllReadInput,
  SearchOptions,
  UpdateFeedPatch,
} from '../shared/types'
import { getDatabase } from './database'
import { OpenRssError, errorMessage, toAppError } from './errors'
import * as repo from './repository'
import * as services from './services'

const VIEW_FILTERS = new Set(['all', 'unread', 'favorites', 'saved'])

function register<T>(channel: string, fn: (event: IpcMainInvokeEvent, ...args: any[]) => T | Promise<T>): void {
  ipcMain.handle(channel, async (event, ...args): Promise<IpcResult<T>> => {
    try {
      const data = await fn(event, ...args)
      return { ok: true, data }
    } catch (err) {
      const appError = toAppError(err)
      if (appError.code === 'UNKNOWN' || appError.code === 'DB_ERROR') {
        console.error(`[ipc:${channel}]`, err)
      }
      return { ok: false, error: appError }
    }
  })
}

function requireId(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new OpenRssError('INVALID_INPUT', `${label} no es válido.`)
  }
  return value
}

export function registerIpcHandlers(): void {
  // -------------------------------------------------------------------------
  // Feeds
  // -------------------------------------------------------------------------
  register('db:getFeeds', () => repo.listFeeds(getDatabase()))

  register('db:updateFeed', (_event, id: unknown, patch: UpdateFeedPatch) => {
    const feedId = requireId(id, 'El id del feed')
    if (!patch || typeof patch !== 'object') throw new OpenRssError('INVALID_INPUT', 'Datos de actualización no válidos.')
    const safePatch: UpdateFeedPatch = {}
    if (patch.title !== undefined) {
      if (typeof patch.title !== 'string') throw new OpenRssError('INVALID_INPUT', 'El título no es válido.')
      safePatch.title = patch.title
    }
    if (patch.category_id !== undefined) {
      if (patch.category_id !== null && (typeof patch.category_id !== 'number' || !Number.isInteger(patch.category_id))) {
        throw new OpenRssError('INVALID_INPUT', 'La categoría no es válida.')
      }
      safePatch.category_id = patch.category_id
    }
    return repo.updateFeedRecord(getDatabase(), feedId, safePatch)
  })

  register('db:deleteFeed', (_event, id: unknown) => {
    repo.deleteFeedRecord(getDatabase(), requireId(id, 'El id del feed'))
    return { deleted: true }
  })

  register('feeds:discover', (_event, inputUrl: unknown) => {
    if (typeof inputUrl !== 'string') throw new OpenRssError('INVALID_URL', 'Introduce una URL de feed.')
    return services.discoverFeedService(inputUrl)
  })

  register('feeds:add', (_event, input: AddFeedInput) => {
    if (!input || typeof input !== 'object' || typeof input.url !== 'string') {
      throw new OpenRssError('INVALID_URL', 'Introduce una URL de feed.')
    }
    const categoryId = typeof input.category_id === 'number' ? input.category_id : null
    return services.addFeedService(getDatabase(), input.url, { categoryId })
  })

  register('feeds:fetch', (_event, id: unknown) => services.fetchFeedService(getDatabase(), requireId(id, 'El id del feed')))

  register('feeds:refreshAll', () => services.refreshAllFeedsService(getDatabase(), { trigger: 'manual' }))

  // -------------------------------------------------------------------------
  // Categories
  // -------------------------------------------------------------------------
  register('categories:get', () => repo.listCategories(getDatabase()))

  register('categories:add', (_event, name: unknown) => {
    if (typeof name !== 'string') throw new OpenRssError('INVALID_INPUT', 'El nombre de la categoría no es válido.')
    return repo.addCategory(getDatabase(), name)
  })

  register('categories:rename', (_event, id: unknown, name: unknown) => {
    if (typeof name !== 'string') throw new OpenRssError('INVALID_INPUT', 'El nombre de la categoría no es válido.')
    return repo.renameCategory(getDatabase(), requireId(id, 'El id de la categoría'), name)
  })

  register('categories:delete', (_event, id: unknown) => {
    repo.deleteCategoryRecord(getDatabase(), requireId(id, 'El id de la categoría'))
    return { deleted: true }
  })

  // -------------------------------------------------------------------------
  // Articles
  // -------------------------------------------------------------------------
  register('articles:get', (_event, feedId: unknown, options?: ArticleQuery) => {
    const safeFeedId = typeof feedId === 'number' && Number.isInteger(feedId) ? feedId : null
    const safeOptions: ArticleQuery = options && typeof options === 'object' ? options : {}
    return repo.listArticles(getDatabase(), safeFeedId, safeOptions)
  })

  register('articles:getOne', (_event, id: unknown) => {
    const article = repo.getArticleById(getDatabase(), requireId(id, 'El id del artículo'))
    if (!article) throw new OpenRssError('NOT_FOUND', 'El artículo no existe.')
    return article
  })

  register('articles:markRead', (_event, id: unknown, isRead: unknown) => {
    return { is_read: repo.markArticleRead(getDatabase(), requireId(id, 'El id del artículo'), Boolean(isRead)) }
  })

  register('articles:markAllRead', (_event, input: MarkAllReadInput) => {
    if (!input || typeof input !== 'object' || !VIEW_FILTERS.has(input.filter)) {
      throw new OpenRssError('INVALID_INPUT', 'Filtro no válido.')
    }
    const feedId = input.feedId === null || input.feedId === undefined ? null : requireId(input.feedId, 'El id del feed')
    return { updated: repo.markAllRead(getDatabase(), { feedId, filter: input.filter }) }
  })

  register('articles:toggleFavorite', (_event, id: unknown) => {
    return { is_favorite: repo.toggleFavorite(getDatabase(), requireId(id, 'El id del artículo')) }
  })

  register('articles:toggleSaved', (_event, id: unknown) => {
    return { is_saved: repo.toggleSaved(getDatabase(), requireId(id, 'El id del artículo')) }
  })

  register('articles:search', (_event, query: unknown, options?: SearchOptions) => {
    if (typeof query !== 'string') return []
    return repo.searchArticles(getDatabase(), query, options && typeof options === 'object' ? options : {})
  })

  register('articles:unreadCounts', () => repo.getUnreadCounts(getDatabase()))

  // -------------------------------------------------------------------------
  // OPML
  // -------------------------------------------------------------------------
  register('opml:import', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Importar OPML',
      filters: [{ name: 'OPML', extensions: ['opml', 'xml'] }],
      properties: ['openFile'],
    }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) {
      return { cancelled: true, imported: 0, duplicates: 0, failed: [] }
    }
    let content: string
    try {
      content = fs.readFileSync(result.filePaths[0], 'utf-8')
    } catch (err) {
      throw new OpenRssError('UNKNOWN', `No se pudo leer el archivo OPML: ${errorMessage(err)}`)
    }
    const outcome = await services.importOpmlContent(getDatabase(), content)
    return { cancelled: false, ...outcome }
  })

  register('opml:export', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.SaveDialogOptions = {
      title: 'Exportar OPML',
      defaultPath: 'openrss-feeds.opml',
      filters: [{ name: 'OPML', extensions: ['opml'] }],
    }
    const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) {
      return { cancelled: true, exported: 0 }
    }
    const content = services.exportOpmlContent(getDatabase())
    try {
      fs.writeFileSync(result.filePath, content, 'utf-8')
    } catch (err) {
      throw new OpenRssError('UNKNOWN', `No se pudo guardar el archivo OPML: ${errorMessage(err)}`)
    }
    return { cancelled: false, exported: repo.listFeeds(getDatabase()).length }
  })

  // -------------------------------------------------------------------------
  // Settings
  // -------------------------------------------------------------------------
  register('settings:get', () => repo.getSettings(getDatabase()))

  register('settings:update', (_event, patch: Partial<AppSettings>) => {
    const safePatch: Partial<AppSettings> = {}
    if (patch && typeof patch === 'object') {
      if (patch.theme !== undefined) safePatch.theme = patch.theme
      if (patch.fontSize !== undefined) safePatch.fontSize = patch.fontSize
    }
    const settings = repo.updateSettings(getDatabase(), safePatch)
    nativeTheme.themeSource = settings.theme
    const menuItem = Menu.getApplicationMenu()?.getMenuItemById('toggle-dark-mode')
    if (menuItem) menuItem.checked = settings.theme === 'dark'
    return settings
  })
}
