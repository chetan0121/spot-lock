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
  findManyEvents?: ReturnType<typeof vi.fn>
  updateEvent?: ReturnType<typeof vi.fn>
  deleteEvent?: ReturnType<typeof vi.fn>
  countBookings?: ReturnType<typeof vi.fn>
  transaction?: ReturnType<typeof vi.fn>
}) {
  const findUser = overrides?.findUser ?? vi.fn()
  const createEvent = overrides?.createEvent ?? vi.fn()
  const findManyEvents = overrides?.findManyEvents ?? vi.fn()
  const updateEvent = overrides?.updateEvent ?? vi.fn()
  const deleteEvent = overrides?.deleteEvent ?? vi.fn()
  const countBookings = overrides?.countBookings ?? vi.fn().mockResolvedValue(0)
  const transaction = overrides?.transaction ?? vi.fn()
  const prisma = {
    user: { findUnique: findUser },
    event: {
      create: createEvent,
      findMany: findManyEvents,
      update: updateEvent,
      delete: deleteEvent,
    },
    booking: {
      count: countBookings,
    },
    $transaction: transaction,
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

  return {
    app,
    findUser,
    createEvent,
    findManyEvents,
    updateEvent,
    deleteEvent,
    countBookings,
    transaction,
    forwardedErrors,
  }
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

  it('rejects invalid event payloads with 400 before persistence', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const createEvent = vi.fn()
    const { app } = createTestApp({ findUser, createEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: 'EVT-001',
        name: 'Tech Conf',
        venue: 'Auditorium',
        category: 'Conference',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T17:00:00+05:30',
        ticketPrice: 50000,
        totalSeats: 100,
      })
      .expect(400, { error: 'Invalid event details' })

    expect(createEvent).not.toHaveBeenCalled()
  })

  it('rejects an unsupported event category with 400', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const createEvent = vi.fn()
    const { app } = createTestApp({ findUser, createEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: 'EVT-BAD-CAT',
        name: 'Bad Category Event',
        venue: 'Hall A',
        category: 'UnsupportedCategory',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T20:00:00+05:30',
        ticketPrice: 50000,
        totalSeats: 100,
      })
      .expect(400, { error: 'Invalid event details' })

    expect(createEvent).not.toHaveBeenCalled()
  })

  it('rejects ticketPrice above 10,000,000 paise or totalSeats above 10,000,000 with 400', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const createEvent = vi.fn()
    const { app } = createTestApp({ findUser, createEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: 'EVT-MAX-PRICE',
        name: 'Expensive Event',
        venue: 'Hall A',
        category: 'Concert',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T20:00:00+05:30',
        ticketPrice: 10_000_001,
        totalSeats: 100,
      })
      .expect(400, { error: 'Invalid event details' })

    await request(app)
      .post('/api/events')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: 'EVT-MAX-SEATS',
        name: 'Huge Event',
        venue: 'Stadium',
        category: 'Sports',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T20:00:00+05:30',
        ticketPrice: 50000,
        totalSeats: 10_000_001,
      })
      .expect(400, { error: 'Invalid event details' })

    expect(createEvent).not.toHaveBeenCalled()
  })

  it('rejects creating an event with a past or current dateTime with 400', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const createEvent = vi.fn()
    const { app } = createTestApp({ findUser, createEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })
    const pastStart = new Date(Date.now() - 60_000).toISOString()
    const futureEnd = new Date(Date.now() + 3_600_000).toISOString()

    await request(app)
      .post('/api/events')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: 'EVT-PAST',
        name: 'Past Event',
        venue: 'Hall A',
        category: 'Concert',
        dateTime: pastStart,
        endsAt: futureEnd,
        ticketPrice: 50000,
        totalSeats: 100,
      })
      .expect(400, { error: 'Invalid event details' })

    expect(createEvent).not.toHaveBeenCalled()
  })

  it('creates an event with availableSeats equal to totalSeats and returns 201', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const createdEvent = {
      id: 'event-1',
      eventCode: 'EVT-001',
      name: 'Tech Conf',
      venue: 'Auditorium',
      category: 'Conference',
      dateTime: '2026-12-20T12:30:00.000Z',
      endsAt: '2026-12-20T14:30:00.000Z',
      ticketPrice: 50000,
      totalSeats: 100,
      availableSeats: 100,
    }
    const createEvent = vi.fn().mockResolvedValue(createdEvent)
    const { app } = createTestApp({ findUser, createEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: ' EVT-001 ',
        name: ' Tech Conf ',
        venue: ' Auditorium ',
        category: ' Conference ',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T20:00:00+05:30',
        ticketPrice: 50000,
        totalSeats: 100,
      })
      .expect(201, { event: createdEvent })

    expect(createEvent).toHaveBeenCalledWith({
      data: {
        eventCode: 'EVT-001',
        name: 'Tech Conf',
        venue: 'Auditorium',
        category: 'Conference',
        dateTime: new Date('2026-12-20T18:00:00+05:30'),
        endsAt: new Date('2026-12-20T20:00:00+05:30'),
        ticketPrice: 50000,
        totalSeats: 100,
        availableSeats: 100,
      },
    })
  })

  it('maps a duplicate eventCode conflict to a 409 response', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const duplicateError = Object.assign(new Error('duplicate eventCode'), { code: 'P2002' })
    const createEvent = vi.fn().mockRejectedValue(duplicateError)
    const { app, forwardedErrors } = createTestApp({ findUser, createEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: 'EVT-001',
        name: 'Tech Conf',
        venue: 'Auditorium',
        category: 'Conference',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T20:00:00+05:30',
        ticketPrice: 50000,
        totalSeats: 100,
      })
      .expect(409, { error: 'An event with this code already exists' })

    expect(forwardedErrors).toHaveLength(0)
  })
})

