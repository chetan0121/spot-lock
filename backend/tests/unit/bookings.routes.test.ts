import cookieParser from 'cookie-parser'
import express, { type ErrorRequestHandler } from 'express'
import jwt from 'jsonwebtoken'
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

  it('returns the authenticated user bookings with event details', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const bookings = [{ id: 'booking-1', tickets: 2, totalPrice: 50000, status: 'confirmed' }]
    const findManyBookings = vi.fn().mockResolvedValue(bookings)
    const { app } = createTestApp({ findUser, findManyBookings })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get('/api/bookings/me')
      .set('Cookie', `access_token=${token}`)
      .expect(200, { bookings })

    expect(findManyBookings).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      include: {
        event: {
          select: {
            id: true,
            eventCode: true,
            name: true,
            venue: true,
            category: true,
            dateTime: true,
            endsAt: true,
            ticketPrice: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  })
})

describe('POST /api/bookings/:id/cancel', () => {
  it('rejects malformed booking ids with 400 before transaction', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const transaction = vi.fn()
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/bookings/not-a-uuid/cancel')
      .set('Cookie', `access_token=${token}`)
      .expect(400, { error: 'Invalid booking id' })

    expect(transaction).not.toHaveBeenCalled()
  })

  it('returns 404 when cancelling a non-existent booking', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const tx = {
      booking: { findUnique: vi.fn().mockResolvedValue(null) },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/bookings/11111111-1111-4111-8111-111111111111/cancel')
      .set('Cookie', `access_token=${token}`)
      .expect(404, { error: 'Booking not found' })
  })

  it('rejects cancelling another user booking with 403 Forbidden', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const updateMany = vi.fn()
    const tx = {
      booking: {
        findUnique: vi.fn().mockResolvedValue({
          id: '11111111-1111-4111-8111-111111111111',
          userId: 'other-user',
          eventId: 'event-1',
          tickets: 2,
          status: 'confirmed',
          event: { dateTime: new Date(Date.now() + 3_600_000) },
        }),
        updateMany,
      },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/bookings/11111111-1111-4111-8111-111111111111/cancel')
      .set('Cookie', `access_token=${token}`)
      .expect(403, { error: 'Forbidden' })

    expect(updateMany).not.toHaveBeenCalled()
  })

  it('rejects cancelling an already-cancelled booking with 409 Conflict', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const updateMany = vi.fn()
    const tx = {
      booking: {
        findUnique: vi.fn().mockResolvedValue({
          id: '11111111-1111-4111-8111-111111111111',
          userId: 'user-1',
          eventId: 'event-1',
          tickets: 2,
          status: 'cancelled',
          event: { dateTime: new Date(Date.now() + 3_600_000) },
        }),
        updateMany,
      },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/bookings/11111111-1111-4111-8111-111111111111/cancel')
      .set('Cookie', `access_token=${token}`)
      .expect(409, { error: 'Booking is already cancelled' })

    expect(updateMany).not.toHaveBeenCalled()
  })

  it('rejects cancelling after the event has started with 409 Conflict', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const updateMany = vi.fn()
    const tx = {
      booking: {
        findUnique: vi.fn().mockResolvedValue({
          id: '11111111-1111-4111-8111-111111111111',
          userId: 'user-1',
          eventId: 'event-1',
          tickets: 2,
          status: 'confirmed',
          event: { dateTime: new Date(Date.now() - 60_000) },
        }),
        updateMany,
      },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/bookings/11111111-1111-4111-8111-111111111111/cancel')
      .set('Cookie', `access_token=${token}`)
      .expect(409, { error: 'Event has already started' })

    expect(updateMany).not.toHaveBeenCalled()
  })

  it('conditionally cancels a confirmed booking and restores event seats once', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const bookingId = '11111111-1111-4111-8111-111111111111'
    const eventId = '22222222-2222-4222-8222-222222222222'
    const existingBooking = {
      id: bookingId,
      userId: 'user-1',
      eventId,
      tickets: 3,
      totalPrice: 75000,
      status: 'confirmed',
      event: { dateTime: new Date(Date.now() + 3_600_000) },
    }
    const updateMany = vi.fn().mockResolvedValue({ count: 1 })
    const updateEvent = vi.fn().mockResolvedValue({ id: eventId, availableSeats: 13 })
    const tx = {
      booking: {
        findUnique: vi.fn().mockResolvedValue(existingBooking),
        updateMany,
      },
      event: { update: updateEvent },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    const response = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Cookie', `access_token=${token}`)
      .expect(200)

    expect(response.body.booking).toMatchObject({
      id: bookingId,
      status: 'cancelled',
      tickets: 3,
    })
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: bookingId, userId: 'user-1', status: 'confirmed' },
      data: { status: 'cancelled' },
    })
    expect(updateEvent).toHaveBeenCalledWith({
      where: { id: eventId },
      data: { availableSeats: { increment: 3 } },
    })
  })
})
