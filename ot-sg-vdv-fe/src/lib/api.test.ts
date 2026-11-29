import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, errorMessage, fieldErrorMessage, onUnauthorized, saveBlob } from './api'

function problem(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const fetchMock = vi.fn<typeof fetch>()

function lastHeaders(): Headers {
  const init = fetchMock.mock.calls.at(-1)?.[1]
  return new Headers(init?.headers)
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  document.cookie = 'XSRF-TOKEN=abc; path=/'
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  onUnauthorized(null)
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})

describe('api client', () => {
  it('sendsXsrfHeaderOnPost', async () => {
    fetchMock.mockResolvedValue(json({ ok: true }))

    await api.post('/api/things', { a: 1 })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/things')
    expect(init?.method).toBe('POST')
    expect(init?.credentials).toBe('same-origin')
    expect(init?.body).toBe('{"a":1}')
    expect(lastHeaders().get('X-XSRF-TOKEN')).toBe('abc')
    expect(lastHeaders().get('Content-Type')).toBe('application/json')
  })

  it('noXsrfOnGet', async () => {
    fetchMock.mockResolvedValue(json([]))

    await api.get('/api/things', { status: 'ACTIVE', q: undefined, page: 0 })

    expect(fetchMock.mock.calls[0][0]).toBe('/api/things?status=ACTIVE&page=0')
    expect(lastHeaders().has('X-XSRF-TOKEN')).toBe(false)
  })

  it('returnsParsedJsonAndUndefinedFor204', async () => {
    fetchMock.mockResolvedValueOnce(json({ id: 7 }))
    await expect(api.get<{ id: number }>('/api/x')).resolves.toEqual({ id: 7 })

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    await expect(api.del('/api/x/7')).resolves.toBeUndefined()
  })

  it('throwsApiErrorWithCode', async () => {
    fetchMock.mockResolvedValue(
      problem(409, {
        status: 409,
        code: 'PHONE_TAKEN',
        fieldErrors: [{ field: 'phone', code: 'PHONE_INVALID' }],
      }),
    )

    const error = await api.put('/api/activists/1', {}).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 409,
      code: 'PHONE_TAKEN',
      fieldErrors: [{ field: 'phone', code: 'PHONE_INVALID' }],
    })
  })

  it('nonProblemErrorIsUnknown', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }))

    const error = await api.patch('/api/teams/1', {}).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 502, code: 'UNKNOWN', fieldErrors: [] })
  })

  it('401CallsUnauthorizedHandler', async () => {
    const handler = vi.fn()
    onUnauthorized(handler)
    fetchMock.mockResolvedValue(problem(401, { status: 401, code: 'ACCOUNT_SUSPENDED' }))

    await expect(api.get('/api/auth/me')).rejects.toBeInstanceOf(ApiError)

    expect(handler).toHaveBeenCalledWith('ACCOUNT_SUSPENDED')
  })
})

describe('api.download', () => {
  it('download_returnsBlobAndFileName', async () => {
    fetchMock.mockResolvedValue(
      new Response('xlsx', {
        status: 200,
        headers: {
          'Content-Disposition': 'attachment; filename="stari-grad-aktivisti-eksport-2026-11-29-1435.xlsx"',
        },
      }),
    )

    const r = await api.download('/api/activists/export', { onlyWithActions: true })

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/activists/export?onlyWithActions=true',
      expect.objectContaining({ method: 'GET', credentials: 'same-origin' }),
    )
    expect(lastHeaders().get('Accept')).toContain('spreadsheetml.sheet')
    expect(r.fileName).toBe('stari-grad-aktivisti-eksport-2026-11-29-1435.xlsx')
    expect(await r.blob.text()).toBe('xlsx')
  })

  it('download_prefersUtf8FileNameStar', async () => {
    fetchMock.mockResolvedValue(
      new Response('x', {
        headers: {
          'Content-Disposition': `attachment; filename="aktivisti.xlsx"; filename*=UTF-8''%D0%B0%D0%BA%D1%82%D0%B8%D0%B2%D0%B8%D1%81%D1%82%D0%B8.xlsx`,
        },
      }),
    )

    const r = await api.download('/api/activists/export')

    expect(r.fileName).toBe('активисти.xlsx')
  })

  it('download_throwsApiErrorOnFailure', async () => {
    const handler = vi.fn()
    onUnauthorized(handler)
    fetchMock.mockResolvedValue(problem(401, { status: 401, code: 'UNAUTHENTICATED' }))

    const error = await api.download('/api/activists/export').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })
    expect(handler).toHaveBeenCalledWith('UNAUTHENTICATED')
  })

  it('download_fileNameNullWithoutHeader', async () => {
    fetchMock.mockResolvedValue(new Response('xlsx'))

    const r = await api.download('/api/activists/export')

    expect(r.fileName).toBeNull()
  })
})

describe('saveBlob', () => {
  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

  it('clicksTemporaryAnchorAndRevokesLater', () => {
    vi.useFakeTimers()
    const createObjectURL = vi.fn(() => 'blob:test')
    const revokeObjectURL = vi.fn()
    Object.assign(URL, { createObjectURL, revokeObjectURL })
    const clicked: HTMLAnchorElement[] = []
    let attachedOnClick = false
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this)
      attachedOnClick = this.isConnected
    })
    const blob = new Blob(['x'])

    saveBlob(blob, 'a.xlsx')

    expect(createObjectURL).toHaveBeenCalledWith(blob)
    const anchor = clicked[0]
    expect(anchor?.download).toBe('a.xlsx')
    expect(anchor?.getAttribute('href')).toBe('blob:test')
    expect(attachedOnClick).toBe(true)
    expect(anchor?.isConnected).toBe(false)
    expect(revokeObjectURL).not.toHaveBeenCalled()

    vi.runAllTimers()

    expect(revokeObjectURL).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
    vi.restoreAllMocks()
  })
})

describe('error messages', () => {
  it('errorMessageMapsCode', () => {
    expect(errorMessage(new ApiError(409, 'PHONE_TAKEN', []))).toBe(
      'Активиста са овим бројем телефона већ постоји.',
    )
  })

  it('unknownCodeFallsBack', () => {
    const fallback = 'Дошло је до грешке. Покушајте поново.'
    expect(errorMessage(new ApiError(418, 'TEAPOT', []))).toBe(fallback)
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe(fallback)
  })

  it('fieldErrorMessageMapsCode', () => {
    expect(fieldErrorMessage('REQUIRED')).toBe('Обавезно поље.')
    expect(fieldErrorMessage('NOPE')).toBe('Дошло је до грешке. Покушајте поново.')
  })
})
