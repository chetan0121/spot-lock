type DatabaseEnv = Record<string, string | undefined>

function buildPostgresUrl(
  user: string | undefined,
  password: string | undefined,
  db: string | undefined,
  host: string,
  port: string
): string | undefined {
  if (!user || !password || !db) {
    return undefined
  }

  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${db}?schema=public`
}

export function resolveDatabaseUrl(env: DatabaseEnv): string | undefined {
  if (env.DATABASE_URL !== undefined) {
    return env.DATABASE_URL
  }

  return buildPostgresUrl(
    env.POSTGRES_USER,
    env.POSTGRES_PASSWORD,
    env.POSTGRES_DB,
    env.POSTGRES_HOST ?? 'localhost',
    env.POSTGRES_PORT ?? '5432'
  )
}

export function resolveTestDatabaseUrl(env: DatabaseEnv): string | undefined {
  if (env.TEST_DATABASE_URL !== undefined) {
    return env.TEST_DATABASE_URL
  }

  return buildPostgresUrl(
    env.TEST_POSTGRES_USER ?? env.POSTGRES_USER,
    env.TEST_POSTGRES_PASSWORD ?? env.POSTGRES_PASSWORD,
    env.TEST_POSTGRES_DB,
    env.POSTGRES_HOST ?? 'localhost',
    env.TEST_POSTGRES_PORT ?? '5433'
  )
}
