import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import argon2 from 'argon2'
import { Pool } from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app.ts'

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

const database = new Pool({ connectionString: testDatabaseUrl })
const email = `register-${randomUUID()}@example.com`
const app = createApp({ checkDatabase: async () => {} })

afterAll(async () => {
  await database.end()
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

    const result = await database.query(
      'SELECT "name", "email", "passwordHash", "role" FROM "User" WHERE "email" = $1',
      [email],
    )
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].passwordHash).not.toBe('secure-password')
    expect(await argon2.verify(result.rows[0].passwordHash, 'secure-password')).toBe(true)
    await database.query('DELETE FROM "User" WHERE "email" = $1', [email])
  })
})
