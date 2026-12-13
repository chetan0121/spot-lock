import { Router } from 'express'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'

export type BookingsRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createBookingsRouter({ prisma, jwtSecret }: BookingsRouterDependencies): Router {
  const router = Router()
  const authenticate = createAuthMiddleware({ prisma, jwtSecret })

  router.get('/me', authenticate, (_req, res) => {
    res.status(200).json({ bookings: [] })
  })

  return router
}
