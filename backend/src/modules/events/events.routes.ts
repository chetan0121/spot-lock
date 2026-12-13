import { Router } from 'express'
import { z } from 'zod'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'
import { requireRole } from '../../middlewares/role.middleware.ts'
import { isRecordNotFoundError, isUniqueConstraintError } from '../../utils/prisma-errors.ts'
import { bookEventTickets } from '../bookings/bookings.service.ts'
import {
  buildEventSearchWhere,
  eventCategorySchema,
  searchEventsQuerySchema,
} from './event-search.ts'

const eventIdSchema = z.uuid()

function parseEventId(id: unknown): string | null {
  const parsed = eventIdSchema.safeParse(id)
  return parsed.success ? parsed.data : null
}

const eventBaseFields = {
  eventCode: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(150),
  venue: z.string().trim().min(1).max(150),
  category: eventCategorySchema,
  dateTime: z.coerce.date(),
  endsAt: z.coerce.date(),
  ticketPrice: z.number().int().min(0),
}

const createEventSchema = z
  .object({
    ...eventBaseFields,
    totalSeats: z.number().int().min(1),
  })
  .refine(data => data.endsAt > data.dateTime, {
    message: 'endsAt must be after dateTime',
  })

const updateEventSchema = z
  .object(eventBaseFields)
  .refine(data => data.endsAt > data.dateTime, {
    message: 'endsAt must be after dateTime',
  })

const addSeatsSchema = z.object({
  seats: z.number().int().min(1),
})

const bookEventSchema = z.object({
  tickets: z.number().int().min(1),
})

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

    try {
      const events = await prisma.event.findMany({
        where: buildEventSearchWhere(parsedQuery.data),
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

  router.put('/:id', authenticate, requireRole('admin'), async (req, res, next) => {
    const eventId = parseEventId(req.params.id)
    const parsedBody = updateEventSchema.safeParse(req.body)
    if (!eventId || !parsedBody.success) {
      res.status(400).json({ error: 'Invalid event details' })
      return
    }

    try {
      const event = await prisma.event.update({
        where: { id: eventId },
        data: parsedBody.data,
      })
      res.status(200).json({ event })
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        res.status(404).json({ error: 'Event not found' })
        return
      }
      if (isUniqueConstraintError(error)) {
        res.status(409).json({ error: 'An event with this code already exists' })
        return
      }

      next(error)
    }
  })

  router.delete('/:id', authenticate, requireRole('admin'), async (req, res, next) => {
    const eventId = parseEventId(req.params.id)
    if (!eventId) {
      res.status(400).json({ error: 'Invalid event id' })
      return
    }

    try {
      const existingBookings = await prisma.booking.count({ where: { eventId } })
      if (existingBookings > 0) {
        res.status(409).json({ error: 'Cannot delete an event with existing bookings' })
        return
      }

      await prisma.event.delete({ where: { id: eventId } })
      res.status(200).json({ message: 'Event deleted' })
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        res.status(404).json({ error: 'Event not found' })
        return
      }

      next(error)
    }
  })

  router.post('/:id/add-seats', authenticate, requireRole('admin'), async (req, res, next) => {
    const eventId = parseEventId(req.params.id)
    const parsedBody = addSeatsSchema.safeParse(req.body)
    if (!eventId || !parsedBody.success) {
      res.status(400).json({ error: 'Invalid seat count' })
      return
    }

    try {
      const event = await prisma.event.update({
        where: { id: eventId },
        data: {
          totalSeats: { increment: parsedBody.data.seats },
          availableSeats: { increment: parsedBody.data.seats },
        },
      })
      res.status(200).json({ event })
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        res.status(404).json({ error: 'Event not found' })
        return
      }

      next(error)
    }
  })

  router.post('/:id/book', authenticate, async (req, res, next) => {
    const eventId = parseEventId(req.params.id)
    const parsedBody = bookEventSchema.safeParse(req.body)
    if (!eventId || !parsedBody.success || !req.user) {
      res.status(400).json({ error: 'Invalid booking details' })
      return
    }

    try {
      const result = await bookEventTickets({
        prisma,
        userId: req.user.id,
        eventId,
        tickets: parsedBody.data.tickets,
      })
      if (!result.ok) {
        res.status(result.status).json({ error: result.error })
        return
      }

      res.status(201).json({ booking: result.booking })
    } catch (error) {
      next(error)
    }
  })

  return router
}
