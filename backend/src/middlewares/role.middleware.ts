import type { RequestHandler } from 'express'
import type { UserRole } from '../generated/prisma/client.ts'

export function requireRole(...roles: UserRole[]): RequestHandler {
  void roles
  return (_req, res) => {
    res.status(403).json({ error: 'Forbidden' })
  }
}
