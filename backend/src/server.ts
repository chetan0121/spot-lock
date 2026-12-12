import { createApp } from './app.ts'
import { env } from './config/env.ts'
import { prisma } from './utils/prisma.ts'
import { startServer } from './startup.ts'

const app = createApp({
  checkDatabase: async () => {
    await prisma.$queryRaw`SELECT 1`
  },
})

try {
  await startServer({
    connectDatabase: () => prisma.$connect(),
    listen: () => {
      app.listen(env.PORT, () => {
        console.log(`API server listening on port ${env.PORT}.`)
      })
    },
  })
} catch (error) {
  const errorType = error instanceof Error ? error.name : 'UnknownError'
  console.error(`API startup failed: database connection was unsuccessful (${errorType}).`)
  process.exit(1)
}
