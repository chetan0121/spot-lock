import { Router } from 'express'
import { z } from 'zod'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { createAuthMiddleware } from '../../middlewares/auth.middleware.ts'
import { loginUser, registerUser } from './auth.service.ts'

const emailSchema = z
  .email()
  .max(254)
  .transform(email => email.toLowerCase())

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
})

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  password: z.string().min(8).max(128),
})

type AuthRouterDependencies = {
  prisma: PrismaClient
  jwtSecret: string
  isProduction: boolean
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

    try {
      const result = await loginUser({
        prisma,
        jwtSecret,
        ...parsedBody.data,
      })
      if (!result.ok) {
        res.status(result.status).json({ error: result.error })
        return
      }

      res.cookie('access_token', result.token, {
        ...getAccessCookieOptions(isProduction),
        maxAge: 24 * 60 * 60 * 1000,
      })
      res.status(200).json({ user: result.user })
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

    try {
      const result = await registerUser({
        prisma,
        ...parsedBody.data,
      })
      if (!result.ok) {
        res.status(result.status).json({ error: result.error })
        return
      }

      res.status(201).json({ user: result.user })
    } catch (error) {
      next(error)
    }
  })

  router.post('/logout', (_req, res) => {
    res.clearCookie('access_token', getAccessCookieOptions(isProduction))
    res.status(200).json({ message: 'Logged out' })
  })

  router.get('/me', authenticate, (req, res) => {
    res.status(200).json({ user: { name: req.user?.name, role: req.user?.role } })
  })

  return router
}
