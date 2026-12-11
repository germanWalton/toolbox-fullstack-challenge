// Errors that describe what failed, without any HTTP status: the service does
// not know the transport. The error handler decides how each one is answered.

export class FileNotFoundError extends Error {
  constructor (fileName) {
    super(`File ${fileName} does not exist in the external API`)
    this.name = 'FileNotFoundError'
    this.fileName = fileName
  }
}

// The message is answered to clients. upstreamReason says what the external API
// did (its status, or the network error with its host) and goes to the logs only.
export class UpstreamError extends Error {
  constructor (message, upstreamReason) {
    super(message)
    this.name = 'UpstreamError'
    if (upstreamReason) this.upstreamReason = upstreamReason
  }
}

export class UpstreamTimeoutError extends Error {
  constructor (message) {
    super(message)
    this.name = 'UpstreamTimeoutError'
  }
}
