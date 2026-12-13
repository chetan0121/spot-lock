import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import argon2 from 'argon2'
import { PrismaPg } from '@prisma/adapter-pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { PrismaClient } from '../../src/generated/prisma/client.ts'
import { createApp } from '../../src/app.ts'
import { createAuthRouter } from '../../src/modules/auth/auth.routes.ts'
import { createEventsRouter } from '../../src/modules/events/events.routes.ts'

const testDatabaseUrl = process.env.TEST_DATABASE_URL
if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL must be configured for events integration tests')
}

const testDatabase = new URL(testDatabaseUrl)
if (
  testDatabase.hostname !== 'localhost' ||
  testDatabase.port !== '5433' ||
  testDatabase.pathname !== '/spot_lock_test'
) {
  throw new Error('Events integration tests must use the dedicated local test database')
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
})

const prefix = randomUUID().slice(0, 8)
const adminEmail = `events-admin-${prefix}@example.com`
const userEmail = `events-user-${prefix}@example.com`
let adminCookie = ''
let userCookie = ''
let userId = ''
const createdEventIds: string[] = []

beforeAll(async () => {
  const passwordHash = await argon2.hash('secure-password')
  const admin = await prisma.user.create({
    data: { name: 'Events Admin', email: adminEmail, passwordHash, role: 'admin' },
  })
  const user = await prisma.user.create({
    data: { name: 'Events User', email: userEmail, passwordHash, role: 'user' },
  })
  userId = user.id
  void admin

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .set('Origin', origin)
    .send({ email: adminEmail, password: 'secure-password' })
    .expect(200)
  adminCookie = adminLogin.headers['set-cookie']?.[0] ?? ''

  const userLogin = await request(app)
    .post('/api/auth/login')
    .set('Origin', origin)
    .send({ email: userEmail, password: 'secure-password' })
    .expect(200)
  userCookie = userLogin.headers['set-cookie']?.[0] ?? ''
})

afterAll(async () => {
  await prisma.booking.deleteMany({ where: { eventId: { in: createdEventIds } } })
  await prisma.event.deleteMany({ where: { id: { in: createdEventIds } } })
  await prisma.user.deleteMany({ where: { email: { in: [adminEmail, userEmail] } } })
  await prisma.$disconnect()
})

describe('events persistence and unique constraints', () => {
  it('creates an event, rejects duplicate eventCode, and protects seat counts on PUT', async () => {
    const code1 = `EVT-${prefix}-1`
    const code2 = `EVT-${prefix}-2`

    const create1 = await request(app)
      .post('/api/events')
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .send({
        eventCode: code1,
        name: 'Jazz Night',
        venue: 'Mumbai Arena',
        category: 'Music',
        dateTime: new Date(Date.now() + 7_200_000).toISOString(),
        endsAt: new Date(Date.now() + 10_800_000).toISOString(),
        ticketPrice: 150000,
        totalSeats: 50,
      })
      .expect(201)

    createdEventIds.push(create1.body.event.id)
    expect(create1.body.event).toMatchObject({
      eventCode: code1,
      totalSeats: 50,
      availableSeats: 50,
    })

    // Duplicate eventCode rejected by PostgreSQL unique constraint
    await request(app)
      .post('/api/events')
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .send({
        eventCode: code1,
        name: 'Duplicate Code Event',
        venue: 'Pune Hall',
        category: 'Music',
        dateTime: new Date(Date.now() + 7_200_000).toISOString(),
        endsAt: new Date(Date.now() + 10_800_000).toISOString(),
        ticketPrice: 100000,
        totalSeats: 20,
      })
      .expect(409, { error: 'An event with this code already exists' })

    const create2 = await request(app)
      .post('/api/events')
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .send({
        eventCode: code2,
        name: 'Tech Summit',
        venue: 'Bengaluru Expo',
        category: 'Conference',
        dateTime: new Date(Date.now() + 14_400_000).toISOString(),
        endsAt: new Date(Date.now() + 18_000_000).toISOString(),
        ticketPrice: 250000,
        totalSeats: 100,
      })
      .expect(201)

    createdEventIds.push(create2.body.event.id)

    // Retaining own eventCode is allowed, and seat counts must remain unchanged
    const updated = await request(app)
      .put(`/api/events/${create1.body.event.id}`)
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .send({
        eventCode: code1,
        name: 'Jazz Night Live',
        venue: 'Mumbai Arena',
        category: 'Music',
        dateTime: new Date(Date.now() + 7_200_000).toISOString(),
        endsAt: new Date(Date.now() + 10_800_000).toISOString(),
        ticketPrice: 175000,
        totalSeats: 999,
        availableSeats: 999,
      })
      .expect(200)

    expect(updated.body.event).toMatchObject({
      name: 'Jazz Night Live',
      ticketPrice: 175000,
      totalSeats: 50,
      availableSeats: 50,
    })

    // Updating to another event's code is rejected
    await request(app)
      .put(`/api/events/${create1.body.event.id}`)
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .send({
        eventCode: code2,
        name: 'Jazz Night Live',
        venue: 'Mumbai Arena',
        category: 'Music',
        dateTime: new Date(Date.now() + 7_200_000).toISOString(),
        endsAt: new Date(Date.now() + 10_800_000).toISOString(),
        ticketPrice: 175000,
      })
      .expect(409, { error: 'An event with this code already exists' })
  })
})

