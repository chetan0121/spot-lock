import 'dotenv/config'
import { defineConfig } from 'prisma/config'
import { resolveDatabaseUrl } from './src/config/database-url.ts'

const databaseUrl = resolveDatabaseUrl(process.env)
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL or POSTGRES_USER/POSTGRES_PASSWORD/POSTGRES_DB must be configured'
  )
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: databaseUrl,
  },
})
