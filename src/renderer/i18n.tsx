// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import {
  DEFAULT_LANGUAGE,
  translate,
  translateCount,
  type Language,
  type TranslationKey,
  type TranslationParams,
} from '../shared/i18n'

export interface I18nValue {
  language: Language
  t: (key: TranslationKey, params?: TranslationParams) => string
  tc: (
    count: number,
    oneKey: TranslationKey,
    otherKey: TranslationKey,
    params?: TranslationParams
  ) => string
}

export function createI18n(language: Language): I18nValue {
  return {
    language,
    t: (key, params) => translate(language, key, params),
    tc: (count, oneKey, otherKey, params) =>
      translateCount(language, count, oneKey, otherKey, params),
  }
}

export const I18nContext = createContext<I18nValue>(createI18n(DEFAULT_LANGUAGE))

export function I18nProvider({ language, children }: { language: Language; children: ReactNode }) {
  const languageRef = useRef(language)
  languageRef.current = language

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => translate(languageRef.current, key, params),
    []
  )
  const tc = useCallback(
    (count: number, oneKey: TranslationKey, otherKey: TranslationKey, params?: TranslationParams) =>
      translateCount(languageRef.current, count, oneKey, otherKey, params),
    []
  )

  const value = useMemo<I18nValue>(() => ({ language, t, tc }), [language, t, tc])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  return useContext(I18nContext)
}
