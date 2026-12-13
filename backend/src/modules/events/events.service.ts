import type { PrismaClient } from '../../generated/prisma/client.ts'
import {
  isForeignKeyConstraintError,
  isRecordNotFoundError,
  isUniqueConstraintError,
} from '../../utils/prisma-errors.ts'
import { MAX_POSSIBLE_TOTAL_SEATS } from './event-limits.ts'
import { buildEventSearchWhere, type SearchEventsQuery } from './event-search.ts'

export type EventDetailsInput = {
  eventCode: string
  name: string
  venue: string
  category: string
  dateTime: Date
  endsAt: Date
  ticketPrice: number
}

export type CreateEventInput = EventDetailsInput & {
  totalSeats: number
}

export type EventMutationResult =
  | { ok: true; status: 200 | 201; event: unknown }
  | { ok: false; status: 404 | 409; error: string }

export type DeleteEventResult =
  { ok: true; status: 200; message: string } | { ok: false; status: 404 | 409; error: string }

/** Lists all upcoming events ordered by start time ascending. */
export async function listUpcomingEvents(prisma: PrismaClient) {
  return prisma.event.findMany({
    where: { dateTime: { gt: new Date() } },
    orderBy: { dateTime: 'asc' },
  })
}

/** Searches all non-deleted events matching the validated query filters. */
export async function searchEvents(prisma: PrismaClient, query: SearchEventsQuery) {
  return prisma.event.findMany({
    where: buildEventSearchWhere(query),
    orderBy: { dateTime: 'asc' },
  })
}

/** Creates a new event with availableSeats initialized to totalSeats. */
export async function createEvent(
  prisma: PrismaClient,
  input: CreateEventInput
): Promise<EventMutationResult> {
  const { totalSeats, ...eventFields } = input

  try {
    const event = await prisma.event.create({
      data: {
        ...eventFields,
        totalSeats,
        availableSeats: totalSeats,
      },
    })
    return { ok: true, status: 201, event }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { ok: false, status: 409, error: 'An event with this code already exists' }
    }
    throw error
  }
}

/** Updates an existing event's metadata without altering seat counts. */
export async function updateEvent(
  prisma: PrismaClient,
  eventId: string,
  input: EventDetailsInput
): Promise<EventMutationResult> {
  try {
    const event = await prisma.event.update({
      where: { id: eventId },
      data: input,
    })
    return { ok: true, status: 200, event }
  } catch (error) {
    if (isRecordNotFoundError(error)) {
      return { ok: false, status: 404, error: 'Event not found' }
    }
    if (isUniqueConstraintError(error)) {
      return { ok: false, status: 409, error: 'An event with this code already exists' }
    }
    throw error
  }
}

/** Deletes an event only when no confirmed or cancelled bookings exist for it. */
export async function deleteEvent(
  prisma: PrismaClient,
  eventId: string
): Promise<DeleteEventResult> {
  const existingBookings = await prisma.booking.count({ where: { eventId } })
  if (existingBookings > 0) {
    return { ok: false, status: 409, error: 'Cannot delete an event with existing bookings' }
  }

  try {
    await prisma.event.delete({ where: { id: eventId } })
    return { ok: true, status: 200, message: 'Event deleted' }
  } catch (error) {
    if (isRecordNotFoundError(error)) {
      return { ok: false, status: 404, error: 'Event not found' }
    }
    if (isForeignKeyConstraintError(error)) {
      return { ok: false, status: 409, error: 'Cannot delete an event with existing bookings' }
    }
    throw error
  }
}

/** Atomically increments both totalSeats and availableSeats within the max capacity limit. */
export async function addEventSeats(
  prisma: PrismaClient,
  eventId: string,
  seats: number
): Promise<EventMutationResult> {
  return prisma.$transaction(async tx => {
    const existing = await tx.event.findUnique({
      where: { id: eventId },
      select: { id: true, totalSeats: true },
    })
    if (!existing) {
      return { ok: false, status: 404, error: 'Event not found' }
    }

    const updated = await tx.event.updateMany({
      where: {
        id: eventId,
        totalSeats: { lte: MAX_POSSIBLE_TOTAL_SEATS - seats },
      },
      data: {
        totalSeats: { increment: seats },
        availableSeats: { increment: seats },
      },
    })
    if (updated.count === 0) {
      return { ok: false, status: 409, error: 'Total seats cannot exceed 10,000,000' }
    }

    const event = await tx.event.findUnique({ where: { id: eventId } })
    return { ok: true, status: 200, event }
  })
}
