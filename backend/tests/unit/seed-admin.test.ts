import argon2 from 'argon2'
import { describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import { seedAdmin } from '../../src/utils/seed-admin.ts'

describe('seedAdmin', () => {
  it('idempotently upserts an admin user with lowercased email and hashed password', async () => {
    const upsert = vi.fn().mockResolvedValue({ id: 'admin-1' })
    const prisma = { user: { upsert } } as unknown as PrismaClient

    await seedAdmin({
      prisma,
      name: 'Site Admin',
      email: 'ADMIN@Example.com',
      password: 'admin-password-123',
    })

    expect(upsert).toHaveBeenCalledOnce()
    const call = upsert.mock.calls[0]?.[0]
    expect(call.where).toEqual({ email: 'admin@example.com' })
    expect(call.update).toEqual({})
    expect(call.create).toMatchObject({
      name: 'Site Admin',
      email: 'admin@example.com',
      role: 'admin',
    })
    expect(call.create.passwordHash).not.toBe('admin-password-123')
    expect(await argon2.verify(call.create.passwordHash, 'admin-password-123')).toBe(true)
  })
})
