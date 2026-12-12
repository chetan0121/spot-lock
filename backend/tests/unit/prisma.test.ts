import { afterEach, describe, expect, it, vi } from 'vitest'

const mockedModules = [
  '@prisma/adapter-pg',
  '../../src/config/env.ts',
  '../../src/generated/prisma/client.ts',
]

afterEach(() => {
  for (const modulePath of mockedModules) {
    vi.doUnmock(modulePath)
  }
  vi.resetModules()
})

describe('Prisma client setup', () => {
  it('creates a PostgreSQL adapter and Prisma client from the validated database URL', async () => {
    const databaseUrl = 'postgresql://spot_lock:secret@localhost:5432/spot_lock'
    const adapter = { adapter: true }
    const client = { client: true }
    const PrismaPg = vi.fn(function PrismaPgMock() {
      return adapter
    })
    const PrismaClient = vi.fn(function PrismaClientMock() {
      return client
    })

    vi.doMock('@prisma/adapter-pg', () => ({ PrismaPg }))
    vi.doMock('../../src/config/env.ts', () => ({
      env: { DATABASE_URL: databaseUrl },
    }))
    vi.doMock('../../src/generated/prisma/client.ts', () => ({ PrismaClient }))

    const { prisma } = await import('../../src/utils/prisma.ts')

    expect(PrismaPg).toHaveBeenCalledWith({ connectionString: databaseUrl })
    expect(PrismaClient).toHaveBeenCalledWith({ adapter })
    expect(prisma).toBe(client)
  })
})
