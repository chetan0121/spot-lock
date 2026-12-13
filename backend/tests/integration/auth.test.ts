import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import argon2 from 'argon2'
import { verify } from 'jsonwebtoken'
import { PrismaPg } from '@prisma/adapter-pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { PrismaClient } from '../../src/generated/prisma/client.ts'
import { createApp } from '../../src/app.ts'
import { resolveTestDatabaseUrl } from '../../src/config/database-url.ts'
import { createAuthRouter } from '../../src/modules/auth/auth.routes.ts'
import { createEventsRouter } from '../../src/modules/events/events.routes.ts'

const testDatabaseUrl = resolveTestDatabaseUrl(process.env)
if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL must be configured for auth integration tests')
}

const testDatabase = new URL(testDatabaseUrl)
if (
  testDatabase.hostname !== 'localhost' ||
  testDatabase.port !== '5433' ||
  testDatabase.pathname !== '/spot_lock_test'
) {
  throw new Error('Auth integration tests must use the dedicated local test database')
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: testDatabaseUrl }),
})
const email = `register-${randomUUID()}@example.com`
const loginEmail = `login-${randomUUID()}@example.com`
const adminEmail = `admin-${randomUUID()}@example.com`
const testJwtSecret = 'integration-test-secret-that-is-long-enough-for-jwt-signing'
const app = createApp({
  checkDatabase: async () => {},
  frontendOrigin: 'http://localhost:5173',
  authRouter: createAuthRouter({
    prisma,
    jwtSecret: testJwtSecret,
    isProduction: false,
  }),
  eventsRouter: createEventsRouter({
    prisma,
    jwtSecret: testJwtSecret,
  }),
})

beforeAll(async () => {
  const passwordHash = await argon2.hash('secure-password')
  await prisma.user.createMany({
    data: [
      {
        name: 'Login User',
        email: loginEmail,
        passwordHash,
        role: 'user',
      },
      {
        name: 'Admin User',
        email: adminEmail,
        passwordHash,
        role: 'admin',
      },
    ],
  })
})

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: [email, loginEmail, adminEmail] } } })
  await prisma.$disconnect()
})

describe('POST /api/auth/register', () => {
  it('creates a normal user without exposing password data', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'http://localhost:5173')
      .send({
        name: 'Test User',
        email,
        password: 'secure-password',
        role: 'admin',
      })
      .expect(201)

    expect(response.body.user).toMatchObject({
      name: 'Test User',
      email,
      role: 'user',
    })
    expect(response.body.user).not.toHaveProperty('password')
    expect(response.body.user).not.toHaveProperty('passwordHash')

    const persistedUser = await prisma.user.findUnique({ where: { email } })
    expect(persistedUser).not.toBeNull()
    if (!persistedUser) {
      throw new Error('Registered user was not persisted')
    }

    expect(persistedUser.passwordHash).not.toBe('secure-password')
    expect(await argon2.verify(persistedUser.passwordHash, 'secure-password')).toBe(true)
  })
})

describe('POST /api/auth/login', () => {
  it('authenticates a persisted user and returns a signed access cookie', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: loginEmail, password: 'secure-password' })
      .expect(200)

    expect(response.body.user).toMatchObject({
      name: 'Login User',
      email: loginEmail,
      role: 'user',
    })
    expect(response.body.user).not.toHaveProperty('passwordHash')

    const cookie = response.headers['set-cookie']?.[0]
    expect(cookie).toContain('access_token=')
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/Max-Age=86400/i)

    const token = cookie.split(';')[0]?.slice('access_token='.length)
    expect(token).toBeTruthy()
    if (!token) {
      throw new Error('Login did not set an access token')
    }

    const claims = verify(token, testJwtSecret)
    expect(claims).toMatchObject({ sub: response.body.user.id })
    expect(claims).not.toHaveProperty('role')
  })

  it('rejects invalid credentials without revealing whether the email exists', async () => {
    await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: loginEmail, password: 'incorrect-password' })
      .expect(401, { error: 'Invalid email or password' })

    await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: `missing-${randomUUID()}@example.com`, password: 'secure-password' })
      .expect(401, { error: 'Invalid email or password' })
  })
})

describe('session and role protection', () => {
  it('returns only user name on GET /api/auth/me and rejects unauthenticated requests', async () => {
    await request(app).get('/api/auth/me').expect(401, { error: 'Authentication required' })

    const loginResponse = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: loginEmail, password: 'secure-password' })
      .expect(200)

    const cookie = loginResponse.headers['set-cookie']?.[0] ?? ''

    const meResponse = await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200)
    expect(meResponse.body).toEqual({ user: { name: 'Login User' } })

    const logoutResponse = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', cookie)
      .expect(200, { message: 'Logged out' })

    expect(logoutResponse.headers['set-cookie']?.[0]).toContain('access_token=;')
  })

  it('rejects normal users from admin endpoints with 403 and allows persisted admins', async () => {
    const userLogin = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: loginEmail, password: 'secure-password' })
      .expect(200)

    await request(app)
      .post('/api/events')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', userLogin.headers['set-cookie']?.[0] ?? '')
      .send({})
      .expect(403, { error: 'Forbidden' })

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: adminEmail, password: 'secure-password' })
      .expect(200)

    await request(app)
      .post('/api/events')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', adminLogin.headers['set-cookie']?.[0] ?? '')
      .send({})
      .expect(400, { error: 'Invalid event details' })
  })
})
