import { createApp } from './app.ts'
import { env } from './config/env.ts'
import { createAdminRouter } from './modules/admin/admin.routes.ts'
import { createAuthRouter } from './modules/auth/auth.routes.ts'
import { createBookingsRouter } from './modules/bookings/bookings.routes.ts'
import { createEventsRouter } from './modules/events/events.routes.ts'
import { prisma } from './utils/prisma.ts'
import { startServer } from './startup.ts'

const app = createApp({
  frontendOrigin: env.FRONTEND_ORIGIN,
  authRouter: createAuthRouter({
    prisma,
    jwtSecret: env.JWT_SECRET,
    isProduction: env.NODE_ENV === 'production',
  }),
  eventsRouter: createEventsRouter({
    prisma,
    jwtSecret: env.JWT_SECRET,
  }),
  bookingsRouter: createBookingsRouter({
    prisma,
    jwtSecret: env.JWT_SECRET,
  }),
  adminRouter: createAdminRouter({
    prisma,
    jwtSecret: env.JWT_SECRET,
  }),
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
