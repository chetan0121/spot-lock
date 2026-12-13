import { render, screen, waitFor } from '@testing-library/react'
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
      put: vi.fn(),
      delete: vi.fn(),
    },
  }
})

describe('AdminRoute guard', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('redirects non-admin users from /admin to /', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { user: { name: 'Normal User', role: 'user' } } })
      .mockResolvedValueOnce({ data: { events: [] } })

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: 'Events' })).toBeInTheDocument()
      },
      { timeout: 3000 }
    )
    expect(screen.queryByRole('heading', { name: /admin events/i })).not.toBeInTheDocument()
  })

  it('renders AdminPage for admin users on /admin', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { user: { name: 'Admin User', role: 'admin' } } })
      .mockResolvedValueOnce({ data: { events: [] } })

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /admin events/i })).toBeInTheDocument()
    })
  })
})
