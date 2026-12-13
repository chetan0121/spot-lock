import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { App } from '../../src/App.tsx'

describe('App shell', () => {
  it('renders the application heading and auth navigation on initial route', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    )

    expect(screen.getByRole('heading', { name: /spotlock/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /spotlock/i })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: /login/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /register/i })).toBeInTheDocument()
  })
})