describe('events discovery, search, add-seats, and deletion guard', () => {
  it('filters persisted events by upcoming, search criteria, and derived OR statuses', async () => {
    const now = Date.now()
    const available = await prisma.event.create({
      data: {
        eventCode: `SRCH-${prefix}-AVAIL`,
        name: `Indie Fest ${prefix}`,
        venue: 'Delhi Grounds',
        category: 'Music',
        dateTime: new Date(now + 3_600_000),
        endsAt: new Date(now + 7_200_000),
        ticketPrice: 50000,
        totalSeats: 20,
        availableSeats: 15,
      },
    })
    const full = await prisma.event.create({
      data: {
        eventCode: `SRCH-${prefix}-FULL`,
        name: `Indie Acoustic ${prefix}`,
        venue: 'Delhi Studio',
        category: 'Music',
        dateTime: new Date(now + 5_400_000),
        endsAt: new Date(now + 9_000_000),
        ticketPrice: 80000,
        totalSeats: 10,
        availableSeats: 0,
      },
    })
    const started = await prisma.event.create({
      data: {
        eventCode: `SRCH-${prefix}-START`,
        name: `Indie Meetup ${prefix}`,
        venue: 'Delhi Hub',
        category: 'Workshop',
        dateTime: new Date(now - 1_800_000),
        endsAt: new Date(now + 1_800_000),
        ticketPrice: 30000,
        totalSeats: 30,
        availableSeats: 5,
      },
    })
    const ended = await prisma.event.create({
      data: {
        eventCode: `SRCH-${prefix}-ENDED`,
        name: `Indie Retro ${prefix}`,
        venue: 'Delhi Hall',
        category: 'Music',
        dateTime: new Date(now - 7_200_000),
        endsAt: new Date(now - 3_600_000),
        ticketPrice: 40000,
        totalSeats: 40,
        availableSeats: 12,
      },
    })
    createdEventIds.push(available.id, full.id, started.id, ended.id)

    // GET /api/events returns upcoming events only (excludes started and ended)
    const upcomingRes = await request(app)
      .get('/api/events')
      .set('Cookie', userCookie)
      .expect(200)
    const upcomingIds = upcomingRes.body.events.map((e: { id: string }) => e.id)
    expect(upcomingIds).toContain(available.id)
    expect(upcomingIds).toContain(full.id)
    expect(upcomingIds).not.toContain(started.id)
    expect(upcomingIds).not.toContain(ended.id)

    // Search with AND criteria + multi-select OR status (Full + Ended)
    const searchRes = await request(app)
      .get(
        `/api/events/search?name=${prefix}&category=music&minPrice=35000&maxPrice=90000&status=Full&status=Ended`
      )
      .set('Cookie', userCookie)
      .expect(200)
    const searchIds = searchRes.body.events.map((e: { id: string }) => e.id)
    expect(searchIds).toEqual([ended.id, full.id])

    // Add seats atomically increments both totalSeats and availableSeats
    const addSeatsRes = await request(app)
      .post(`/api/events/${full.id}/add-seats`)
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .send({ seats: 15 })
      .expect(200)
    expect(addSeatsRes.body.event).toMatchObject({
      totalSeats: 25,
      availableSeats: 15,
    })

    // Event with no bookings can be deleted
    await request(app)
      .delete(`/api/events/${ended.id}`)
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .expect(200, { message: 'Event deleted' })

    // Event with cancelled booking cannot be deleted (409 Conflict)
    await prisma.booking.create({
      data: {
        userId,
        eventId: available.id,
        tickets: 1,
        totalPrice: 50000,
        status: 'cancelled',
      },
    })

    await request(app)
      .delete(`/api/events/${available.id}`)
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .expect(409, { error: 'Cannot delete an event with existing bookings' })
  })

  it('enforces PostgreSQL CHECK constraints on seat invariants', async () => {
    const now = Date.now()

    await expect(
      prisma.event.create({
        data: {
          eventCode: `CHK-${now}-NEG`,
          name: 'Invalid Negative Seats',
          venue: 'Test Venue',
          category: 'Concert',
          dateTime: new Date(now + 3_600_000),
          endsAt: new Date(now + 7_200_000),
          ticketPrice: 1000,
          totalSeats: 10,
          availableSeats: -1,
        },
      })
    ).rejects.toThrow()

    await expect(
      prisma.event.create({
        data: {
          eventCode: `CHK-${now}-OVR`,
          name: 'Invalid Over Seats',
          venue: 'Test Venue',
          category: 'Concert',
          dateTime: new Date(now + 3_600_000),
          endsAt: new Date(now + 7_200_000),
          ticketPrice: 1000,
          totalSeats: 10,
          availableSeats: 11,
        },
      })
    ).rejects.toThrow()
  })
})
