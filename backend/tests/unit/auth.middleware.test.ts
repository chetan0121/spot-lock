import cookieParser from 'cookie-parser'
import express from 'express'
import jwt from 'jsonwebtoken'
import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import { createAuthMiddleware } from '../../src/middlewares/auth.middleware.ts'

const testJwtSecret = 'unit-test-secret-that-is-long-enough-for-jwt-signing'

function createTestApp(findUnique = vi.fn()) {
  const prisma = {
    user: { findUnique },
  } as unknown as PrismaClient

  const app = express()
  app.use(cookieParser())
  app.use(createAuthMiddleware({ prisma, jwtSecret: testJwtSecret }))
  app.get('/protected', (req, res) => {
    res.status(200).json({ user: (req as { user?: unknown }).user ?? null })
  })

  return { app, findUnique }
}

describe('authentication middleware', () => {
  it('rejects requests missing the access_token cookie with 401', async () => {
    const findUnique = vi.fn()
    const { app } = createTestApp(findUnique)

    await request(app).get('/protected').expect(401, { error: 'Authentication required' })

    expect(findUnique).not.toHaveBeenCalled()
  })

  it('rejects requests with an invalid or expired access_token with 401', async () => {
    const findUnique = vi.fn()
    const { app } = createTestApp(findUnique)

    await request(app)
      .get('/protected')
      .set('Cookie', 'access_token=not-a-valid-jwt')
      .expect(401, { error: 'Invalid or expired token' })

    expect(findUnique).not.toHaveBeenCalled()
  })

  it('loads the authenticated user from the database and attaches it to req.user', async () => {
    const user = {
      id: 'user-123',
      name: 'Test User',
      email: 'user@example.com',
      role: 'user',
    }
    const findUnique = vi.fn().mockResolvedValue(user)
    const { app } = createTestApp(findUnique)
    const token = jwt.sign({ sub: user.id }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get('/protected')
      .set('Cookie', `access_token=${token}`)
      .expect(200, { user })

    expect(findUnique).toHaveBeenCalledWith({
      where: { id: user.id },
      select: { id: true, name: true, email: true, role: true },
    })
  })

  it('rejects requests with 401 when the token user no longer exists', async () => {
    const findUnique = vi.fn().mockResolvedValue(null)
    const { app } = createTestApp(findUnique)
    const token = jwt.sign({ sub: 'missing-user' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get('/protected')
      .set('Cookie', `access_token=${token}`)
      .expect(401, { error: 'Invalid or expired token' })
  })
})
