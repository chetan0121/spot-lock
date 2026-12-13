import argon2 from 'argon2'
import cookieParser from 'cookie-parser'
import express, { type ErrorRequestHandler } from 'express'
import jwt, { verify } from 'jsonwebtoken'
import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import { createAuthRouter } from '../../src/modules/auth/auth.routes.ts'

const testJwtSecret = 'unit-test-secret-that-is-long-enough-for-jwt-signing'

function createTestApp(
  createUser: ReturnType<typeof vi.fn>,
  findUser: ReturnType<typeof vi.fn> = vi.fn(),
  isProduction = false
) {
  const prisma = {
    user: { create: createUser, findUnique: findUser },
  } as unknown as PrismaClient
  const app = express()
  const forwardedErrors: unknown[] = []

  app.use(express.json())
  app.use(cookieParser())
  app.use('/api/auth', createAuthRouter({ prisma, jwtSecret: testJwtSecret, isProduction }))
  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    forwardedErrors.push(error)
    void _next
    res.status(500).json({ error: 'Internal server error' })
  }
  app.use(errorHandler)

  return { app, forwardedErrors }
}

describe('registration route', () => {
  it('normalizes accepted fields and always creates a normal user', async () => {
    const user = {
      id: 'user-id',
      name: 'Test User',
      email: 'user@example.com',
      role: 'user',
    }
    const createUser = vi.fn().mockResolvedValue(user)
    const { app } = createTestApp(createUser)

    await request(app)
      .post('/api/auth/register')
      .send({
        name: ' Test User ',
        email: 'USER@example.com',
        password: 'secure-password',
        role: 'admin',
      })
      .expect(201, { user })

    expect(createUser).toHaveBeenCalledOnce()
    expect(createUser).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Test User',
        email: 'user@example.com',
        role: 'user',
      }),
      select: { id: true, name: true, email: true, role: true },
    })
  })
})

describe('login route', () => {
  it('rejects invalid credentials input before querying users', async () => {
    const findUser = vi.fn()
    const { app } = createTestApp(vi.fn(), findUser)

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'invalid-email', password: '' })
      .expect(400, { error: 'Invalid login details' })

    expect(findUser).not.toHaveBeenCalled()
  })

  it('rejects an unknown email with a generic credentials error', async () => {
    const findUser = vi.fn().mockResolvedValue(null)
    const { app } = createTestApp(vi.fn(), findUser)

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'unknown@example.com', password: 'secure-password' })
      .expect(401, { error: 'Invalid email or password' })

    expect(findUser).toHaveBeenCalledWith({
      where: { email: 'unknown@example.com' },
    })
  })

  it('rejects an incorrect password with the same generic credentials error', async () => {
    const user = {
      id: 'user-id',
      name: 'Test User',
      email: 'user@example.com',
      passwordHash: await argon2.hash('correct-password'),
      role: 'user',
    }
    const findUser = vi.fn().mockResolvedValue(user)
    const { app } = createTestApp(vi.fn(), findUser)

    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'incorrect-password' })
      .expect(401, { error: 'Invalid email or password' })
  })

  it('sets a signed 24-hour HttpOnly access cookie for valid credentials', async () => {
    const user = {
      id: 'user-id',
      name: 'Test User',
      email: 'user@example.com',
      passwordHash: await argon2.hash('secure-password'),
      role: 'user',
    }
    const findUser = vi.fn().mockResolvedValue(user)
    const { app } = createTestApp(vi.fn(), findUser)

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'USER@example.com', password: 'secure-password' })
      .expect(200)

    expect(response.body.user).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })
    expect(response.body).not.toHaveProperty('token')
    expect(findUser).toHaveBeenCalledWith({
      where: { email: user.email },
    })

    const cookie = response.headers['set-cookie']?.[0]
    expect(cookie).toContain('access_token=')
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/Path=\//i)
    expect(cookie).toMatch(/Max-Age=86400/i)
    expect(cookie).toMatch(/SameSite=Lax/i)
    expect(cookie).not.toMatch(/;\s*Secure/i)

    const token = cookie.split(';')[0]?.slice('access_token='.length)
    expect(token).toBeTruthy()
    if (!token) {
      throw new Error('Login did not set an access token')
    }

    const claims = verify(token, testJwtSecret)
    expect(claims).toMatchObject({ sub: user.id })
    expect(claims).not.toHaveProperty('role')
    if (typeof claims === 'string' || !claims.iat || !claims.exp) {
      throw new Error('JWT payload is missing standard timestamps')
    }
    expect(claims.exp - claims.iat).toBe(24 * 60 * 60)
  })

  it('uses Secure and SameSite=None for production cookies', async () => {
    const user = {
      id: 'user-id',
      name: 'Test User',
      email: 'user@example.com',
      passwordHash: await argon2.hash('secure-password'),
      role: 'user',
    }
    const findUser = vi.fn().mockResolvedValue(user)
    const { app } = createTestApp(vi.fn(), findUser, true)

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'secure-password' })
      .expect(200)

    const cookie = response.headers['set-cookie']?.[0]
    expect(cookie).toMatch(/;\s*Secure/i)
    expect(cookie).toMatch(/SameSite=None/i)
    expect(cookie).toMatch(/Path=\//i)
  })

  it('forwards unexpected user lookup errors to error middleware', async () => {
    const lookupError = new Error('database connection details')
    const findUser = vi.fn().mockRejectedValue(lookupError)
    const { app, forwardedErrors } = createTestApp(vi.fn(), findUser)

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@example.com', password: 'secure-password' })
      .expect(500, { error: 'Internal server error' })

    expect(forwardedErrors).toEqual([lookupError])
  })
})

