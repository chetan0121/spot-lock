import { Router } from 'express'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'
import { requireRole } from '../../middlewares/role.middleware.ts'
import { resetAllEvents, seedDemoEvents } from './admin.service.ts'

type AdminRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createAdminRouter({ prisma, jwtSecret }: AdminRouterDependencies): Router {
  const router = Router()
  const requireAuth = createAuthMiddleware({ prisma, jwtSecret })

  router.post('/events/reset', requireAuth, requireRole('admin'), async (_req, res) => {
    const result = await resetAllEvents(prisma)
    res.status(200).json(result)
  })

  router.post('/events/demo', requireAuth, requireRole('admin'), async (_req, res) => {
    const result = await seedDemoEvents(prisma)
    res.status(201).json(result)
  })

  return router
}
