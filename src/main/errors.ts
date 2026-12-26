// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import type { AppError, ErrorCode } from '../shared/types'
import { t } from './locale'

export class ORssError extends Error {
  code: ErrorCode

  constructor(code: ErrorCode, message: string) {
    super(message)
    this.name = 'ORssError'
    this.code = code
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  return String(err)
}

export function toAppError(err: unknown): AppError {
  if (err instanceof ORssError) {
    return { code: err.code, message: err.message }
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError' || err.name === 'TimeoutError') {
      return { code: 'TIMEOUT', message: t('errors.requestTimeoutGeneric') }
    }
    return { code: 'UNKNOWN', message: err.message || t('errors.unexpected') }
  }
  return { code: 'UNKNOWN', message: String(err) }
}
