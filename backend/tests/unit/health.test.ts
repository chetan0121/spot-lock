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
})
