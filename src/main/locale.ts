// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { execFileSync } from 'child_process'
import {
  DEFAULT_LANGUAGE,
  isLanguage,
  languageFromLocale,
  translate,
  translateCount,
  type Language,
  type TranslationKey,
  type TranslationParams,
} from '../shared/i18n'

const INSTALLER_REGISTRY_KEY = 'HKCU\\Software\\O-RSS'
const INSTALLER_REGISTRY_VALUE = 'Language'

let mainLanguage: Language = DEFAULT_LANGUAGE

export function getMainLanguage(): Language {
  return mainLanguage
}

export function setMainLanguage(value: unknown): Language {
  mainLanguage = isLanguage(value) ? value : DEFAULT_LANGUAGE
  return mainLanguage
}

export function t(key: TranslationKey, params?: TranslationParams): string {
  return translate(mainLanguage, key, params)
}

export function tc(
  count: number,
  oneKey: TranslationKey,
  otherKey: TranslationKey,
  params?: TranslationParams
): string {
  return translateCount(mainLanguage, count, oneKey, otherKey, params)
}

export function resolveStartupLanguage(options: {
  storedLanguage?: Language | null
  installerLanguage?: Language | null
  locale?: string | null
}): Language {
  if (isLanguage(options.storedLanguage)) return options.storedLanguage
  if (isLanguage(options.installerLanguage)) return options.installerLanguage
  const locale = (options.locale ?? '').trim()
  if (!locale) return DEFAULT_LANGUAGE
  return languageFromLocale(locale)
}

function parseInstallerLanguage(value: string): Language | null {
  const normalized = value.trim().toLowerCase()
  if (isLanguage(normalized)) return normalized
  if (normalized === '1033' || normalized === 'en-us' || normalized === 'en_us') return 'en'
  if (normalized === '3082' || normalized === 'es-es' || normalized === 'es_es') return 'es'
  return null
}

function queryInstallerLanguage(extraArgs: string[]): Language | null {
  try {
    const output = execFileSync(
      'reg',
      ['query', INSTALLER_REGISTRY_KEY, '/v', INSTALLER_REGISTRY_VALUE, ...extraArgs],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 2000,
        windowsHide: true,
      }
    )
    const match = new RegExp(`\\b${INSTALLER_REGISTRY_VALUE}\\s+REG_SZ\\s+(\\S+)`, 'i').exec(output)
    return match ? parseInstallerLanguage(match[1]) : null
  } catch {
    return null
  }
}

export function readInstallerLanguage(): Language | null {
  if (process.platform !== 'win32') return null
  // NSIS is a 32-bit installer while the app is 64-bit, so check both registry views.
  return (
    queryInstallerLanguage([]) ??
    queryInstallerLanguage(['/reg:32']) ??
    queryInstallerLanguage(['/reg:64'])
  )
}
