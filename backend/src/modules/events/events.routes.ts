import { Router } from 'express'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'
import { requireRole } from '../../middlewares/role.middleware.ts'

export type EventsRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createEventsRouter({ prisma, jwtSecret }: EventsRouterDependencies): Router {
  const router = Router()
  const authenticate = createAuthMiddleware({ prisma, jwtSecret })

  router.post('/', authenticate, requireRole('admin'), (_req, res) => {
    res.status(201).end()
  })

  return router
}
