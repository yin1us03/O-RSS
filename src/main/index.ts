// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { app, BrowserWindow, Menu, dialog, nativeTheme, shell } from 'electron'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { initDatabase, closeDatabase, isDatabaseOpen, getDatabase } from './database'
import { registerIpcHandlers } from './ipc-handlers'
import { getMainLanguage, readInstallerLanguage, resolveStartupLanguage, setMainLanguage, t } from './locale'
import { getSettings, getStoredLanguage, updateSettings } from './repository'
import { refreshAllFeedsService } from './services'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const isDev = !app.isPackaged
const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'
const AUTO_REFRESH_MINUTES = 30
const DARK_BG = '#0f0f1a'
const LIGHT_BG = '#f5f6fa'
const APP_NAME = 'O-RSS'
const LEGACY_APP_NAME = 'OpenRSS'
const DB_FILENAME = 'o-rss.db'
const LEGACY_DB_FILENAME = 'openrss.db'

app.setName(APP_NAME)
app.setPath('userData', path.join(app.getPath('appData'), APP_NAME))

let mainWindow: BrowserWindow | null = null
let refreshTimer: NodeJS.Timeout | null = null
let autoRefreshRunning = false
let startupRefreshScheduled = false

function getDbPath(): string {
  return path.join(app.getPath('userData'), DB_FILENAME)
}

function migrateLegacyDatabase(dbPath: string): void {
  if (fs.existsSync(dbPath)) return
  const legacyDbPath = path.join(app.getPath('appData'), LEGACY_APP_NAME, LEGACY_DB_FILENAME)
  if (!fs.existsSync(legacyDbPath)) return
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  for (const suffix of ['', '-wal', '-shm']) {
    const source = `${legacyDbPath}${suffix}`
    if (fs.existsSync(source)) fs.copyFileSync(source, `${dbPath}${suffix}`)
  }
  console.log(`Migrated legacy database from ${legacyDbPath} to ${dbPath}`)
}

function windowBackground(isDark: boolean): string {
  return isDark ? DARK_BG : LIGHT_BG
}

function openExternalUrl(rawUrl: string): void {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return
    void shell.openExternal(parsed.href).catch((err) => {
      console.error('Failed to open external link:', err)
    })
  } catch {
    // ignore invalid URLs
  }
}

function isInternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    if (isDev) return parsed.origin === new URL(DEV_SERVER_URL).origin
    if (parsed.protocol !== 'file:') return false
    const clean = new URL(parsed.href)
    clean.search = ''
    clean.hash = ''
    const target = path.resolve(fileURLToPath(clean))
    const rendererRoot = path.resolve(__dirname, '../renderer')
    return target === rendererRoot || target.startsWith(rendererRoot + path.sep)
  } catch {
    return false
  }
}

function applyTheme(isDark: boolean, options: { persist: boolean; notify: boolean }): void {
  nativeTheme.themeSource = isDark ? 'dark' : 'light'
  if (options.persist && isDatabaseOpen()) {
    try {
      updateSettings(getDatabase(), { theme: isDark ? 'dark' : 'light' })
    } catch (err) {
      console.error('Failed to save theme:', err)
    }
  }
  for (const win of BrowserWindow.getAllWindows()) {
    if (win.isDestroyed()) continue
    win.setBackgroundColor(windowBackground(isDark))
    if (options.notify) win.webContents.send('menu:toggleDarkMode', isDark)
  }
}

