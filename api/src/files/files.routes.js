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

  return router
}
