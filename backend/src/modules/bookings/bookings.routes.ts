import { Router } from 'express'
import { z } from 'zod'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'
import { cancelBooking } from './bookings.service.ts'

const bookingIdSchema = z.uuid()

export type BookingsRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createBookingsRouter({
  prisma,
  jwtSecret,
}: BookingsRouterDependencies): Router {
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

  router.post('/:id/cancel', authenticate, async (req, res, next) => {
    const parsedId = bookingIdSchema.safeParse(req.params.id)
    if (!parsedId.success || !req.user) {
      res.status(400).json({ error: 'Invalid booking id' })
      return
    }

    try {
      const result = await cancelBooking({
        prisma,
        userId: req.user.id,
        bookingId: parsedId.data,
      })
      if (!result.ok) {
        res.status(result.status).json({ error: result.error })
        return
      }

      res.status(200).json({ booking: result.booking })
    } catch (error) {
      next(error)
    }
  })

  return router
}
