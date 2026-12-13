import argon2 from 'argon2'
import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'

const loginSchema = z.object({
  email: z
    .email()
    .max(254)
    .transform(email => email.toLowerCase()),
  password: z.string().min(1).max(128),
})

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z
    .email()
    .max(254)
    .transform(email => email.toLowerCase()),
  password: z.string().min(8).max(128),
})

type AuthRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
  isProduction: boolean
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002'
  )
}

function getAccessCookieOptions(isProduction: boolean) {
  return {
    httpOnly: true,
    path: '/',
    sameSite: isProduction ? ('none' as const) : ('lax' as const),
    secure: isProduction,
  }
}

export function createAuthRouter({
  prisma,
  jwtSecret,
  isProduction,
}: AuthRouterDependencies): Router {
  const router = Router()
  const authenticate = createAuthMiddleware({ prisma, jwtSecret })

  router.post('/login', async (req, res, next) => {
    const parsedBody = loginSchema.safeParse(req.body)
    if (!parsedBody.success) {
      res.status(400).json({ error: 'Invalid login details' })
      return
    }

    const { email, password } = parsedBody.data

    try {
      const user = await prisma.user.findUnique({ where: { email } })
      if (!user || !(await argon2.verify(user.passwordHash, password))) {
        res.status(401).json({ error: 'Invalid email or password' })
        return
      }

      const token = jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: '24h' })
      res.cookie('access_token', token, {
        ...getAccessCookieOptions(isProduction),
        maxAge: 24 * 60 * 60 * 1000,
      })
      res.status(200).json({
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      })
    } catch (error) {
      next(error)
    }
  })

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

  router.post('/logout', (_req, res) => {
    res.clearCookie('access_token', getAccessCookieOptions(isProduction))
    res.status(200).json({ message: 'Logged out' })
  })

  router.get('/me', authenticate, (req, res) => {
    res.status(200).json({ user: { name: req.user?.name } })
  })

  return router
}
