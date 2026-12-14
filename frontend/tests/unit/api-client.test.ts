import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { apiClient, getApiErrorMessage, resolveApiBaseUrl } from '../../src/api/client.ts'

describe('apiClient', () => {
  it('uses relative /api baseURL, sends credentials, and configures request timeout', () => {
    expect(apiClient.defaults.baseURL).toBe('/api')
    expect(apiClient.defaults.withCredentials).toBe(true)
    expect(apiClient.defaults.timeout).toBe(15000)
  })

  it('resolves /api when env URL is empty and appends /api for backend origins', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('/api')
    expect(resolveApiBaseUrl('')).toBe('/api')
    expect(resolveApiBaseUrl('   ')).toBe('/api')
    expect(resolveApiBaseUrl('https://api.example.com')).toBe('https://api.example.com/api')
    expect(resolveApiBaseUrl('https://api.example.com/')).toBe('https://api.example.com/api')
    expect(resolveApiBaseUrl('https://api.example.com/api')).toBe('https://api.example.com/api')
  })
})

describe('getApiErrorMessage', () => {
  it('extracts backend error message from an AxiosError response', () => {
    const error = new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
      data: { error: 'Insufficient seats available' },
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: { headers: new AxiosHeaders() },
    })

    expect(getApiErrorMessage(error)).toBe('Insufficient seats available')
  })

  it('returns fallback message for non-API or unknown errors', () => {
    expect(getApiErrorMessage(new Error('Network down'), 'Request failed')).toBe(
      'Request failed'
    )
    expect(getApiErrorMessage('unexpected')).toBe('Something went wrong')
  })

  it('maps HTTP status codes to clear messages when backend error body is missing', () => {
    const makeStatusError = (status: number) =>
      new AxiosError('Error', 'ERR_BAD_REQUEST', undefined, undefined, {
        data: {},
        status,
        statusText: 'Error',
        headers: {},
        config: { headers: new AxiosHeaders() },
      })

    expect(getApiErrorMessage(makeStatusError(400))).toMatch(/invalid request/i)
    expect(getApiErrorMessage(makeStatusError(401))).toMatch(/sign in/i)
    expect(getApiErrorMessage(makeStatusError(403))).toMatch(/permission/i)
    expect(getApiErrorMessage(makeStatusError(404))).toMatch(/not found/i)
    expect(getApiErrorMessage(makeStatusError(409))).toMatch(/conflict/i)
    expect(getApiErrorMessage(makeStatusError(408))).toMatch(/timed out/i)
    expect(getApiErrorMessage(makeStatusError(413))).toMatch(/too large/i)
    expect(getApiErrorMessage(makeStatusError(422))).toMatch(/unprocessable|invalid/i)
    expect(getApiErrorMessage(makeStatusError(500))).toMatch(/server error/i)
    expect(getApiErrorMessage(makeStatusError(502))).toMatch(/unavailable|try again/i)
    expect(getApiErrorMessage(makeStatusError(503))).toMatch(/unavailable|try again/i)
    expect(getApiErrorMessage(makeStatusError(504))).toMatch(/timed out|unavailable/i)
  })

  it('returns connection or timeout message when AxiosError has no response', () => {
    const networkError = new AxiosError('Network Error', 'ERR_NETWORK')
    expect(getApiErrorMessage(networkError)).toMatch(/unable to reach the server/i)

    const timeoutError = new AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED')
    expect(getApiErrorMessage(timeoutError)).toMatch(/timed out/i)
  })

  it('dispatches spotlock:unauthorized on 401 for protected endpoints only', async () => {
    const events: Event[] = []
    const listener = (e: Event) => events.push(e)
    window.addEventListener('spotlock:unauthorized', listener)

    const responseHandlers = (
      apiClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<never> }>
      }
    ).handlers
    const rejected = responseHandlers[0]?.rejected
    expect(rejected).toBeDefined()

    const protectedConfig = { headers: new AxiosHeaders(), url: '/events' }
    const protected401 = new AxiosError(
      'Unauthorized',
      'ERR_BAD_REQUEST',
      protectedConfig,
      undefined,
      {
        data: {},
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: protectedConfig,
      }
    )
    await expect(rejected!(protected401)).rejects.toBe(protected401)
    expect(events).toHaveLength(1)

    const loginConfig = { headers: new AxiosHeaders(), url: '/auth/login' }
    const login401 = new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', loginConfig, undefined, {
      data: {},
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: loginConfig,
    })
    await expect(rejected!(login401)).rejects.toBe(login401)
    expect(events).toHaveLength(1)

    window.removeEventListener('spotlock:unauthorized', listener)
  })

  it('passes successful responses through the interceptor and falls back for unmapped 4xx status', () => {
    const responseHandlers = (
      apiClient.interceptors.response as unknown as {
        handlers: Array<{ fulfilled: (res: unknown) => unknown }>
      }
    ).handlers
    const fulfilled = responseHandlers[0]?.fulfilled
    expect(fulfilled).toBeDefined()

    const mockResponse = { status: 200, data: { ok: true } }
    expect(fulfilled!(mockResponse)).toBe(mockResponse)

    const unmapped4xx = new AxiosError('Teapot', 'ERR_BAD_REQUEST', undefined, undefined, {
      data: {},
      status: 418,
      statusText: 'Teapot',
      headers: {},
      config: { headers: new AxiosHeaders() },
    })
    expect(getApiErrorMessage(unmapped4xx, 'Custom fallback')).toBe('Custom fallback')
  })
})
