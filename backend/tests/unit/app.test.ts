import { describe, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app.ts'

describe('application factory', () => {
  it('creates an app with JSON and cookie parsing middleware', async () => {
    const app = createApp()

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
    const firstApp = createApp()
    const secondApp = createApp()

    firstApp.get('/test', (_req, res) => {
      res.sendStatus(204)
    })

    await request(firstApp).get('/test').expect(204)
    await request(secondApp).get('/test').expect(404)
  })
})
