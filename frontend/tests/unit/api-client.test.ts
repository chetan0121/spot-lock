import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { apiClient, getApiErrorMessage, resolveApiBaseUrl } from '../../src/api/client.ts'

describe('apiClient', () => {
  it('uses relative /api baseURL and sends credentials', () => {
    expect(apiClient.defaults.baseURL).toBe('/api')
    expect(apiClient.defaults.withCredentials).toBe(true)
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
    expect(getApiErrorMessage(makeStatusError(500))).toMatch(/server error/i)
  })

  it('returns connection message when AxiosError has no response', () => {
    const networkError = new AxiosError('Network Error', 'ERR_NETWORK')
    expect(getApiErrorMessage(networkError)).toMatch(/unable to reach the server/i)
  })
})
