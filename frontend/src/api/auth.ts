import { apiClient } from './client.ts'
import type { AuthUser } from '../types/index.ts'

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
}

interface AuthResponse {
  user: AuthUser
}

export const authApi = {
  async me(): Promise<AuthUser> {
    const response = await apiClient.get<AuthResponse>('/auth/me')
    return response.data.user
  },
  async login(payload: LoginPayload): Promise<AuthUser> {
    const response = await apiClient.post<AuthResponse>('/auth/login', payload)
    return response.data.user
  },
  async register(payload: RegisterPayload): Promise<AuthUser> {
    const response = await apiClient.post<AuthResponse>('/auth/register', payload)
    return response.data.user
  },
  async logout(): Promise<void> {
    await apiClient.post('/auth/logout')
  },
}
