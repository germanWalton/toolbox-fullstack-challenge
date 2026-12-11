import { RouteNotFoundError } from './not-found.js'

// The only module that writes error responses. Every error, wherever it starts,
// leaves here in the RFC 9457 Problem Details format.
//
// Express recognizes an error handler by its four parameters, so `next` stays
// in the signature.
export function errorHandler (err, req, res, next) {
  if (res.headersSent) return next(err)

  const problem = toProblem(err)
  // pino-http logs every request when it finishes. res.err attaches the error,
  // with its stack, to that same log line.
  if (problem.status >= 500) res.err = err
  res.status(problem.status).json(problem)
}

function toProblem (err) {
  if (err instanceof RouteNotFoundError) {
    return { type: 'about:blank', title: 'Not Found', status: 404, detail: err.message }
  }
  // Unexpected error: no detail, so nothing internal leaks. The logs keep it whole.
  return { type: 'about:blank', title: 'Internal Server Error', status: 500 }
}
