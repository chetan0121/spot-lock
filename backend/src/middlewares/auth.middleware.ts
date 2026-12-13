import type { RequestHandler } from 'express'
import type { PrismaClient } from '../generated/prisma/client.ts'

export type AuthMiddlewareDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createAuthMiddleware(_deps: AuthMiddlewareDependencies): RequestHandler {
  void _deps
  return (req, res, next) => {
    const token: unknown = req.cookies?.access_token
    if (typeof token !== 'string' || token.length === 0) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }

    next()
  }
}
