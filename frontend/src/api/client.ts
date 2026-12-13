import axios from 'axios'

export const apiClient = axios.create()

export function getApiErrorMessage(_error: unknown, fallback = 'Something went wrong'): string {
  void _error
  void fallback
  return ''
}
