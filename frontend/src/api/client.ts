import axios from 'axios'

export const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
})

interface ApiErrorPayload {
  error?: unknown
}

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const apiError = error.response?.data?.error
    if (typeof apiError === 'string' && apiError.trim().length > 0) {
      return apiError
    }
  }

  return fallback
}
