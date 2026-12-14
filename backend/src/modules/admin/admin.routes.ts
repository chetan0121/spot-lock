import { Router } from 'express'
import type { PrismaClient } from '../../generated/prisma/client.ts'

type AdminRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createAdminRouter(_deps: AdminRouterDependencies): Router {
  const router = Router()
  return router
}
