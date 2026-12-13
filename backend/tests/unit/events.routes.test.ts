import cookieParser from 'cookie-parser'
import express, { type ErrorRequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import { createEventsRouter } from '../../src/modules/events/events.routes.ts'

const testJwtSecret = 'unit-test-secret-that-is-long-enough-for-jwt-signing'

function createTestApp(overrides?: {
  findUser?: ReturnType<typeof vi.fn>
  createEvent?: ReturnType<typeof vi.fn>
}) {
  const findUser = overrides?.findUser ?? vi.fn()
  const createEvent = overrides?.createEvent ?? vi.fn()
  const prisma = {
    user: { findUnique: findUser },
    event: { create: createEvent },
  } as unknown as PrismaClient

  const app = express()
  const forwardedErrors: unknown[] = []

  app.use(express.json())
  app.use(cookieParser())
  app.use('/api/events', createEventsRouter({ prisma, jwtSecret: testJwtSecret }))
  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    forwardedErrors.push(error)
    void _next
    res.status(500).json({ error: 'Internal server error' })
  }
  app.use(errorHandler)

  return { app, findUser, createEvent, forwardedErrors }
}

describe('POST /api/events', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const createEvent = vi.fn()
    const { app } = createTestApp({ createEvent })

    await request(app)
      .post('/api/events')
      .send({})
      .expect(401, { error: 'Authentication required' })

    expect(createEvent).not.toHaveBeenCalled()
  })

  it('rejects non-admin users with 403', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const createEvent = vi.fn()
    const { app } = createTestApp({ findUser, createEvent })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events')
      .set('Cookie', `access_token=${token}`)
      .send({})
      .expect(403, { error: 'Forbidden' })

    expect(createEvent).not.toHaveBeenCalled()
  })
})
