import argon2 from 'argon2'
import type { PrismaClient } from '../generated/prisma/client.ts'

export type SeedAdminDependencies = {
  prisma: PrismaClient
  name: string
  email: string
  password: string
}

export async function seedAdmin({
  prisma,
  name,
  email,
  password,
}: SeedAdminDependencies): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase()
  const passwordHash = await argon2.hash(password)

  await prisma.user.upsert({
    where: { email: normalizedEmail },
    update: {},
    create: {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'admin',
    },
  })
}
