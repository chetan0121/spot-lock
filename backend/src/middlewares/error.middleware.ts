import type { ErrorRequestHandler } from 'express'

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  void next
  const errorType = error instanceof Error ? error.name : 'UnknownError'
  console.error(`Unhandled API error (${errorType}).`)
  res.status(500).json({ error: 'Internal server error' })
}
