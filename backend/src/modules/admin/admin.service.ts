import type { PrismaClient } from '../../generated/prisma/client.ts'
import { generateDemoEvents } from './demo-events.generator.ts'

export type ResetAllEventsResult = {
  deletedBookings: number
  deletedEvents: number
}

export type SeedDemoEventsResult = {
  createdEvents: number
}

export async function resetAllEvents(prisma: PrismaClient): Promise<ResetAllEventsResult> {
  return prisma.$transaction(async tx => {
    const deletedBookings = await tx.booking.deleteMany()
    const deletedEvents = await tx.event.deleteMany()
    return {
      deletedBookings: deletedBookings.count,
      deletedEvents: deletedEvents.count,
    }
  })
}

export async function seedDemoEvents(
  prisma: PrismaClient,
  now: Date = new Date()
): Promise<SeedDemoEventsResult> {
  const demoEvents = generateDemoEvents(now)
  return prisma.$transaction(async tx => {
    const created = await tx.event.createMany({ data: demoEvents })
    return { createdEvents: created.count }
  })
}
