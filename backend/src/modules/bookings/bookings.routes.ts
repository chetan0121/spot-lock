import { Router } from 'express'
import { z } from 'zod'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'
import { cancelBooking, listUserBookings } from './bookings.service.ts'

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
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }

    try {
      const bookings = await listUserBookings(prisma, req.user.id)
      res.status(200).json({ bookings })
    } catch (error) {
      next(error)
    }
  })

  router.post('/:id/cancel', authenticate, async (req, res, next) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }

    const parsedId = bookingIdSchema.safeParse(req.params.id)
    if (!parsedId.success) {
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
