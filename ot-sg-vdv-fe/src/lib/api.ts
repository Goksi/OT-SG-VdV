import { strings } from '@/i18n/strings'
import type { ProblemFieldError } from '@/types/api'

/** A non-2xx API response, carrying the backend's problem `code` (contract §C2) or `UNKNOWN`. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: ProblemFieldError[]

  constructor(status: number, code: string, fieldErrors: ProblemFieldError[]) {
    super(`${status} ${code}`)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

type QueryValue = string | number | boolean | null | undefined
export type QueryParams = Record<string, QueryValue>

let unauthorizedHandler: ((code: string) => void) | null = null

/** Registers the callback run on every 401 (FE-3 clears the user and shows /login). `null` removes it. */
export function onUnauthorized(cb: ((code: string) => void) | null): void {
  unauthorizedHandler = cb
}

function readCookie(name: string): string | null {
  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const cookie = part.trim()
    if (cookie.startsWith(prefix)) return decodeURIComponent(cookie.slice(prefix.length))
  }
  return null
}

function withParams(path: string, params?: QueryParams): string {
  if (!params) return path
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.append(key, String(value))
  }
  const query = search.toString()
  return query ? `${path}?${query}` : path
}

async function toApiError(response: Response): Promise<ApiError> {
  let code = 'UNKNOWN'
  let fieldErrors: ProblemFieldError[] = []
  try {
    const body: unknown = await response.json()
    if (body && typeof body === 'object') {
      const problem = body as { code?: unknown; fieldErrors?: unknown }
      if (typeof problem.code === 'string') code = problem.code
      if (Array.isArray(problem.fieldErrors)) fieldErrors = problem.fieldErrors as ProblemFieldError[]
    }
  } catch {
    // Not JSON (e.g. a proxy error page): keep UNKNOWN.
  }
  return new ApiError(response.status, code, fieldErrors)
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (method !== 'GET') {
    const token = readCookie('XSRF-TOKEN')
    if (token) headers.set('X-XSRF-TOKEN', token)
  }

  const response = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    const error = await toApiError(response)
    if (response.status === 401) unauthorizedHandler?.(error.code)
    throw error
  }
  if (response.status === 204) return undefined as T
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/** File name from a Content-Disposition header: `filename*=UTF-8''…` wins over `filename="…"`. */
function parseFileName(header: string | null): string | null {
  if (!header) return null
  const extended = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)
  if (extended) {
    try {
      return decodeURIComponent(extended[1].trim())
    } catch {
      // Malformed escape: fall through to the plain filename.
    }
  }
  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(header)
  return plain ? (plain[1] ?? plain[2].trim()) : null
}

async function download(path: string, params?: QueryParams): Promise<{ blob: Blob; fileName: string | null }> {
  const response = await fetch(withParams(path, params), {
    method: 'GET',
    headers: new Headers({
      Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json',
    }),
    credentials: 'same-origin',
  })

  if (!response.ok) {
    const error = await toApiError(response)
    if (response.status === 401) unauthorizedHandler?.(error.code)
    throw error
  }
  return {
    blob: await response.blob(),
    fileName: parseFileName(response.headers.get('Content-Disposition')),
  }
}

const REVOKE_DELAY_MS = 30_000

/** Hands a downloaded blob to the browser as a file save. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Revoking right after click() makes Safari/iOS abort the save; give slow saves time to start.
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
}

export const api = {
  download,
  get: <T>(path: string, params?: QueryParams) => request<T>('GET', withParams(path, params)),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  del: <T = void>(path: string) => request<T>('DELETE', path),
}

function lookup<T extends Record<string, string>>(table: T, key: string): string | undefined {
  return Object.hasOwn(table, key) ? table[key as keyof T] : undefined
}

/** Cyrillic message for any thrown value; unknown codes and network failures fall back to errors.UNKNOWN. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return lookup(strings.errors, e.code) ?? strings.errors.UNKNOWN
  return strings.errors.UNKNOWN
}

/** Cyrillic message for a field error code from `fieldErrors`. */
export function fieldErrorMessage(code: string): string {
  return lookup(strings.fieldErrors, code) ?? strings.errors.UNKNOWN
}