function buildMenu(win: BrowserWindow): void {
  const isDark = nativeTheme.shouldUseDarkColors
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: t('menu.file'),
      submenu: [
        { label: t('menu.addFeed'), accelerator: 'CmdOrCtrl+N', click: () => win.webContents.send('menu:addFeed') },
        { label: t('menu.importOpml'), click: () => win.webContents.send('menu:importOpml') },
        { label: t('menu.exportOpml'), click: () => win.webContents.send('menu:exportOpml') },
        { type: 'separator' },
        ...(isDev ? [{ label: t('menu.reload'), accelerator: 'CmdOrCtrl+R', role: 'reload' as const }] : []),
        { label: t('menu.quit'), accelerator: 'CmdOrCtrl+Q', role: 'quit' },
      ],
    },
    {
      label: t('menu.view'),
      submenu: [
        {
          id: 'toggle-dark-mode',
          label: t('menu.darkMode'),
          type: 'checkbox',
          checked: isDark,
          click: (menuItem) => {
            applyTheme(Boolean(menuItem.checked), { persist: true, notify: true })
          },
        },
        { type: 'separator' },
        { label: t('menu.zoomIn'), role: 'zoomIn' },
        { label: t('menu.zoomOut'), role: 'zoomOut' },
        { label: t('menu.resetZoom'), role: 'resetZoom' },
        { type: 'separator' },
        { label: t('menu.toggleDevTools'), accelerator: 'F12', role: 'toggleDevTools' },
      ],
    },
    {
      label: t('menu.help'),
      submenu: [
        {
          label: t('menu.about'),
          click: () => {
            void dialog.showMessageBox(win, {
              type: 'info',
              title: t('about.title'),
              message: `O-RSS v${app.getVersion()}`,
              detail: t('about.detail'),
            })
          },
        },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

async function runAutoRefresh(trigger: 'manual' | 'startup' | 'interval', staleMinutes?: number): Promise<void> {
  if (!isDatabaseOpen() || autoRefreshRunning) return
  if (BrowserWindow.getAllWindows().length === 0) return
  autoRefreshRunning = true
  try {
    const result = await refreshAllFeedsService(getDatabase(), { trigger, staleMinutes })
    if (result.failed > 0) {
      console.error(`Auto-refresh (${trigger}): ${result.failed} feed(s) failed.`)
    }
    if (result.processed > 0) {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) win.webContents.send('app:feedsUpdated', result)
      }
    }
  } catch (err) {
    console.error(`Auto-refresh (${trigger}) error:`, err)
  } finally {
    autoRefreshRunning = false
  }
}

function createWindow(): void {
  const settings = getSettings(getDatabase())
  const isDark = settings.theme === 'dark'

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'O-RSS',
    icon: path.join(__dirname, '../../resources/icon.png'),
    backgroundColor: windowBackground(isDark),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  })
  mainWindow = win

  win.once('ready-to-show', () => win.show())
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!isInternalUrl(url)) openExternalUrl(url)
    return { action: 'deny' }
  })

  win.webContents.on('will-navigate', (event, url) => {
    if (isInternalUrl(url)) return
    event.preventDefault()
    openExternalUrl(url)
  })

  buildMenu(win)

  win.webContents.once('did-finish-load', () => {
    if (startupRefreshScheduled) return
    startupRefreshScheduled = true
    setTimeout(() => {
      void runAutoRefresh('startup', AUTO_REFRESH_MINUTES)
    }, 1500)
  })

  if (isDev) {
    void win.loadURL(DEV_SERVER_URL)
    if (process.argv.includes('--devtools')) win.webContents.openDevTools()
  } else {
    void win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    const dbPath = getDbPath()
    fs.mkdirSync(app.getPath('userData'), { recursive: true })
    migrateLegacyDatabase(dbPath)
    initDatabase(dbPath)
    const db = getDatabase()
    if (!getStoredLanguage(db)) {
      const startupLanguage = resolveStartupLanguage({
        installerLanguage: readInstallerLanguage(),
        locale: app.getLocale(),
      })
      updateSettings(db, { language: startupLanguage })
    }
    const settings = getSettings(db)
    setMainLanguage(settings.language)
    nativeTheme.themeSource = settings.theme
    registerIpcHandlers({
      onSettingsUpdated: (updated, win) => {
        if (updated.language !== getMainLanguage()) {
          setMainLanguage(updated.language)
          const target = win ?? mainWindow ?? BrowserWindow.getAllWindows()[0] ?? null
          if (target) buildMenu(target)
        }
      },
    })
    createWindow()

    refreshTimer = setInterval(() => {
      void runAutoRefresh('interval')
    }, AUTO_REFRESH_MINUTES * 60 * 1000)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        if (!isDatabaseOpen()) initDatabase(getDbPath())
        createWindow()
      }
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
  closeDatabase()
})

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason)
})

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err)
})