describe('GET /api/events', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const findManyEvents = vi.fn()
    const { app } = createTestApp({ findManyEvents })

    await request(app).get('/api/events').expect(401, { error: 'Authentication required' })

    expect(findManyEvents).not.toHaveBeenCalled()
  })

  it('lists upcoming events ordered by dateTime ascending', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const events = [{ id: 'event-1', name: 'Upcoming Show' }]
    const findManyEvents = vi.fn().mockResolvedValue(events)
    const { app } = createTestApp({ findUser, findManyEvents })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get('/api/events')
      .set('Cookie', `access_token=${token}`)
      .expect(200, { events })

    expect(findManyEvents).toHaveBeenCalledWith({
      where: { dateTime: { gt: expect.any(Date) } },
      orderBy: { dateTime: 'asc' },
    })
  })
})

describe('GET /api/events/search', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const findManyEvents = vi.fn()
    const { app } = createTestApp({ findManyEvents })

    await request(app)
      .get('/api/events/search')
      .expect(401, { error: 'Authentication required' })

    expect(findManyEvents).not.toHaveBeenCalled()
  })

  it('rejects invalid search query parameters with 400', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const findManyEvents = vi.fn()
    const { app } = createTestApp({ findUser, findManyEvents })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get('/api/events/search?minPrice=5000&maxPrice=1000')
      .set('Cookie', `access_token=${token}`)
      .expect(400, { error: 'Invalid search filters' })

    expect(findManyEvents).not.toHaveBeenCalled()
  })

  it('rejects search price filters above 10,000,000 paise with 400', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const findManyEvents = vi.fn()
    const { app } = createTestApp({ findUser, findManyEvents })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get('/api/events/search?minPrice=10000001')
      .set('Cookie', `access_token=${token}`)
      .expect(400, { error: 'Invalid search filters' })

    await request(app)
      .get('/api/events/search?maxPrice=3000000000')
      .set('Cookie', `access_token=${token}`)
      .expect(400, { error: 'Invalid search filters' })

    expect(findManyEvents).not.toHaveBeenCalled()
  })

  it('combines name, venue, category, date range, and price range filters with AND', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const events = [{ id: 'event-1', name: 'Rock Night' }]
    const findManyEvents = vi.fn().mockResolvedValue(events)
    const { app } = createTestApp({ findUser, findManyEvents })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get(
        '/api/events/search?name=Rock&venue=Arena&category=Music&startDate=2026-12-01T00:00:00%2B05:30&endDate=2026-12-31T23:59:59%2B05:30&minPrice=10000&maxPrice=50000'
      )
      .set('Cookie', `access_token=${token}`)
      .expect(200, { events })

    expect(findManyEvents).toHaveBeenCalledWith({
      where: {
        name: { contains: 'Rock', mode: 'insensitive' },
        venue: { contains: 'Arena', mode: 'insensitive' },
        category: { equals: 'Music', mode: 'insensitive' },
        dateTime: {
          gte: new Date('2026-12-01T00:00:00+05:30'),
          lte: new Date('2026-12-31T23:59:59+05:30'),
        },
        ticketPrice: {
          gte: 10000,
          lte: 50000,
        },
      },
      orderBy: { dateTime: 'asc' },
    })
  })

  it('combines multi-select status filters with OR alongside other AND criteria', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const events = [{ id: 'event-1', name: 'Rock Night' }]
    const findManyEvents = vi.fn().mockResolvedValue(events)
    const { app } = createTestApp({ findUser, findManyEvents })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get(
        '/api/events/search?name=Rock&status=Available&status=Started&status=Ended&status=Full'
      )
      .set('Cookie', `access_token=${token}`)
      .expect(200, { events })

    expect(findManyEvents).toHaveBeenCalledWith({
      where: {
        name: { contains: 'Rock', mode: 'insensitive' },
        OR: [
          { dateTime: { gt: expect.any(Date) }, availableSeats: { gt: 0 } },
          { dateTime: { lte: expect.any(Date) }, endsAt: { gt: expect.any(Date) } },
          { endsAt: { lte: expect.any(Date) } },
          { dateTime: { gt: expect.any(Date) }, availableSeats: 0 },
        ],
      },
      orderBy: { dateTime: 'asc' },
    })
  })

  it('supports a single status string and one-sided date/price bounds', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const findManyEvents = vi.fn().mockResolvedValue([])
    const { app } = createTestApp({ findUser, findManyEvents })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get('/api/events/search?startDate=2026-12-01T00:00:00Z&minPrice=1000&status=Available')
      .set('Cookie', `access_token=${token}`)
      .expect(200, { events: [] })

    expect(findManyEvents).toHaveBeenCalledWith({
      where: {
        dateTime: { gte: new Date('2026-12-01T00:00:00Z') },
        ticketPrice: { gte: 1000 },
        OR: [{ dateTime: { gt: expect.any(Date) }, availableSeats: { gt: 0 } }],
      },
      orderBy: { dateTime: 'asc' },
    })
  })

  it('normalizes case-insensitive category search filter to canonical category', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const findManyEvents = vi.fn().mockResolvedValue([])
    const { app } = createTestApp({ findUser, findManyEvents })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .get('/api/events/search?category=music')
      .set('Cookie', `access_token=${token}`)
      .expect(200, { events: [] })

    expect(findManyEvents).toHaveBeenCalledWith({
      where: {
        category: { equals: 'Music', mode: 'insensitive' },
      },
      orderBy: { dateTime: 'asc' },
    })
  })
})

