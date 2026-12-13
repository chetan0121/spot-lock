import { Router } from 'express'
import { z } from 'zod'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'
import { requireRole } from '../../middlewares/role.middleware.ts'

const createEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1).max(150),
    venue: z.string().trim().min(1).max(150),
    category: z.string().trim().min(1).max(80),
    dateTime: z.coerce.date(),
    endsAt: z.coerce.date(),
    ticketPrice: z.number().int().min(0),
    totalSeats: z.number().int().min(1),
  })
  .refine(data => data.endsAt > data.dateTime, {
    message: 'endsAt must be after dateTime',
  })

export type EventsRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002'
  )
}

export function createEventsRouter({ prisma, jwtSecret }: EventsRouterDependencies): Router {
  const router = Router()
  const authenticate = createAuthMiddleware({ prisma, jwtSecret })

  router.post('/', authenticate, requireRole('admin'), async (req, res, next) => {
    const parsedBody = createEventSchema.safeParse(req.body)
    if (!parsedBody.success) {
      res.status(400).json({ error: 'Invalid event details' })
      return
    }

    const { totalSeats, ...eventFields } = parsedBody.data

    try {
      const event = await prisma.event.create({
        data: {
          ...eventFields,
          totalSeats,
          availableSeats: totalSeats,
        },
      })
      res.status(201).json({ event })
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        res.status(409).json({ error: 'An event with this code already exists' })
        return
      }

      next(error)
    }
  })

  return router
}
