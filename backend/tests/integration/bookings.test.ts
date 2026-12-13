import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import argon2 from 'argon2'
import { PrismaPg } from '@prisma/adapter-pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { PrismaClient } from '../../src/generated/prisma/client.ts'
import { createApp } from '../../src/app.ts'
import { resolveTestDatabaseUrl } from '../../src/config/database-url.ts'
import { createAuthRouter } from '../../src/modules/auth/auth.routes.ts'
import { createBookingsRouter } from '../../src/modules/bookings/bookings.routes.ts'
import { createEventsRouter } from '../../src/modules/events/events.routes.ts'

const testDatabaseUrl = resolveTestDatabaseUrl(process.env)
if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL must be configured for bookings integration tests')
}

const testDatabase = new URL(testDatabaseUrl)
if (
  testDatabase.hostname !== 'localhost' ||
  testDatabase.port !== '5433' ||
  testDatabase.pathname !== '/spot_lock_test'
) {
  throw new Error('Bookings integration tests must use the dedicated local test database')
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: testDatabaseUrl }),
})
const testJwtSecret = 'integration-test-secret-that-is-long-enough-for-jwt-signing'
const origin = 'http://localhost:5173'
const app = createApp({
  checkDatabase: async () => {},
  frontendOrigin: origin,
  authRouter: createAuthRouter({ prisma, jwtSecret: testJwtSecret, isProduction: false }),
  eventsRouter: createEventsRouter({ prisma, jwtSecret: testJwtSecret }),
  bookingsRouter: createBookingsRouter({ prisma, jwtSecret: testJwtSecret }),
})

const prefix = randomUUID().slice(0, 8)
const adminEmail = `book-admin-${prefix}@example.com`
const user1Email = `book-user1-${prefix}@example.com`
const user2Email = `book-user2-${prefix}@example.com`
let adminCookie = ''
let user1Cookie = ''
let user2Cookie = ''
const createdEventIds: string[] = []

beforeAll(async () => {
  const passwordHash = await argon2.hash('secure-password')
  await prisma.user.createMany({
    data: [
      { name: 'Book Admin', email: adminEmail, passwordHash, role: 'admin' },
      { name: 'Book User 1', email: user1Email, passwordHash, role: 'user' },
      { name: 'Book User 2', email: user2Email, passwordHash, role: 'user' },
    ],
  })

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .set('Origin', origin)
    .send({ email: adminEmail, password: 'secure-password' })
    .expect(200)
  adminCookie = adminLogin.headers['set-cookie']?.[0] ?? ''

  const u1Login = await request(app)
    .post('/api/auth/login')
    .set('Origin', origin)
    .send({ email: user1Email, password: 'secure-password' })
    .expect(200)
  user1Cookie = u1Login.headers['set-cookie']?.[0] ?? ''

  const u2Login = await request(app)
    .post('/api/auth/login')
    .set('Origin', origin)
    .send({ email: user2Email, password: 'secure-password' })
    .expect(200)
  user2Cookie = u2Login.headers['set-cookie']?.[0] ?? ''
})

afterAll(async () => {
  await prisma.booking.deleteMany({ where: { eventId: { in: createdEventIds } } })
  await prisma.event.deleteMany({ where: { id: { in: createdEventIds } } })
  await prisma.user.deleteMany({
    where: { email: { in: [adminEmail, user1Email, user2Email] } },
  })
  await prisma.$disconnect()
})

