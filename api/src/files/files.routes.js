import express from 'express'
import { asyncHandler } from '../shared/http/async-handler.js'
import { validateFilesQuery } from './files.validation.js'

// Each handler only calls the service and sends its result as JSON. Errors go
// to the error handler through asyncHandler.
export function createFilesRouter ({ service }) {
  const router = express.Router()

  // Validation runs first: the handler only receives a valid query
  router.get('/data', validateFilesQuery, asyncHandler(async (req, res) => {
    res.json(await service.getFilesData(res.locals.filesQuery))
  }))

  router.get('/list', asyncHandler(async (req, res) => {
    res.json({ files: await service.listFiles() })
  }))

  // Express would answer OPTIONS itself with 200 text/html and the body
  // "GET,HEAD". A 204 has no body, so every response stays JSON or empty.
  router.options(['/data', '/list'], (req, res) => {
    res.set('Allow', 'GET, HEAD').status(204).end()
  })

  return router
}
