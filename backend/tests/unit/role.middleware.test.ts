import express from 'express'
import { describe, it } from 'vitest'
import request from 'supertest'
import type { AuthenticatedUser } from '../../src/middlewares/auth.middleware.ts'
import { requireRole } from '../../src/middlewares/role.middleware.ts'

function createTestApp(user?: AuthenticatedUser) {
  const app = express()
  app.use((req, _res, next) => {
    req.user = user
    next()
  })
  app.get('/admin', requireRole('admin'), (_req, res) => {
    res.status(200).json({ ok: true })
  })
  return app
}

describe('role authorization middleware', () => {
  it('rejects users without the required role with 403', async () => {
    const app = createTestApp({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })

    await request(app).get('/admin').expect(403, { error: 'Forbidden' })
  })

  it('allows users with the required role to proceed', async () => {
    const app = createTestApp({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })

    await request(app).get('/admin').expect(200, { ok: true })
  })
})
