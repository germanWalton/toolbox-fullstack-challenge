// Every value has a default, so the API starts without any environment variable.
// The overrides exist for Docker and for local runs.
export function loadConfig (env = process.env) {
  return {
    port: readPositiveInteger(env, 'PORT', 3000),
    logLevel: env.LOG_LEVEL || 'info'
  }
}

// Fails at startup instead of running with a value that makes no sense.
function readPositiveInteger (env, name, fallback) {
  const value = env[name]
  if (value === undefined || value === '') return fallback
  const number = Number(value)
  if (!Number.isInteger(number) || number <= 0) {
    throw new Error(`${name} must be a positive integer, received "${value}"`)
  }
  return number
}
