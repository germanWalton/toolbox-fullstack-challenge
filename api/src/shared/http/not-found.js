export class RouteNotFoundError extends Error {
  constructor (method, path) {
    super(`No route matches ${method} ${path}`)
    this.name = 'RouteNotFoundError'
  }
}

// It does not answer: it hands the error to the error handler, the only module
// that writes error responses.
export function notFound (req, res, next) {
  next(new RouteNotFoundError(req.method, req.path))
}
