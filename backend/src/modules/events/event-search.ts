import { z } from 'zod'
import type { Prisma } from '../../generated/prisma/client.ts'
import { MAX_TICKET_PRICE_PAISE_PER_BOOKING } from './event-limits.ts'

export const EVENT_CATEGORIES = [
  'Concert',
  'Conference',
  'Sports',
  'Theatre',
  'Music',
  'Workshop',
  'Other',
] as const

const categoryByLowerCase = new Map<string, (typeof EVENT_CATEGORIES)[number]>(
  EVENT_CATEGORIES.map(category => [category.toLowerCase(), category])
)

export const eventCategorySchema = z
  .string()
  .trim()
  .transform(value => categoryByLowerCase.get(value.toLowerCase()) ?? value)
  .pipe(z.enum(EVENT_CATEGORIES))

const eventStatusSchema = z.enum(['Available', 'Full', 'Started', 'Ended'])

export type EventStatus = z.infer<typeof eventStatusSchema>

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: eventCategorySchema.optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    minPrice: z.coerce.number().int().min(0).max(MAX_TICKET_PRICE_PAISE_PER_BOOKING).optional(),
    maxPrice: z.coerce.number().int().min(0).max(MAX_TICKET_PRICE_PAISE_PER_BOOKING).optional(),
    status: z
      .union([eventStatusSchema, z.array(eventStatusSchema)])
      .optional()
      .transform(val => (val === undefined ? undefined : Array.isArray(val) ? val : [val])),
  })
  .refine(
    data =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    { message: 'minPrice cannot exceed maxPrice' }
  )
  .refine(
    data =>
      data.startDate === undefined ||
      data.endDate === undefined ||
      data.startDate <= data.endDate,
    { message: 'startDate cannot be after endDate' }
  )

export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>

const statusConditions: Record<EventStatus, (now: Date) => Prisma.EventWhereInput> = {
  Available: now => ({ dateTime: { gt: now }, availableSeats: { gt: 0 } }),
  Full: now => ({ dateTime: { gt: now }, availableSeats: 0 }),
  Started: now => ({ dateTime: { lte: now }, endsAt: { gt: now } }),
  Ended: now => ({ endsAt: { lte: now } }),
}

export function buildEventSearchWhere(
  query: SearchEventsQuery,
  now: Date = new Date()
): Prisma.EventWhereInput {
  const { name, venue, category, startDate, endDate, minPrice, maxPrice, status } = query
  const where: Prisma.EventWhereInput = {}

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

  return where
}
