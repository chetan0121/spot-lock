import { createContext, useContext, type ReactNode } from 'react'
import type { AuthUser } from '../types/index.ts'
import type { LoginPayload, RegisterPayload } from '../api/auth.ts'

export interface AuthContextValue {
  user: AuthUser | null
  isLoading: boolean
  login: (payload: LoginPayload) => Promise<AuthUser>
  register: (payload: RegisterPayload) => Promise<AuthUser>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <AuthContext.Provider
      value={{
        user: null,
        isLoading: true,
        login: async () => {
          throw new Error('Not implemented')
        },
        register: async () => {
          throw new Error('Not implemented')
        },
        logout: async () => {
          throw new Error('Not implemented')
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
