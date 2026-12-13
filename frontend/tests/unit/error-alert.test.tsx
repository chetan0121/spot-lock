import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorAlert } from '../../src/components/ErrorAlert.tsx'

describe('ErrorAlert', () => {
  it('renders error message and calls onDismiss when cross button is clicked', async () => {
    const user = userEvent.setup()
    const onDismiss = vi.fn()

    render(
      <ErrorAlert
        message="Cannot delete an event with existing bookings"
        onDismiss={onDismiss}
      />
    )

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Cannot delete an event with existing bookings')

    await user.click(screen.getByRole('button', { name: /dismiss error/i }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
