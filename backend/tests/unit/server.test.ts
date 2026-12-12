import { afterEach, describe, expect, it, vi } from 'vitest'

type ServerStartup = {
  connectDatabase: () => Promise<void>
  listen: () => void
}

const mockedModules = [
  '../../src/app.ts',
  '../../src/config/env.ts',
  '../../src/modules/auth/auth.routes.ts',
  '../../src/startup.ts',
  '../../src/utils/prisma.ts',
]

function mockServer(startServer: ReturnType<typeof vi.fn>) {
  const port = 3140
  const frontendOrigin = 'http://localhost:5173'
  const jwtSecret = 'server-unit-test-secret-that-is-long-enough'
  const authRouter = { router: true }
  const appListen = vi.fn((_port: number, onListening: () => void) => onListening())
  const createApp = vi.fn(() => ({ listen: appListen }))
  const createAuthRouter = vi.fn(() => authRouter)
  const prisma = {
    $connect: vi.fn().mockResolvedValue(undefined),
    $queryRaw: vi.fn().mockResolvedValue(undefined),
  }

  vi.doMock('../../src/app.ts', () => ({ createApp }))
  vi.doMock('../../src/config/env.ts', () => ({
    env: { PORT: port, FRONTEND_ORIGIN: frontendOrigin, JWT_SECRET: jwtSecret },
  }))
  vi.doMock('../../src/modules/auth/auth.routes.ts', () => ({ createAuthRouter }))
  vi.doMock('../../src/startup.ts', () => ({ startServer }))
  vi.doMock('../../src/utils/prisma.ts', () => ({ prisma }))

  return {
    appListen,
    createApp,
    createAuthRouter,
    frontendOrigin,
    jwtSecret,
    port,
    prisma,
  }
}

afterEach(() => {
  for (const modulePath of mockedModules) {
    vi.doUnmock(modulePath)
  }
  vi.resetModules()
  vi.restoreAllMocks()
})

describe('API server entry point', () => {
  it('wires configured dependencies and starts listening after database connection', async () => {
    const startServer = vi.fn(async ({ connectDatabase, listen }: ServerStartup) => {
      await connectDatabase()
      listen()
    })
    const server = mockServer(startServer)
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})

    await import('../../src/server.ts')

    expect(server.createAuthRouter).toHaveBeenCalledWith({
      prisma: server.prisma,
      jwtSecret: server.jwtSecret,
      isProduction: false,
    })
    expect(server.createApp).toHaveBeenCalledWith(
      expect.objectContaining({
        frontendOrigin: server.frontendOrigin,
        authRouter: { router: true },
      })
    )
    expect(server.prisma.$connect).toHaveBeenCalledOnce()
    expect(server.appListen).toHaveBeenCalledOnce()
    expect(server.appListen).toHaveBeenCalledWith(server.port, expect.any(Function))
    expect(log).toHaveBeenCalledWith(`API server listening on port ${server.port}.`)
  })

  it('logs a safe error and exits when startup fails', async () => {
    const startServer = vi.fn().mockRejectedValue(new Error('database connection details'))
    const server = mockServer(startServer)
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never)

    await import('../../src/server.ts')

    expect(server.appListen).not.toHaveBeenCalled()
    expect(errorLog).toHaveBeenCalledWith(
      'API startup failed: database connection was unsuccessful (Error).'
    )
    expect(exit).toHaveBeenCalledWith(1)
  })
})
