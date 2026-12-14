import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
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

    await user.click(screen.getByRole('button', { name: /toggle navigation menu/i }))
    expect(screen.getByRole('navigation', { name: /mobile navigation/i })).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: /logout/i })[0]!)
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
      },
      { timeout: 3000 }
    )
    expect(apiClient.post).toHaveBeenCalledWith('/auth/logout')
  })

  it('validates required login fields and shows 401 API error on bad credentials', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Unauthorized'))
    const authError = new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, undefined, {
      data: { error: 'Invalid email or password' },
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: { headers: new AxiosHeaders() },
    })
    vi.mocked(apiClient.post).mockRejectedValueOnce(authError)

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
      },
      { timeout: 3000 }
    )

    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(screen.getByRole('alert')).toHaveTextContent('Email and password are required')
    expect(apiClient.post).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/email/i), 'ada@example.com')
    await user.type(screen.getByLabelText(/password/i), 'wrong-pass')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password')
    })

    await user.click(screen.getByRole('button', { name: /dismiss error/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('toggles mobile navigation menu for admin and supports mobile logout', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { user: { name: 'Ada Admin', role: 'admin' } },
    })
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [] } })
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { message: 'Logged out' } })

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /toggle navigation menu/i })
      ).toBeInTheDocument()
    })

    const toggle = screen.getByRole('button', { name: /toggle navigation menu/i })
    await user.click(toggle)

    const mobileNav = screen.getByRole('navigation', { name: /mobile navigation/i })
    expect(within(mobileNav).getByRole('link', { name: /^events$/i })).toBeInTheDocument()
    expect(within(mobileNav).getByRole('link', { name: /my bookings/i })).toBeInTheDocument()
    expect(within(mobileNav).getByRole('link', { name: /^admin$/i })).toBeInTheDocument()

    await user.click(within(mobileNav).getByRole('link', { name: /^events$/i }))
    expect(
      screen.queryByRole('navigation', { name: /mobile navigation/i })
    ).not.toBeInTheDocument()

    await user.click(toggle)
    await user.click(
      within(screen.getByRole('navigation', { name: /mobile navigation/i })).getByRole('link', {
        name: /my bookings/i,
      })
    )
    expect(
      screen.queryByRole('navigation', { name: /mobile navigation/i })
    ).not.toBeInTheDocument()

    await user.click(toggle)
    await user.click(
      within(screen.getByRole('navigation', { name: /mobile navigation/i })).getByRole('link', {
        name: /^admin$/i,
      })
    )
    expect(
      screen.queryByRole('navigation', { name: /mobile navigation/i })
    ).not.toBeInTheDocument()

    await user.click(toggle)
    const logoutButtons = screen.getAllByRole('button', { name: /logout/i })
    const mobileLogout = logoutButtons.at(-1)
    expect(mobileLogout).toBeDefined()
    await user.click(mobileLogout!)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    })
  })

  it('redirects authenticated users away from /login and prevents duplicate logout clicks', async () => {
    const user = userEvent.setup()
    let resolveLogout!: () => void
    const logoutPromise = new Promise<{ data: { message: string } }>(resolve => {
      resolveLogout = () => resolve({ data: { message: 'Logged out' } })
    })

    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { user: { name: 'Ada', role: 'user' } } })
      .mockResolvedValueOnce({ data: { events: [] } })
    vi.mocked(apiClient.post).mockReturnValueOnce(logoutPromise as never)

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /events/i })).toBeInTheDocument()
    })

    const logoutBtn = screen.getByRole('button', { name: /logout/i })
    await user.click(logoutBtn)
    expect(logoutBtn).toBeDisabled()
    await user.click(logoutBtn)
    expect(apiClient.post).toHaveBeenCalledTimes(1)

    resolveLogout()
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    })
  })
})
