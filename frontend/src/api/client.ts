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
  timeout: 15000,
})

apiClient.interceptors.response.use(
  response => response,
  error => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const requestUrl = error.config?.url ?? ''
      const isAuthEndpoint =
        requestUrl.includes('/auth/login') ||
        requestUrl.includes('/auth/register') ||
        requestUrl.includes('/auth/me')
      if (!isAuthEndpoint && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('spotlock:unauthorized'))
      }
    }
    return Promise.reject(error)
  }
)

interface ApiErrorPayload {
  error?: unknown
}

const HTTP_STATUS_MESSAGES: Record<number, string> = {
  400: 'Invalid request. Please check your input and try again.',
  401: 'Please sign in to continue.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  408: 'Request timed out. Please try again.',
  409: 'This action conflicts with the current resource state.',
  413: 'The submitted payload is too large.',
  422: 'The submitted data is invalid or unprocessable.',
  429: 'Too many requests. Please wait a moment and try again.',
  502: 'Service is temporarily unavailable. Please try again shortly.',
  503: 'Service is temporarily unavailable. Please try again shortly.',
  504: 'Server timed out. Please try again shortly.',
}

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const apiError = error.response?.data?.error
    if (typeof apiError === 'string' && apiError.trim().length > 0) {
      return apiError
    }

    if (!error.response) {
      if (error.code === 'ECONNABORTED') {
        return 'Request timed out. Please try again.'
      }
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
