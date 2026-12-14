import cookieParser from 'cookie-parser'
import express from 'express'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import { createAdminRouter } from '../../src/modules/admin/admin.routes.ts'

const testJwtSecret = 'unit-test-secret-that-is-long-enough-for-jwt-signing'

function signToken(userId: string) {
  return jwt.sign({ sub: userId }, testJwtSecret, { expiresIn: '24h' })
}

function createTestApp(overrides?: {
  findUser?: ReturnType<typeof vi.fn>
  transaction?: ReturnType<typeof vi.fn>
}) {
  const findUser = overrides?.findUser ?? vi.fn()
  const transaction = overrides?.transaction ?? vi.fn()

  const prisma = {
    user: { findUnique: findUser },
    $transaction: transaction,
  } as unknown as PrismaClient

  const app = express()
  app.use(express.json())
  app.use(cookieParser())
  app.use('/api/admin', createAdminRouter({ prisma, jwtSecret: testJwtSecret }))
  return { app, findUser, transaction }
}

describe('admin routes', () => {
  it('rejects unauthenticated requests to reset and demo endpoints with 401', async () => {
    const { app } = createTestApp()

    const resetRes = await request(app).post('/api/admin/events/reset')
    expect(resetRes.status).toBe(401)

    const demoRes = await request(app).post('/api/admin/events/demo')
    expect(demoRes.status).toBe(401)
  })

  it('rejects non-admin users with 403', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'user-1',
      name: 'Regular User',
      role: 'user',
    })
    const { app } = createTestApp({ findUser })
    const token = signToken('user-1')

    const resetRes = await request(app)
      .post('/api/admin/events/reset')
      .set('Cookie', [`access_token=${token}`])
    expect(resetRes.status).toBe(403)

    const demoRes = await request(app)
      .post('/api/admin/events/demo')
      .set('Cookie', [`access_token=${token}`])
    expect(demoRes.status).toBe(403)
  })

  it('deletes all bookings and events on POST /api/admin/events/reset', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Site Admin',
      role: 'admin',
    })
    const deleteManyBookings = vi.fn().mockResolvedValue({ count: 3 })
    const deleteManyEvents = vi.fn().mockResolvedValue({ count: 5 })
    const transaction = vi.fn().mockImplementation(async callback =>
      callback({
        booking: { deleteMany: deleteManyBookings },
        event: { deleteMany: deleteManyEvents },
      })
    )
    const { app } = createTestApp({ findUser, transaction })
    const token = signToken('admin-1')

    const res = await request(app)
      .post('/api/admin/events/reset')
      .set('Cookie', [`access_token=${token}`])

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ deletedBookings: 3, deletedEvents: 5 })
    expect(deleteManyBookings).toHaveBeenCalledOnce()
    expect(deleteManyEvents).toHaveBeenCalledOnce()
  })

  it('inserts generated demo events on POST /api/admin/events/demo', async () => {
    const findUser = vi.fn().mockResolvedValue({
      id: 'admin-1',
      name: 'Site Admin',
      role: 'admin',
    })
    const createManyEvents = vi.fn().mockResolvedValue({ count: 10 })
    const transaction = vi.fn().mockImplementation(async callback =>
      callback({
        event: { createMany: createManyEvents },
      })
    )
    const { app } = createTestApp({ findUser, transaction })
    const token = signToken('admin-1')

    const res = await request(app)
      .post('/api/admin/events/demo')
      .set('Cookie', [`access_token=${token}`])

    expect(res.status).toBe(201)
    expect(res.body).toEqual({ createdEvents: 10 })
    expect(createManyEvents).toHaveBeenCalledOnce()
    const payload = createManyEvents.mock.calls[0]?.[0]?.data
    expect(Array.isArray(payload)).toBe(true)
    expect(payload.length).toBe(10)
  })
})