describe('bookings persistence, price snapshot, and validation rollback', () => {
  it('persists booking-time totalPrice snapshot and rolls back invalid attempts', async () => {
    const start = new Date(Date.now() + 7_200_000).toISOString()
    const end = new Date(Date.now() + 10_800_000).toISOString()
    const event = await prisma.event.create({
      data: {
        eventCode: `BK-${prefix}-SNAP`,
        name: 'Snapshot Concert',
        venue: 'Chennai Hall',
        category: 'Music',
        dateTime: new Date(start),
        endsAt: new Date(end),
        ticketPrice: 40000,
        totalSeats: 10,
        availableSeats: 10,
      },
    })
    createdEventIds.push(event.id)

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Origin', origin)
      .set('Cookie', user1Cookie)
      .send({ tickets: 2 })
      .expect(201)

    expect(bookRes.body.booking).toMatchObject({
      eventId: event.id,
      tickets: 2,
      totalPrice: 80000,
      status: 'confirmed',
    })

    // Admin updates ticketPrice; historical booking totalPrice must remain 80000
    await request(app)
      .put(`/api/events/${event.id}`)
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .send({
        eventCode: `BK-${prefix}-SNAP`,
        name: 'Snapshot Concert',
        venue: 'Chennai Hall',
        category: 'Music',
        dateTime: start,
        endsAt: end,
        ticketPrice: 99000,
      })
      .expect(200)

    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Cookie', user1Cookie)
      .expect(200)
    expect(myBookings.body.bookings[0]).toMatchObject({
      id: bookRes.body.booking.id,
      totalPrice: 80000,
      status: 'confirmed',
    })

    // Over-capacity booking fails with 409 and does not alter availableSeats
    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Origin', origin)
      .set('Cookie', user2Cookie)
      .send({ tickets: 9 })
      .expect(409, { error: 'Not enough seats available' })

    const afterFailed = await prisma.event.findUnique({ where: { id: event.id } })
    expect(afterFailed?.availableSeats).toBe(8)

    // Started event cannot be booked
    const startedEvent = await prisma.event.create({
      data: {
        eventCode: `BK-${prefix}-PAST`,
        name: 'Started Show',
        venue: 'Chennai Hall',
        category: 'Music',
        dateTime: new Date(Date.now() - 60_000),
        endsAt: new Date(Date.now() + 3_600_000),
        ticketPrice: 10000,
        totalSeats: 10,
        availableSeats: 10,
      },
    })
    createdEventIds.push(startedEvent.id)

    await request(app)
      .post(`/api/events/${startedEvent.id}/book`)
      .set('Origin', origin)
      .set('Cookie', user1Cookie)
      .send({ tickets: 1 })
      .expect(409, { error: 'Event has already started' })
  })
})

describe('concurrent bookings and atomic cancellation', () => {
  it('prevents overselling under concurrent booking requests', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: `BK-${prefix}-RACE`,
        name: 'Limited Show',
        venue: 'Hyderabad Dome',
        category: 'Music',
        dateTime: new Date(Date.now() + 7_200_000),
        endsAt: new Date(Date.now() + 10_800_000),
        ticketPrice: 50000,
        totalSeats: 5,
        availableSeats: 5,
      },
    })
    createdEventIds.push(event.id)

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Origin', origin)
          .set('Cookie', user1Cookie)
          .send({ tickets: 2 })
      )
    )

    const succeeded = results.filter(r => r.status === 201)
    const conflicted = results.filter(r => r.status === 409)

    expect(succeeded).toHaveLength(2)
    expect(conflicted).toHaveLength(3)

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } })
    expect(updatedEvent?.availableSeats).toBe(1)
  })

  it('enforces ownership and restores seats exactly once on concurrent cancellation', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: `BK-${prefix}-CANC`,
        name: 'Cancel Test Show',
        venue: 'Kolkata Hall',
        category: 'Theater',
        dateTime: new Date(Date.now() + 7_200_000),
        endsAt: new Date(Date.now() + 10_800_000),
        ticketPrice: 30000,
        totalSeats: 10,
        availableSeats: 10,
      },
    })
    createdEventIds.push(event.id)

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Origin', origin)
      .set('Cookie', user1Cookie)
      .send({ tickets: 3 })
      .expect(201)
    const bookingId = bookRes.body.booking.id

    // Non-owner cannot cancel
    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Origin', origin)
      .set('Cookie', user2Cookie)
      .expect(403, { error: 'Forbidden' })

    // Concurrent cancellations restore seats exactly once
    const cancelResults = await Promise.all(
      Array.from({ length: 3 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Origin', origin)
          .set('Cookie', user1Cookie)
      )
    )

    expect(cancelResults.filter(r => r.status === 200)).toHaveLength(1)
    expect(cancelResults.filter(r => r.status === 409)).toHaveLength(2)

    const afterCancelEvent = await prisma.event.findUnique({ where: { id: event.id } })
    expect(afterCancelEvent?.availableSeats).toBe(10)

    const afterCancelBooking = await prisma.booking.findUnique({ where: { id: bookingId } })
    expect(afterCancelBooking?.status).toBe('cancelled')
  })
})
