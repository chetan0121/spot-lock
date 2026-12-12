import argon2 from 'argon2'
import { Router } from 'express'
import { z } from 'zod'
import type { PrismaClient } from '../../generated/prisma/client.ts'

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform(email => email.toLowerCase()),
  password: z.string().min(8).max(128),
})

type AuthRouterDependencies = {
  prisma: PrismaClient
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002'
  )
}

export function createAuthRouter({ prisma }: AuthRouterDependencies): Router {
  const router = Router()

  router.post('/register', async (req, res, next) => {
    const parsedBody = registerSchema.safeParse(req.body)
    if (!parsedBody.success) {
      res.status(400).json({ error: 'Invalid registration details' })
      return
    }

    const { name, email, password } = parsedBody.data

    try {
      const passwordHash = await argon2.hash(password)
      const user = await prisma.user.create({
        data: { name, email, passwordHash, role: 'user' },
        select: { id: true, name: true, email: true, role: true },
      })

      res.status(201).json({ user })
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        res.status(409).json({ error: 'An account with this email already exists' })
        return
      }

      next(error)
    }
  })

  return router
}
