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

export const authApi = {
  async me(): Promise<AuthUser> {
    throw new Error('Not implemented')
  },
  async login(_payload: LoginPayload): Promise<AuthUser> {
    void _payload
    throw new Error('Not implemented')
  },
  async register(_payload: RegisterPayload): Promise<AuthUser> {
    void _payload
    throw new Error('Not implemented')
  },
  async logout(): Promise<void> {
    throw new Error('Not implemented')
  },
}
