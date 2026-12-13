import type { PrismaClient } from '../generated/prisma/client.ts'

export type SeedAdminDependencies = {
  prisma: PrismaClient
  name: string
  email: string
  password: string
}

export async function seedAdmin(deps: SeedAdminDependencies): Promise<void> {
  void deps
}
