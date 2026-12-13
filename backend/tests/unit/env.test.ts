import { afterEach, describe, expect, it, vi } from 'vitest'

function setValidEnvironment(): void {
  vi.stubEnv('DATABASE_URL', 'postgresql://spot_lock:secret@localhost:5432/spot_lock')
  vi.stubEnv('FRONTEND_ORIGIN', 'http://localhost:5173')
  vi.stubEnv('JWT_SECRET', 'a-valid-test-secret-that-is-at-least-32-characters')
  vi.stubEnv('NODE_ENV', undefined)
  vi.stubEnv('PORT', undefined)
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('environment configuration', () => {
  it('uses development defaults when optional values are unset', async () => {
    setValidEnvironment()

    const { env } = await import('../../src/config/env.ts')

    expect(env.NODE_ENV).toBe('development')
    expect(env.PORT).toBe(3000)
  })

  it.each([
    ['database URL', { DATABASE_URL: 'not-a-url' }],
    ['JWT secret', { JWT_SECRET: 'too-short' }],
    ['port', { PORT: '0' }],
  ])('rejects an invalid %s', async (_field, invalidValue) => {
    setValidEnvironment()
    for (const [key, value] of Object.entries(invalidValue)) {
      vi.stubEnv(key, value)
    }

    await expect(import('../../src/config/env.ts')).rejects.toMatchObject({
      name: 'ZodError',
    })
  })

  it('derives DATABASE_URL from POSTGRES_* variables when DATABASE_URL is unset', async () => {
    setValidEnvironment()
    vi.stubEnv('DATABASE_URL', undefined)
    vi.stubEnv('POSTGRES_USER', 'spot_lock')
    vi.stubEnv('POSTGRES_PASSWORD', 'custom-pass')
    vi.stubEnv('POSTGRES_DB', 'spot_lock')

    const { env } = await import('../../src/config/env.ts')

    expect(env.DATABASE_URL).toBe(
      'postgresql://spot_lock:custom-pass@localhost:5432/spot_lock?schema=public'
    )
  })

  it('derives TEST_DATABASE_URL from TEST_POSTGRES_* and returns undefined when incomplete', async () => {
    const { resolveDatabaseUrl, resolveTestDatabaseUrl } =
      await import('../../src/config/database-url.ts')

    expect(
      resolveTestDatabaseUrl({
        TEST_POSTGRES_USER: 'test_user',
        TEST_POSTGRES_PASSWORD: 'test-pass',
        TEST_POSTGRES_DB: 'spot_lock_test',
      })
    ).toBe('postgresql://test_user:test-pass@localhost:5433/spot_lock_test?schema=public')

    expect(resolveDatabaseUrl({})).toBeUndefined()
  })
})
