<!-- SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us) -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

![O-RSS — Fast, private desktop RSS reader](brand/banners/o-rss-banner-readme-1600x400.png)

# O-RSS

A fast, modern desktop RSS reader built with Electron, React, TypeScript and SQLite.

<table>
  <tr>
    <td align="center"><a href="https://github.com/yin1us03/O-RSS/releases/latest/download/O-RSS-Setup-1.0.0.exe"><img src="brand/buttons/o-rss-download-windows.svg" alt="Download O-RSS for Windows x64" width="350" height="60"></a></td>
    <td>⚠️ <strong>Current installer is unsigned:</strong> Windows may show <strong>“Windows protected your PC”</strong> (SmartScreen) or <strong>“Unknown publisher”</strong> (UAC). Click <strong>More info → Run anyway</strong> to install. Code signing by SignPath Foundation is pending.</td>
  </tr>
</table>

## Features

- **RSS/Atom feed reading**: Add feeds by direct URL or automatically discover the feed from a website URL (`<link rel="alternate">`). If a site offers several feeds, you can choose which one to add.
- **Category organization**: Create, rename and delete categories, and assign each feed to the category you want.
- **Feed management**: Rename feeds, change their category or delete them (with confirmation) from the feed context menu.
- **Smart filters**: All, Unread, Favorites and Read later.
- **Global search**: Search by title, summary, author or content across all your feeds, with pagination via "Load more".
- **"Mark all as read"**: Marks unread articles as read in the current view (active feed and filter), with confirmation if it affects all feeds or many articles.
- **Secure built-in reader**: Article HTML is sanitized with DOMPurify and displayed with adjustable typography (A− / A+) and an option to copy the link.
- **Read/unread, favorites and save for later**: From the article list or from the reader.
- **Keyboard shortcuts**: `J`/`K` to navigate, `M` for read/unread, `F` for favorites, `?` to view help.
- **Light and dark themes**: Dark by default; switch from the sidebar or the View menu. Your preference is saved.
- **English and Spanish**: The Windows installer lets you choose between English and Spanish. The interface, dates, native menu, messages and About dialog follow the selected language, and you can switch language at any time from the sidebar. Your preference is saved.
- **Automatic updates**: On startup, stale feeds (older than 30 minutes) are refreshed and this repeats every 30 minutes in the background. You can also refresh manually with the refresh button.
- **OPML import/export**: Import feeds from other readers (with a summary of imported, duplicate and failed feeds) and export your subscriptions.
- **Local SQLite database**: Everything is stored locally, with no accounts or servers. Schema migrations run automatically after a backup is created.

## Keyboard shortcuts

| Key        | Action                                     |
| ---------- | ------------------------------------------ |
| `J` / `K`  | Next / previous article                    |
| `M`        | Mark as read / unread                      |
| `F`        | Add / remove from favorites                |
| `?`        | Show shortcut help                         |
| `Ctrl+N`   | Add feed (from the menu or sidebar)        |
| `Esc`      | Close the open modal or menu               |

## Installation

### Windows installer

The download button at the top points directly to the latest Windows x64 installer (`O-RSS-Setup-1.0.0.exe`), a standalone NSIS package that installs O-RSS for the current user. During installation you can choose between **English** and **Spanish**. On first launch, O-RSS uses the language chosen in the installer; you can change it later from the language selector at the bottom of the sidebar.