describe('PUT /api/events/:id', () => {
  it('rejects non-admin users with 403', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const updateEvent = vi.fn()
    const { app } = createTestApp({ findUser, updateEvent })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .put('/api/events/11111111-1111-4111-8111-111111111111')
      .set('Cookie', `access_token=${token}`)
      .send({})
      .expect(403, { error: 'Forbidden' })

    expect(updateEvent).not.toHaveBeenCalled()
  })

  it('rejects invalid event id or body with 400 before persistence', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const updateEvent = vi.fn()
    const { app } = createTestApp({ findUser, updateEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .put('/api/events/not-a-uuid')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: 'EVT-001',
        name: 'Tech Conf',
        venue: 'Auditorium',
        category: 'Conference',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T20:00:00+05:30',
        ticketPrice: 50000,
      })
      .expect(400, { error: 'Invalid event details' })

    expect(updateEvent).not.toHaveBeenCalled()
  })

  it('updates event details without modifying seat counts and returns 200', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const updatedEvent = {
      id: eventId,
      eventCode: 'EVT-001',
      name: 'Updated Conf',
      venue: 'Main Hall',
      category: 'Conference',
      dateTime: '2026-12-20T12:30:00.000Z',
      endsAt: '2026-12-20T14:30:00.000Z',
      ticketPrice: 60000,
      totalSeats: 100,
      availableSeats: 80,
    }
    const updateEvent = vi.fn().mockResolvedValue(updatedEvent)
    const { app } = createTestApp({ findUser, updateEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .put(`/api/events/${eventId}`)
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: ' EVT-001 ',
        name: ' Updated Conf ',
        venue: ' Main Hall ',
        category: ' Conference ',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T20:00:00+05:30',
        ticketPrice: 60000,
        totalSeats: 999,
        availableSeats: 999,
      })
      .expect(200, { event: updatedEvent })

    expect(updateEvent).toHaveBeenCalledWith({
      where: { id: eventId },
      data: {
        eventCode: 'EVT-001',
        name: 'Updated Conf',
        venue: 'Main Hall',
        category: 'Conference',
        dateTime: new Date('2026-12-20T18:00:00+05:30'),
        endsAt: new Date('2026-12-20T20:00:00+05:30'),
        ticketPrice: 60000,
      },
    })
  })

  it('returns 404 when updating a non-existent event', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const notFoundError = Object.assign(new Error('not found'), { code: 'P2025' })
    const updateEvent = vi.fn().mockRejectedValue(notFoundError)
    const { app, forwardedErrors } = createTestApp({ findUser, updateEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .put('/api/events/11111111-1111-4111-8111-111111111111')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: 'EVT-001',
        name: 'Updated Conf',
        venue: 'Main Hall',
        category: 'Conference',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T20:00:00+05:30',
        ticketPrice: 60000,
      })
      .expect(404, { error: 'Event not found' })

    expect(forwardedErrors).toHaveLength(0)
  })

  it('returns 409 when updating an event to another existing eventCode', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const duplicateError = Object.assign(new Error('duplicate eventCode'), { code: 'P2002' })
    const updateEvent = vi.fn().mockRejectedValue(duplicateError)
    const { app, forwardedErrors } = createTestApp({ findUser, updateEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .put('/api/events/11111111-1111-4111-8111-111111111111')
      .set('Cookie', `access_token=${token}`)
      .send({
        eventCode: 'EVT-002',
        name: 'Updated Conf',
        venue: 'Main Hall',
        category: 'Conference',
        dateTime: '2026-12-20T18:00:00+05:30',
        endsAt: '2026-12-20T20:00:00+05:30',
        ticketPrice: 60000,
      })
      .expect(409, { error: 'An event with this code already exists' })

    expect(forwardedErrors).toHaveLength(0)
  })
})

