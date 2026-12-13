import axios from 'axios'

export function resolveApiBaseUrl(rawUrl?: string): string {
  const trimmed = rawUrl?.trim()
  if (!trimmed) {
    return '/api'
  }

  const normalized = trimmed.replace(/\/+$/, '')
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`
}

export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL),
  withCredentials: true,
})

interface ApiErrorPayload {
  error?: unknown
}

const HTTP_STATUS_MESSAGES: Record<number, string> = {
  400: 'Invalid request. Please check your input and try again.',
  401: 'Please sign in to continue.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  409: 'This action conflicts with the current resource state.',
  429: 'Too many requests. Please wait a moment and try again.',
}

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const apiError = error.response?.data?.error
    if (typeof apiError === 'string' && apiError.trim().length > 0) {
      return apiError
    }

    if (!error.response) {
      return 'Unable to reach the server. Please check your connection.'
    }

    const status = error.response.status
    if (status in HTTP_STATUS_MESSAGES) {
      return HTTP_STATUS_MESSAGES[status]!
    }
    if (status >= 500) {
      return 'Server error. Please try again later.'
    }
  }

  return fallback
}