Code signing by SignPath Foundation through SignPath.io is pending. The current `v1.0.0` installer is not yet signed, so Windows may display SmartScreen or “Unknown publisher” warnings; the signer shown in Windows will be **SignPath Foundation** once signing is enabled. See [Code signing policy](#code-signing-policy).

### Build from source

Requires Node.js 20 or later.

```bash
git clone https://github.com/yin1us03/O-RSS.git
cd O-RSS
npm install
npm run dev             # Development with Electron and hot reload
npm run electron:build  # Build for the current platform
```

### Available scripts

| Command                      | Description                                                    |
| ---------------------------- | -------------------------------------------------------------- |
| `npm run dev`                | Development with Electron and hot reload (Vite)                |
| `npm run build`              | Build renderer, main and preload                               |
| `npm run typecheck`          | Type-check TypeScript (renderer and main/preload)              |
| `npm test`                   | Run unit tests (Vitest with Electron's Node)                   |
| `npm run lint`               | Run ESLint                                                     |
| `npm run electron:dev`       | Alias for `npm run dev`                                        |
| `npm run electron:build`     | Build the installer for the current platform                   |
| `npm run electron:build:win` | Build the NSIS installer for Windows x64                       |
| `npm run electron:build:mac` | Build the DMG installer for macOS                              |

## Security

- Context isolation enabled (`contextIsolation: true`), Node integration disabled (`nodeIntegration: false`) and sandbox enabled (`sandbox: true`).
- The preload uses a typed IPC contract and validates inputs in the main process.
- In-window navigation is restricted to the app itself; external links open in the system browser only when they use `http` or `https`.
- Strict CSP in production (more permissive only in development for Vite hot reload).
- Feed HTML content is sanitized with a tag and attribute allowlist before being rendered.

## Data and backups

Everything is stored locally in the app's user data folder (on Windows, under `%APPDATA%`). When migrating from an older version, an automatic backup of the SQLite database is created next to it, and read/favorite/saved counters are preserved when duplicate articles are merged.

## Tech stack

- **Electron** - Desktop shell
- **React** - UI
- **TypeScript** - Static typing
- **Vite** - Bundler
- **Tailwind CSS** - Styling
- **better-sqlite3** - Local database
- **fast-xml-parser** - RSS/Atom/OPML parsing
- **DOMPurify** - Article HTML sanitization
- **Vitest** - Unit tests
- **ESLint** - Static analysis
- **electron-builder** - Packaging

## Branding

The O-RSS logo (the "O" with RSS waves), icons and banners live in [`brand/`](brand/README.md):

- `brand/svg/`: vector sources (symbol, app icon, lockups and banners).
- `brand/png/`: PNG exports of the app icon (16-1024 px), symbol and lockups.
- `brand/windows/icon.ico` and `brand/macos/icon.icns`: application icons.
- `brand/favicon/`: favicon in SVG, ICO and PNG.
- `brand/banners/`: README banner (1600×400) and GitHub social preview (1280×640).

## Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

- Committers and reviewers: [Eugenio Moreta Villar (@yin1us03)](https://github.com/yin1us03)
- Approvers: [Eugenio Moreta Villar (@yin1us03)](https://github.com/yin1us03)

Privacy policy: O-RSS stores feeds, articles, settings and reading state locally on your computer (the SQLite database is stored in the app's user data folder, `%APPDATA%\O-RSS` on Windows). This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it: it only connects to the feed, website and icon URLs you add in order to fetch and refresh content, and opens external links in your system browser when you click them. It does not collect telemetry, require accounts or use third-party servers.

## License

O-RSS is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License, version 3 or (at your option) any later version** (`GPL-3.0-or-later`). See [LICENSE](LICENSE) for the full license text.

Copyright (C) 2026 Eugenio Moreta Villar (Yin1us).

The license applies to the whole repository, including source code, documentation and the brand assets in `brand/`. See [NOTICE](NOTICE) for the attribution terms.

### Attribution and forks

Any distributed copy or modified version must preserve the copyright, license and attribution notices, make its corresponding source code available under GPL-3.0-or-later, and display this credit visibly in its README/documentation and in its About dialog or equivalent legal notices:

> Based on O-RSS by Eugenio Moreta Villar (Yin1us).

You may rebrand a fork (including changing the app name and logo) as long as you keep that credit and do not suggest that your version is official or endorsed by the original author. The O-RSS name and logo identify the original project.

## Contributing

Contributions are accepted under GPL-3.0-or-later (inbound=outbound): you keep copyright over your own changes, no CLA is required, and the original copyright and attribution notices must remain. Optional DCO sign-off (`git commit -s`) is welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
