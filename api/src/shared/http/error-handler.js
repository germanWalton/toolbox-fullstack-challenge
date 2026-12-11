import { RouteNotFoundError } from './not-found.js'
import { ValidationError } from './validation-error.js'
import { FileNotFoundError, UpstreamError, UpstreamTimeoutError } from '../../files/files.errors.js'

const INTERNAL_SERVER_ERROR = { type: 'about:blank', title: 'Internal Server Error', status: 500 }

// The only module that writes error responses. Every error, wherever it starts,
// leaves here in the RFC 9457 Problem Details format. Each `type` points to the
// README heading that documents the error.
export function createErrorHandler ({ docsUrl }) {
  const problems = [
    [ValidationError, { type: `${docsUrl}#validation-error`, title: 'Invalid request parameters', status: 400 }],
    [FileNotFoundError, { type: `${docsUrl}#file-not-found`, title: 'File not found', status: 404 }],
    [RouteNotFoundError, { type: 'about:blank', title: 'Not Found', status: 404 }],
    [UpstreamError, { type: `${docsUrl}#upstream-error`, title: 'External service error', status: 502 }],
    [UpstreamTimeoutError, { type: `${docsUrl}#upstream-timeout`, title: 'External service timeout', status: 504 }]
  ]

  function toProblem (err) {
    const known = problems.find(([ErrorClass]) => err instanceof ErrorClass)
    // Unexpected error: no detail, so nothing internal leaks. The logs keep it whole.
    return known ? { ...known[1], detail: err.message } : INTERNAL_SERVER_ERROR
  }

  // Express recognizes an error handler by its four parameters, so `next` stays
  // in the signature.
  return function errorHandler (err, req, res, next) {
    if (res.headersSent) return next(err)

    const problem = toProblem(err)
    // pino-http logs every request when it finishes. res.err attaches the error,
    // with its stack, to that same log line.
    if (problem.status >= 500) res.err = err
    res.status(problem.status).json(problem)
  }
}
