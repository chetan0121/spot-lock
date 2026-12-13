import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import type { PrismaClient, UserRole } from '../generated/prisma/client.ts'

export type AuthenticatedUser = {
  id: string
  name: string
  email: string
  role: UserRole
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser
  }
}

export type AuthMiddlewareDependencies = {
  prisma: PrismaClient
  jwtSecret: string
}

export function createAuthMiddleware({
  prisma,
  jwtSecret,
}: AuthMiddlewareDependencies): RequestHandler {
  return async (req, res, next) => {
    const token: unknown = req.cookies?.access_token
    if (typeof token !== 'string' || token.length === 0) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }

    let userId: string
    try {
      const payload = jwt.verify(token, jwtSecret)
      if (typeof payload !== 'object' || payload === null || typeof payload.sub !== 'string') {
        res.status(401).json({ error: 'Invalid or expired token' })
        return
      }
      userId = payload.sub
    } catch {
      res.status(401).json({ error: 'Invalid or expired token' })
      return
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true, role: true },
      })
      if (!user) {
        res.status(401).json({ error: 'Invalid or expired token' })
        return
      }

      req.user = user
      next()
    } catch (error) {
      next(error)
    }
  }
}
