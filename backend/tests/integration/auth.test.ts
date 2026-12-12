import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import argon2 from 'argon2'
import { PrismaPg } from '@prisma/adapter-pg'
import { afterAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { PrismaClient } from '../../src/generated/prisma/client.ts'
import { createApp } from '../../src/app.ts'
import { createAuthRouter } from '../../src/modules/auth/auth.routes.ts'

const testDatabaseUrl = process.env.TEST_DATABASE_URL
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
const app = createApp({
  checkDatabase: async () => {},
  frontendOrigin: 'http://localhost:5173',
  authRouter: createAuthRouter({ prisma }),
})

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } })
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
