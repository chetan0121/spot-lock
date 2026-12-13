import type { PrismaClient } from '../../generated/prisma/client.ts'
import { MAX_BOOKING_TOTAL_PAISE } from '../events/event-limits.ts'

/** Lists all bookings belonging to the given user, newest first. */
export async function listUserBookings(prisma: PrismaClient, userId: string) {
  return prisma.booking.findMany({
    where: { userId },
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
}

export type BookEventInput = {
  prisma: PrismaClient
  userId: string
  eventId: string
  tickets: number
}

export type BookEventResult =
  { ok: true; status: 201; booking: unknown } | { ok: false; status: 404 | 409; error: string }

export async function bookEventTickets({
  prisma,
  userId,
  eventId,
  tickets,
}: BookEventInput): Promise<BookEventResult> {
  return prisma.$transaction(async tx => {
    const now = new Date()
    const event = await tx.event.findUnique({ where: { id: eventId } })
    if (!event) {
      return { ok: false, status: 404, error: 'Event not found' }
    }
    if (event.dateTime <= now) {
      return { ok: false, status: 409, error: 'Event has already started' }
    }

    const totalPrice = event.ticketPrice * tickets
    if (!Number.isSafeInteger(totalPrice) || totalPrice > MAX_BOOKING_TOTAL_PAISE) {
      return { ok: false, status: 409, error: 'Booking total exceeds maximum allowed amount' }
    }

    const updated = await tx.event.updateMany({
      where: {
        id: eventId,
        dateTime: { gt: now },
        availableSeats: { gte: tickets },
      },
      data: {
        availableSeats: { decrement: tickets },
      },
    })
    if (updated.count === 0) {
      return { ok: false, status: 409, error: 'Not enough seats available' }
    }

    const booking = await tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice,
        status: 'confirmed',
      },
    })

    return { ok: true, status: 201, booking }
  })
}

export type CancelBookingInput = {
  prisma: PrismaClient
  userId: string
  bookingId: string
}

export type CancelBookingResult =
  | { ok: true; status: 200; booking: unknown }
  | { ok: false; status: 403 | 404 | 409; error: string }

export async function cancelBooking({
  prisma,
  userId,
  bookingId,
}: CancelBookingInput): Promise<CancelBookingResult> {
  return prisma.$transaction(async tx => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: { select: { dateTime: true } } },
    })
    if (!booking) {
      return { ok: false, status: 404, error: 'Booking not found' }
    }
    if (booking.userId !== userId) {
      return { ok: false, status: 403, error: 'Forbidden' }
    }
    if (booking.status === 'cancelled') {
      return { ok: false, status: 409, error: 'Booking is already cancelled' }
    }
    if (booking.event.dateTime <= new Date()) {
      return { ok: false, status: 409, error: 'Event has already started' }
    }

    const updated = await tx.booking.updateMany({
      where: { id: bookingId, userId, status: 'confirmed' },
      data: { status: 'cancelled' },
    })
    if (updated.count === 0) {
      return { ok: false, status: 409, error: 'Booking is already cancelled' }
    }

    await tx.event.update({
      where: { id: booking.eventId },
      data: { availableSeats: { increment: booking.tickets } },
    })

    return { ok: true, status: 200, booking: { ...booking, status: 'cancelled' } }
  })
}
