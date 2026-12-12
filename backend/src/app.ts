import cookieParser from 'cookie-parser'
import express, { type Express } from 'express'

type AppDependencies = {
  checkDatabase: () => Promise<void>
}

export function createApp({ checkDatabase }: AppDependencies): Express {
  const app = express()

  app.use(express.json())
  app.use(cookieParser())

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

  return app
}
