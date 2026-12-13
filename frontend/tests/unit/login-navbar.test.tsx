import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../src/api/client.ts'
import { App } from '../../src/App.tsx'

vi.mock('../../src/api/client.ts', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/api/client.ts')>()
  return {
    ...actual,
    apiClient: {
      get: vi.fn(),
      post: vi.fn(),
    },
  }
})

describe('Login, Navbar, and route guards', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('redirects unauthenticated users from / to /login and logs in on valid submit', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Unauthorized'))
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { user: { id: 'u1', name: 'Ada', email: 'ada@example.com', role: 'user' } },
    })

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
      },
      { timeout: 3000 }
    )

    await user.type(screen.getByLabelText(/email/i), 'ada@example.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByText(/ada/i)).toBeInTheDocument()
    })
    expect(apiClient.post).toHaveBeenCalledWith('/auth/login', {
      email: 'ada@example.com',
      password: 'password123',
    })
    expect(screen.getByRole('link', { name: /events/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument()
  })

  it('shows Admin link only for admin users and logs out via /api/auth/logout', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { user: { name: 'Admin User', role: 'admin' } },
    })
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { message: 'Logged out' } })

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /admin/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /logout/i }))
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
      },
      { timeout: 3000 }
    )
    expect(apiClient.post).toHaveBeenCalledWith('/auth/logout')
  })
})
