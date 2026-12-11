import express from 'express'
import pinoHttp from 'pino-http'
import { notFound } from './shared/http/not-found.js'
import { errorHandler } from './shared/http/error-handler.js'

// Builds the app and wires every dependency. It does not listen: server.js does,
// so tests exercise the app without starting the server.
export function createApp ({ logger }) {
  const app = express()
  app.disable('x-powered-by')
  app.use(pinoHttp({ logger, customLogLevel }))

  app.use(notFound)
  app.use(errorHandler)
  return app
}

// A 4xx is the client's mistake: the request is still logged, but not as an error.
function customLogLevel (req, res, err) {
  return err || res.statusCode >= 500 ? 'error' : 'info'
}
