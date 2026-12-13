import { Router } from 'express'
import { z } from 'zod'
import type { Prisma, PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'
import { requireRole } from '../../middlewares/role.middleware.ts'
import { isUniqueConstraintError } from '../../utils/prisma-errors.ts'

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

const eventStatusSchema = z.enum(['Available', 'Full', 'Started', 'Done'])

const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: z.string().trim().min(1).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    status: z
      .union([eventStatusSchema, z.array(eventStatusSchema)])
      .optional()
      .transform(val => (val === undefined ? undefined : Array.isArray(val) ? val : [val])),
  })
  .refine(
    data => data.minPrice === undefined || data.maxPrice === undefined || data.minPrice <= data.maxPrice,
    { message: 'minPrice cannot exceed maxPrice' }
  )
  .refine(
    data => data.startDate === undefined || data.endDate === undefined || data.startDate <= data.endDate,
    { message: 'startDate cannot be after endDate' }
  )

type EventStatus = z.infer<typeof eventStatusSchema>

const statusConditions: Record<EventStatus, (now: Date) => Prisma.EventWhereInput> = {
  Available: now => ({ dateTime: { gt: now }, availableSeats: { gt: 0 } }),
  Full: now => ({ dateTime: { gt: now }, availableSeats: 0 }),
  Started: now => ({ dateTime: { lte: now }, endsAt: { gt: now } }),
  Done: now => ({ endsAt: { lte: now } }),
}

export type EventsRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createEventsRouter({ prisma, jwtSecret }: EventsRouterDependencies): Router {
  const router = Router()
  const authenticate = createAuthMiddleware({ prisma, jwtSecret })

  router.get('/', authenticate, async (_req, res, next) => {
    try {
      const events = await prisma.event.findMany({
        where: { dateTime: { gt: new Date() } },
        orderBy: { dateTime: 'asc' },
      })
      res.status(200).json({ events })
    } catch (error) {
      next(error)
    }
  })

  router.get('/search', authenticate, async (req, res, next) => {
    const parsedQuery = searchEventsQuerySchema.safeParse(req.query)
    if (!parsedQuery.success) {
      res.status(400).json({ error: 'Invalid search filters' })
      return
    }

    const { name, venue, category, startDate, endDate, minPrice, maxPrice, status } =
      parsedQuery.data
    const where: Prisma.EventWhereInput = {}
    const now = new Date()

    if (name) {
      where.name = { contains: name, mode: 'insensitive' }
    }
    if (venue) {
      where.venue = { contains: venue, mode: 'insensitive' }
    }
    if (category) {
      where.category = { equals: category, mode: 'insensitive' }
    }
    if (startDate || endDate) {
      where.dateTime = {
        ...(startDate ? { gte: startDate } : {}),
        ...(endDate ? { lte: endDate } : {}),
      }
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.ticketPrice = {
        ...(minPrice !== undefined ? { gte: minPrice } : {}),
        ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
      }
    }
    if (status && status.length > 0) {
      where.OR = status.map(item => statusConditions[item](now))
    }

    try {
      const events = await prisma.event.findMany({
        where,
        orderBy: { dateTime: 'asc' },
      })
      res.status(200).json({ events })
    } catch (error) {
      next(error)
    }
  })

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
