import { app, BrowserWindow, nativeTheme, Menu } from 'electron'
import path from 'path'
import { initDatabase, closeDatabase } from './database'
import { registerIpcHandlers } from './ipc-handlers'

const isDev = !app.isPackaged

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'OpenRSS',
    icon: path.join(__dirname, '../../resources/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    show: false,
    backgroundColor: '#0f0f1a',
  })

  win.once('ready-to-show', () => {
    win.show()
  })

  const menuTemplate: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'Archivo',
      submenu: [
        { label: 'Añadir Feed', accelerator: 'CmdOrCtrl+N', click: () => win.webContents.send('menu:addFeed') },
        { type: 'separator' },
        { label: 'Importar OPML', click: () => win.webContents.send('menu:importOpml') },
        { label: 'Exportar OPML', click: () => win.webContents.send('menu:exportOpml') },
        { type: 'separator' },
        isDev ? { label: 'Recargar', accelerator: 'CmdOrCtrl+R', role: 'reload' } : null,
        { label: 'Salir', accelerator: 'CmdOrCtrl+Q', role: 'quit' },
      ].filter(Boolean),
    },
    {
      label: 'Ver',
      submenu: [
        { label: 'Modo Oscuro', type: 'checkbox', checked: nativeTheme.shouldUseDarkColors, click: (menuItem) => {
          win.webContents.send('menu:toggleDarkMode', menuItem.checked)
        }},
        { type: 'separator' },
        { label: 'Acercar', role: 'zoomIn' },
        { label: 'Alejar', role: 'zoomOut' },
        { label: 'Restablecer Zoom', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Alternar DevTools', accelerator: 'F12', role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Ayuda',
      submenu: [
        { label: 'Acerca de OpenRSS', click: () => {
          win.webContents.send('menu:about')
        }},
      ],
    },
  ]

  const menu = Menu.buildFromTemplate(menuTemplate)
  Menu.setApplicationMenu(menu)

  if (isDev) {
    win.loadURL('http://localhost:5173')
    win.webContents.openDevTools()
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  initDatabase()
  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  closeDatabase()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