describe('DELETE /api/events/:id', () => {
  it('deletes an existing event for admin and returns 200', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const deleteEvent = vi.fn().mockResolvedValue({ id: eventId })
    const { app } = createTestApp({ findUser, deleteEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Cookie', `access_token=${token}`)
      .expect(200, { message: 'Event deleted' })

    expect(deleteEvent).toHaveBeenCalledWith({ where: { id: eventId } })
  })

  it('returns 404 when deleting a non-existent event', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const notFoundError = Object.assign(new Error('not found'), { code: 'P2025' })
    const deleteEvent = vi.fn().mockRejectedValue(notFoundError)
    const { app, forwardedErrors } = createTestApp({ findUser, deleteEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .delete('/api/events/11111111-1111-4111-8111-111111111111')
      .set('Cookie', `access_token=${token}`)
      .expect(404, { error: 'Event not found' })

    expect(forwardedErrors).toHaveLength(0)
  })

  it('rejects deletion with 409 when bookings exist for the event', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const countBookings = vi.fn().mockResolvedValue(1)
    const deleteEvent = vi.fn()
    const { app } = createTestApp({ findUser, countBookings, deleteEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Cookie', `access_token=${token}`)
      .expect(409, { error: 'Cannot delete an event with existing bookings' })

    expect(countBookings).toHaveBeenCalledWith({ where: { eventId } })
    expect(deleteEvent).not.toHaveBeenCalled()
  })

  it('returns 409 when a concurrent booking causes a foreign-key conflict on delete', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const countBookings = vi.fn().mockResolvedValue(0)
    const fkError = Object.assign(new Error('foreign key constraint'), { code: 'P2003' })
    const deleteEvent = vi.fn().mockRejectedValue(fkError)
    const { app, forwardedErrors } = createTestApp({ findUser, countBookings, deleteEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Cookie', `access_token=${token}`)
      .expect(409, { error: 'Cannot delete an event with existing bookings' })

    expect(forwardedErrors).toHaveLength(0)
  })
})

describe('POST /api/events/:id/add-seats', () => {
  it('rejects non-positive seat counts with 400 before persistence', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const updateEvent = vi.fn()
    const { app } = createTestApp({ findUser, updateEvent })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events/11111111-1111-4111-8111-111111111111/add-seats')
      .set('Cookie', `access_token=${token}`)
      .send({ seats: 0 })
      .expect(400, { error: 'Invalid seat count' })

    expect(updateEvent).not.toHaveBeenCalled()
  })

  it('rejects adding more than 10,000,000 seats in one request with 400', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const transaction = vi.fn()
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events/11111111-1111-4111-8111-111111111111/add-seats')
      .set('Cookie', `access_token=${token}`)
      .send({ seats: 10_000_001 })
      .expect(400, { error: 'Invalid seat count' })

    expect(transaction).not.toHaveBeenCalled()
  })

  it('atomically increments totalSeats and availableSeats and returns 200', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const updatedEvent = { id: eventId, totalSeats: 125, availableSeats: 105 }
    const updateMany = vi.fn().mockResolvedValue({ count: 1 })
    const tx = {
      event: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({ id: eventId, totalSeats: 100 })
          .mockResolvedValueOnce(updatedEvent),
        updateMany,
      },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Cookie', `access_token=${token}`)
      .send({ seats: 25 })
      .expect(200, { event: updatedEvent })

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: eventId,
        totalSeats: { lte: 10_000_000 - 25 },
      },
      data: {
        totalSeats: { increment: 25 },
        availableSeats: { increment: 25 },
      },
    })
  })

  it('returns 404 when adding seats to a non-existent event', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const tx = {
      event: {
        findUnique: vi.fn().mockResolvedValue(null),
        updateMany: vi.fn(),
      },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app, forwardedErrors } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events/11111111-1111-4111-8111-111111111111/add-seats')
      .set('Cookie', `access_token=${token}`)
      .send({ seats: 10 })
      .expect(404, { error: 'Event not found' })

    expect(forwardedErrors).toHaveLength(0)
  })

  it('rejects add-seats with 409 Conflict when totalSeats would exceed 10,000,000', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const updateMany = vi.fn().mockResolvedValue({ count: 0 })
    const tx = {
      event: {
        findUnique: vi.fn().mockResolvedValue({ id: eventId, totalSeats: 9_999_990 }),
        updateMany,
      },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'admin-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Cookie', `access_token=${token}`)
      .send({ seats: 20 })
      .expect(409, { error: 'Total seats cannot exceed 10,000,000' })
  })
})

