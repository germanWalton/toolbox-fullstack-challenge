// The request has an invalid shape. It is the only error born in the HTTP
// layer: domain errors know nothing about requests.
export class ValidationError extends Error {
  constructor (message) {
    super(message)
    this.name = 'ValidationError'
  }
}
