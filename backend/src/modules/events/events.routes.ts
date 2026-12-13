import { Router } from 'express'
import { z } from 'zod'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'
import { requireRole } from '../../middlewares/role.middleware.ts'
import { bookEventTickets } from '../bookings/bookings.service.ts'
import {
  MAX_POSSIBLE_TOTAL_SEATS,
  MAX_TICKET_PRICE_PAISE_PER_BOOKING,
  MAX_TICKETS_PER_BOOKING,
} from './event-limits.ts'
import { eventCategorySchema, searchEventsQuerySchema } from './event-search.ts'
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from './events.service.ts'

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
  ticketPrice: z.number().int().min(0).max(MAX_TICKET_PRICE_PAISE_PER_BOOKING),
}

function hasValidEventSchedule(data: { dateTime: Date; endsAt: Date }): boolean {
  return data.dateTime > new Date() && data.endsAt > data.dateTime
}

const eventScheduleRule = [
  hasValidEventSchedule,
  { message: 'dateTime must be in the future and endsAt must be after dateTime' },
] as const

const createEventSchema = z
  .object({
    ...eventBaseFields,
    totalSeats: z.number().int().min(1).max(MAX_POSSIBLE_TOTAL_SEATS),
  })
  .refine(...eventScheduleRule)

const updateEventSchema = z.object(eventBaseFields).refine(...eventScheduleRule)

const addSeatsSchema = z.object({
  seats: z.number().int().min(1).max(MAX_POSSIBLE_TOTAL_SEATS),
})

const bookEventSchema = z.object({
  tickets: z.number().int().min(1).max(MAX_TICKETS_PER_BOOKING),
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
      const events = await listUpcomingEvents(prisma)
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
      const events = await searchEvents(prisma, parsedQuery.data)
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

    try {
      const result = await createEvent(prisma, parsedBody.data)
      if (!result.ok) {
        res.status(result.status).json({ error: result.error })
        return
      }
      res.status(result.status).json({ event: result.event })
    } catch (error) {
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
      const result = await updateEvent(prisma, eventId, parsedBody.data)
      if (!result.ok) {
        res.status(result.status).json({ error: result.error })
        return
      }
      res.status(result.status).json({ event: result.event })
    } catch (error) {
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
      const result = await deleteEvent(prisma, eventId)
      if (!result.ok) {
        res.status(result.status).json({ error: result.error })
        return
      }
      res.status(result.status).json({ message: result.message })
    } catch (error) {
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
      const result = await addEventSeats(prisma, eventId, parsedBody.data.seats)
      if (!result.ok) {
        res.status(result.status).json({ error: result.error })
        return
      }
      res.status(result.status).json({ event: result.event })
    } catch (error) {
      next(error)
    }
  })

  router.post('/:id/book', authenticate, async (req, res, next) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }

    const eventId = parseEventId(req.params.id)
    const parsedBody = bookEventSchema.safeParse(req.body)
    if (!eventId || !parsedBody.success) {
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
