import express from 'express'
import pinoHttp from 'pino-http'
import { createFilesClient } from './files/files.client.js'
import { createFilesService } from './files/files.service.js'
import { createFilesRouter } from './files/files.routes.js'
import { notFound } from './shared/http/not-found.js'
import { createErrorHandler } from './shared/http/error-handler.js'

// Builds the app and wires every dependency: config → client → service →
// routes. It does not listen: server.js does, so tests exercise the app
// without starting the server.
export function createApp ({ config, logger }) {
  const client = createFilesClient(config.externalApi)
  const service = createFilesService({ client, logger })

  const app = express()
  app.disable('x-powered-by')
  app.use(pinoHttp({ logger, customLogLevel }))

  app.use('/files', createFilesRouter({ service }))

  app.use(notFound)
  app.use(createErrorHandler({ docsUrl: config.docs.baseUrl }))
  return app
}

// A 4xx is the client's mistake: the request is still logged, but not as an error.
function customLogLevel (req, res, err) {
  return err || res.statusCode >= 500 ? 'error' : 'info'
}
