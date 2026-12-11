import express from 'express'
import { asyncHandler } from '../shared/http/async-handler.js'

// Each handler only calls the service and sends its result as JSON. Errors go
// to the error handler through asyncHandler.
export function createFilesRouter ({ service }) {
  const router = express.Router()

  router.get('/data', asyncHandler(async (req, res) => {
    res.json(await service.getFilesData())
  }))

  router.get('/list', asyncHandler(async (req, res) => {
    res.json({ files: await service.listFiles() })
  }))

  return router
}
