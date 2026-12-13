import express from 'express'
import { describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { errorHandler } from '../../src/middlewares/error.middleware.ts'

describe('error middleware', () => {
  it('returns a safe 500 JSON response without exposing error details', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = express()

    app.get('/boom', (_req, _res, next) => {
      next(new Error('secret database connection string leaked'))
    })
    app.use(errorHandler)

    const response = await request(app).get('/boom').expect(500)

    expect(response.body).toEqual({ error: 'Internal server error' })
    expect(consoleErrorSpy).toHaveBeenCalledOnce()
    consoleErrorSpy.mockRestore()
  })
})
