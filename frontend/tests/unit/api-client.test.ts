import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { apiClient, getApiErrorMessage } from '../../src/api/client.ts'

describe('apiClient', () => {
  it('uses relative /api baseURL and sends credentials', () => {
    expect(apiClient.defaults.baseURL).toBe('/api')
    expect(apiClient.defaults.withCredentials).toBe(true)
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
})