describe('POST /api/events/:id/book', () => {
  it('rejects non-positive ticket quantities with 400 before transaction', async () => {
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
      .post('/api/events/11111111-1111-4111-8111-111111111111/book')
      .set('Cookie', `access_token=${token}`)
      .send({ tickets: 0 })
      .expect(400, { error: 'Invalid booking details' })

    expect(transaction).not.toHaveBeenCalled()
  })

  it('allows booking more than 200 tickets when total price is within 2,000,000,000 paise', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const booking = {
      id: 'booking-250',
      userId: 'user-1',
      eventId,
      tickets: 250,
      totalPrice: 250_000,
      status: 'confirmed',
    }
    const updateMany = vi.fn().mockResolvedValue({ count: 1 })
    const createBooking = vi.fn().mockResolvedValue(booking)
    const tx = {
      event: {
        findUnique: vi.fn().mockResolvedValue({
          id: eventId,
          dateTime: new Date(Date.now() + 3_600_000),
          ticketPrice: 1000,
          availableSeats: 500,
        }),
        updateMany,
      },
      booking: { create: createBooking },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', `access_token=${token}`)
      .send({ tickets: 250 })
      .expect(201, { booking })
  })

  it('rejects booking when total price exceeds 2,000,000,000 paise with 409', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const updateMany = vi.fn()
    const createBooking = vi.fn()
    const tx = {
      event: {
        findUnique: vi.fn().mockResolvedValue({
          id: eventId,
          dateTime: new Date(Date.now() + 3_600_000),
          ticketPrice: 10_000_000,
          availableSeats: 500,
        }),
        updateMany,
      },
      booking: { create: createBooking },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', `access_token=${token}`)
      .send({ tickets: 201 })
      .expect(409, { error: 'Booking total exceeds maximum allowed amount' })

    expect(updateMany).not.toHaveBeenCalled()
    expect(createBooking).not.toHaveBeenCalled()
  })

  it('returns 404 when booking a non-existent event', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const tx = {
      event: { findUnique: vi.fn().mockResolvedValue(null) },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events/11111111-1111-4111-8111-111111111111/book')
      .set('Cookie', `access_token=${token}`)
      .send({ tickets: 2 })
      .expect(404, { error: 'Event not found' })
  })

  it('rejects booking an already-started event with 409 Conflict', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const updateMany = vi.fn()
    const createBooking = vi.fn()
    const tx = {
      event: {
        findUnique: vi.fn().mockResolvedValue({
          id: '11111111-1111-4111-8111-111111111111',
          dateTime: new Date(Date.now() - 60_000),
          ticketPrice: 50000,
          availableSeats: 10,
        }),
        updateMany,
      },
      booking: { create: createBooking },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post('/api/events/11111111-1111-4111-8111-111111111111/book')
      .set('Cookie', `access_token=${token}`)
      .send({ tickets: 2 })
      .expect(409, { error: 'Event has already started' })

    expect(updateMany).not.toHaveBeenCalled()
    expect(createBooking).not.toHaveBeenCalled()
  })

  it('rejects booking with 409 Conflict when conditional seat update affects 0 rows', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const updateMany = vi.fn().mockResolvedValue({ count: 0 })
    const createBooking = vi.fn()
    const tx = {
      event: {
        findUnique: vi.fn().mockResolvedValue({
          id: eventId,
          dateTime: new Date(Date.now() + 3_600_000),
          ticketPrice: 50000,
          availableSeats: 2,
        }),
        updateMany,
      },
      booking: { create: createBooking },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', `access_token=${token}`)
      .send({ tickets: 5 })
      .expect(409, { error: 'Not enough seats available' })

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: eventId,
        dateTime: { gt: expect.any(Date) },
        availableSeats: { gte: 5 },
      },
      data: { availableSeats: { decrement: 5 } },
    })
    expect(createBooking).not.toHaveBeenCalled()
  })

  it('creates a confirmed booking with booking-time totalPrice snapshot and returns 201', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user',
    })
    const eventId = '11111111-1111-4111-8111-111111111111'
    const booking = {
      id: 'booking-1',
      userId: 'user-1',
      eventId,
      tickets: 3,
      totalPrice: 75000,
      status: 'confirmed',
    }
    const updateMany = vi.fn().mockResolvedValue({ count: 1 })
    const createBooking = vi.fn().mockResolvedValue(booking)
    const tx = {
      event: {
        findUnique: vi.fn().mockResolvedValue({
          id: eventId,
          dateTime: new Date(Date.now() + 3_600_000),
          ticketPrice: 25000,
          availableSeats: 10,
        }),
        updateMany,
      },
      booking: { create: createBooking },
    }
    const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    const { app } = createTestApp({ findUser, transaction })
    const token = jwt.sign({ sub: 'user-1' }, testJwtSecret, { expiresIn: '24h' })

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', `access_token=${token}`)
      .send({ tickets: 3 })
      .expect(201, { booking })

    expect(createBooking).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        eventId,
        tickets: 3,
        totalPrice: 75000,
        status: 'confirmed',
      },
    })
  })
})
