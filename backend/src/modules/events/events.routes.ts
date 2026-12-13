import { Router } from 'express'
import type { PrismaClient } from '../../generated/prisma/client.ts'

export type EventsRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createEventsRouter(_deps: EventsRouterDependencies): Router {
  void _deps
  return Router()
}
