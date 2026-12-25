// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ElectronApi } from '../shared/types'

declare global {
  interface Window {
    electronAPI: ElectronApi
  }
}

export {}
