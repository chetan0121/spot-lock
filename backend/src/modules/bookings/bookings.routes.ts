import { Router } from 'express'
import type { PrismaClient } from '../../generated/prisma/client.ts'

export type BookingsRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createBookingsRouter(_deps: BookingsRouterDependencies): Router {
  void _deps
  return Router()
}
