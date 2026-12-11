// Errors that describe what failed, without any HTTP status: the service does
// not know the transport. The error handler decides how each one is answered.

export class FileNotFoundError extends Error {
  constructor (fileName) {
    super(`File ${fileName} does not exist in the external API`)
    this.name = 'FileNotFoundError'
    this.fileName = fileName
  }
}

export class UpstreamError extends Error {
  constructor (message) {
    super(message)
    this.name = 'UpstreamError'
  }
}

export class UpstreamTimeoutError extends Error {
  constructor (message) {
    super(message)
    this.name = 'UpstreamTimeoutError'
  }
}
