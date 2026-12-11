// Express 4 only forwards synchronous throws to the error handler. A rejected
// promise in an async handler would leave the request hanging with no response,
// so every async handler is wrapped to forward its rejection.
export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next)
