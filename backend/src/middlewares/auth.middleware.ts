import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import type { PrismaClient } from '../generated/prisma/client.ts'

export type AuthMiddlewareDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createAuthMiddleware({
  prisma,
  jwtSecret,
}: AuthMiddlewareDependencies): RequestHandler {
  void prisma
  return (req, res, next) => {
    const token: unknown = req.cookies?.access_token
    if (typeof token !== 'string' || token.length === 0) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }

    try {
      const payload = jwt.verify(token, jwtSecret)
      if (typeof payload !== 'object' || payload === null || typeof payload.sub !== 'string') {
        res.status(401).json({ error: 'Invalid or expired token' })
        return
      }
    } catch {
      res.status(401).json({ error: 'Invalid or expired token' })
      return
    }

    next()
  }
}
