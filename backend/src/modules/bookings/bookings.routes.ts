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

  router.get('/me', authenticate, async (req, res, next) => {
    try {
      const bookings = await prisma.booking.findMany({
        where: { userId: req.user?.id },
        include: {
          event: {
            select: {
              id: true,
              eventCode: true,
              name: true,
              venue: true,
              category: true,
              dateTime: true,
              endsAt: true,
              ticketPrice: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      })
      res.status(200).json({ bookings })
    } catch (error) {
      next(error)
    }
  })

  return router
}
