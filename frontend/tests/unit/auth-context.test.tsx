import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../src/api/client.ts'
import { AuthProvider, useAuth } from '../../src/context/AuthContext.tsx'

vi.mock('../../src/api/client.ts', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  getApiErrorMessage: vi.fn(),
}))

function AuthHarness() {
  const { user, isLoading, login, register, logout } = useAuth()

  if (isLoading) {
    return <div>Loading session...</div>
  }

  return (
    <div>
      <div data-testid="user-state">{user ? `${user.name}:${user.role}` : 'guest'}</div>
      <button onClick={() => void login({ email: 'a@b.com', password: 'password123' })}>
        Trigger Login
      </button>
      <button
        onClick={() =>
          void register({ name: 'Ada', email: 'a@b.com', password: 'password123' })
        }
      >
        Trigger Register
      </button>
      <button onClick={() => void logout()}>Trigger Logout</button>
    </div>
  )
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('hydrates authenticated user and role from GET /api/auth/me', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { user: { name: 'Ada', role: 'admin' } },
    })

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    )

    expect(screen.getByText('Loading session...')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByTestId('user-state')).toHaveTextContent('Ada:admin')
    })
    expect(apiClient.get).toHaveBeenCalledWith('/auth/me')
  })

  it('clears user and stops loading when /api/auth/me fails', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Unauthorized'))

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('user-state')).toHaveTextContent('guest')
    })
  })

  it('logs in, registers, and logs out via /api/auth endpoints', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Unauthorized'))
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({
        data: { user: { id: 'u1', name: 'Ada', email: 'a@b.com', role: 'user' } },
      })
      .mockResolvedValueOnce({
        data: { user: { id: 'u1', name: 'Ada', email: 'a@b.com', role: 'user' } },
      })
      .mockResolvedValueOnce({ data: { message: 'Logged out' } })

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('user-state')).toHaveTextContent('guest')
    })

    await user.click(screen.getByRole('button', { name: 'Trigger Login' }))
    await waitFor(() => {
      expect(screen.getByTestId('user-state')).toHaveTextContent('Ada:user')
    })
    expect(apiClient.post).toHaveBeenCalledWith('/auth/login', {
      email: 'a@b.com',
      password: 'password123',
    })

    await user.click(screen.getByRole('button', { name: 'Trigger Register' }))
    expect(apiClient.post).toHaveBeenCalledWith('/auth/register', {
      name: 'Ada',
      email: 'a@b.com',
      password: 'password123',
    })

    await user.click(screen.getByRole('button', { name: 'Trigger Logout' }))
    await waitFor(() => {
      expect(screen.getByTestId('user-state')).toHaveTextContent('guest')
    })
    expect(apiClient.post).toHaveBeenCalledWith('/auth/logout')
  })

  it('clears user state even when logout API call fails', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { user: { name: 'Ada', role: 'user' } },
    })
    vi.mocked(apiClient.post).mockRejectedValueOnce(new Error('Network error'))

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('user-state')).toHaveTextContent('Ada:user')
    })

    await user.click(screen.getByRole('button', { name: 'Trigger Logout' }))

    await waitFor(() => {
      expect(screen.getByTestId('user-state')).toHaveTextContent('guest')
    })
  })
})
