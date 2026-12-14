import cookieParser from 'cookie-parser'
import cors from 'cors'
import express, { type Express } from 'express'
import type { Router } from 'express'
import { errorHandler } from './middlewares/error.middleware.ts'

type AppDependencies = {
  checkDatabase: () => Promise<void>
  frontendOrigin?: string
  authRouter?: Router
  eventsRouter?: Router
  bookingsRouter?: Router
  adminRouter?: Router
}

export function createApp({
  checkDatabase,
  frontendOrigin,
  authRouter,
  eventsRouter,
  bookingsRouter,
  adminRouter,
}: AppDependencies): Express {
  const app = express()

  if (frontendOrigin) {
    app.use(cors({ origin: frontendOrigin, credentials: true }))
    app.use((req, res, next) => {
      if (
        ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
        req.get('origin') !== frontendOrigin
      ) {
        res.status(403).json({ error: 'Request origin is not allowed' })
        return
      }

      next()
    })
  }

  app.use(express.json())
  app.use(cookieParser())

  if (authRouter) {
    app.use('/api/auth', authRouter)
  }
  if (eventsRouter) {
    app.use('/api/events', eventsRouter)
  }
  if (bookingsRouter) {
    app.use('/api/bookings', bookingsRouter)
  }
  if (adminRouter) {
    app.use('/api/admin', adminRouter)
  }

  app.get('/health', async (_req, res) => {
    try {
      await checkDatabase()
    } catch (error) {
      const errorType = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Health check failed: database query unsuccessful (${errorType}).`)
      res.status(503).json({
        status: 'error',
        database: 'disconnected',
      })
      return
    }

    res.status(200).json({
      status: 'ok',
      database: 'connected',
    })
  })

  app.use(errorHandler)

  return app
}
