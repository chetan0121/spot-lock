import { z } from 'zod'
import { resolveDatabaseUrl } from './database-url.ts'

const environmentSchema = z.object({
  DATABASE_URL: z.url(),
  FRONTEND_ORIGIN: z.url(),
  JWT_SECRET: z.string().min(32),
  NODE_ENV: z.enum(['development', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
})

export const env = environmentSchema.parse({
  ...process.env,
  DATABASE_URL: resolveDatabaseUrl(process.env),
})
