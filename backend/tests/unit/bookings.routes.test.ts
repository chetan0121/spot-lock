import cookieParser from 'cookie-parser'
import express, { type ErrorRequestHandler } from 'express'
import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import { createBookingsRouter } from '../../src/modules/bookings/bookings.routes.ts'

const testJwtSecret = 'unit-test-secret-that-is-long-enough-for-jwt-signing'

function createTestApp(overrides?: {
  findUser?: ReturnType<typeof vi.fn>
  findManyBookings?: ReturnType<typeof vi.fn>
  transaction?: ReturnType<typeof vi.fn>
}) {
  const findUser = overrides?.findUser ?? vi.fn()
  const findManyBookings = overrides?.findManyBookings ?? vi.fn()
  const transaction = overrides?.transaction ?? vi.fn()
  const prisma = {
    user: { findUnique: findUser },
    booking: { findMany: findManyBookings },
    $transaction: transaction,
  } as unknown as PrismaClient

  const app = express()
  const forwardedErrors: unknown[] = []

  app.use(express.json())
  app.use(cookieParser())
  app.use('/api/bookings', createBookingsRouter({ prisma, jwtSecret: testJwtSecret }))
  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    forwardedErrors.push(error)
    void _next
    res.status(500).json({ error: 'Internal server error' })
  }
  app.use(errorHandler)

  return { app, findUser, findManyBookings, transaction, forwardedErrors }
}

describe('GET /api/bookings/me', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const findManyBookings = vi.fn()
    const { app } = createTestApp({ findManyBookings })

    await request(app).get('/api/bookings/me').expect(401, { error: 'Authentication required' })

    expect(findManyBookings).not.toHaveBeenCalled()
  })
})
