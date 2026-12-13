import type { RequestHandler } from 'express'
import type { UserRole } from '../generated/prisma/client.ts'

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }

    next()
  }
}
