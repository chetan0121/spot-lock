import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app.ts'

describe('health endpoint', () => {
  it('reports the API and database as healthy when the database check succeeds', async () => {
    const checkDatabase = vi.fn().mockResolvedValue(undefined)

    await request(createApp({ checkDatabase })).get('/health').expect(200, {
      status: 'ok',
      database: 'connected',
    })

    expect(checkDatabase).toHaveBeenCalledOnce()
  })

  it('reports the database as unavailable without exposing the error', async () => {
    const checkDatabase = vi.fn().mockRejectedValue(new Error('database unavailable'))

    await request(createApp({ checkDatabase })).get('/health').expect(503, {
      status: 'error',
      database: 'disconnected',
    })
  })
})
