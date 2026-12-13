import { describe, expect, it } from 'vitest'
import request from 'supertest'
import { Router } from 'express'
import { createApp } from '../../src/app.ts'

describe('application factory', () => {
  it('creates an app with JSON and cookie parsing middleware', async () => {
    const app = createApp({ checkDatabase: async () => {} })

    app.post('/test', (req, res) => {
      res.json({
        body: req.body,
        cookies: req.cookies,
      })
    })

    await request(app)
      .post('/test')
      .set('Cookie', 'session=abc')
      .send({ active: true })
      .expect(200, {
        body: { active: true },
        cookies: { session: 'abc' },
      })
  })

  it('returns a fresh app instance for each call', async () => {
    const firstApp = createApp({ checkDatabase: async () => {} })
    const secondApp = createApp({ checkDatabase: async () => {} })

    firstApp.get('/test', (_req, res) => {
      res.sendStatus(204)
    })

    await request(firstApp).get('/test').expect(204)
    await request(secondApp).get('/test').expect(404)
  })

  it('allows state-changing requests only from the configured frontend origin', async () => {
    const frontendOrigin = 'http://localhost:5173'
    let routeReached = false
    const app = createApp({
      checkDatabase: async () => {},
      frontendOrigin,
    })

    app.post('/test', (_req, res) => {
      routeReached = true
      res.sendStatus(204)
    })

    await request(app)
      .post('/test')
      .set('Origin', 'http://attacker.example')
      .expect(403, { error: 'Request origin is not allowed' })
    expect(routeReached).toBe(false)

    await request(app)
      .post('/test')
      .set('Origin', frontendOrigin)
      .expect(204)
      .expect('Access-Control-Allow-Origin', frontendOrigin)
      .expect('Access-Control-Allow-Credentials', 'true')
    expect(routeReached).toBe(true)
  })

  it('mounts the injected auth router under the API auth path', async () => {
    const authRouter = Router()
    authRouter.post('/register', (_req, res) => {
      res.sendStatus(201)
    })
    authRouter.post('/login', (_req, res) => {
      res.sendStatus(200)
    })
    const app = createApp({
      checkDatabase: async () => {},
      frontendOrigin: 'http://localhost:5173',
      authRouter,
    })

    await request(app)
      .post('/api/auth/register')
      .set('Origin', 'http://localhost:5173')
      .expect(201)

    await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .expect(200)
  })

  it('mounts injected events and bookings routers under their API paths', async () => {
    const eventsRouter = Router()
    eventsRouter.get('/', (_req, res) => {
      res.sendStatus(200)
    })
    const bookingsRouter = Router()
    bookingsRouter.get('/me', (_req, res) => {
      res.sendStatus(200)
    })

    const app = createApp({
      checkDatabase: async () => {},
      frontendOrigin: 'http://localhost:5173',
      eventsRouter,
      bookingsRouter,
    })

    await request(app).get('/api/events').expect(200)
    await request(app).get('/api/bookings/me').expect(200)
  })
})