describe('registration input and error handling', () => {
  it.each([
    { name: '', email: 'user@example.com', password: 'secure-password' },
    { name: 'Test User', email: 'invalid-email', password: 'secure-password' },
    { name: 'Test User', email: 'user@example.com', password: 'short' },
  ])('rejects invalid details before persistence', async body => {
    const createUser = vi.fn()
    const { app } = createTestApp(createUser)

    await request(app)
      .post('/api/auth/register')
      .send(body)
      .expect(400, { error: 'Invalid registration details' })

    expect(createUser).not.toHaveBeenCalled()
  })

  it('maps a unique email conflict to a 409 response', async () => {
    const duplicateError = Object.assign(new Error('duplicate email'), { code: 'P2002' })
    const createUser = vi.fn().mockRejectedValue(duplicateError)
    const { app, forwardedErrors } = createTestApp(createUser)

    await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: 'user@example.com',
        password: 'secure-password',
      })
      .expect(409, { error: 'An account with this email already exists' })

    expect(forwardedErrors).toHaveLength(0)
  })

  it('forwards unexpected persistence errors to error middleware', async () => {
    const persistenceError = new Error('database connection details')
    const createUser = vi.fn().mockRejectedValue(persistenceError)
    const { app, forwardedErrors } = createTestApp(createUser)

    await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: 'user@example.com',
        password: 'secure-password',
      })
      .expect(500, { error: 'Internal server error' })

    expect(forwardedErrors).toEqual([persistenceError])
  })
})

describe('logout route', () => {
  it('clears the access_token cookie and returns 200', async () => {
    const { app } = createTestApp(vi.fn())

    const response = await request(app)
      .post('/api/auth/logout')
      .expect(200, { message: 'Logged out' })

    const setCookieHeader = response.headers['set-cookie']?.[0]
    expect(setCookieHeader).toContain('access_token=;')
    expect(setCookieHeader).toContain('HttpOnly')
    expect(setCookieHeader).toContain('Path=/')
    expect(setCookieHeader).toContain('SameSite=Lax')
  })
})

describe('current user route', () => {
  it('returns the authenticated user name and role for a valid session', async () => {
    const user = {
      id: 'user-123',
      name: 'Test User',
      email: 'user@example.com',
      role: 'user',
    }
    const findUser = vi.fn().mockResolvedValue(user)
    const { app } = createTestApp(vi.fn(), findUser)
    const token = jwt.sign({ sub: user.id }, testJwtSecret, { expiresIn: '24h' })

    const response = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `access_token=${token}`)
      .expect(200)

    expect(response.body).toEqual({ user: { name: 'Test User', role: 'user' } })
  })
})
