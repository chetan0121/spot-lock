import type { PrismaClient } from '../../generated/prisma/client.ts'

export async function resetAllEvents(
  _prisma: PrismaClient
): Promise<{ deletedBookings: number; deletedEvents: number }> {
  return { deletedBookings: 0, deletedEvents: 0 }
}

export async function seedDemoEvents(
  _prisma: PrismaClient,
  _now?: Date
): Promise<{ createdEvents: number }> {
  return { createdEvents: 0 }
}
