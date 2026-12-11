// Every value has a default, so the API starts without any environment variable.
// The overrides exist for Docker and for local runs.
export function loadConfig (env = process.env) {
  return {
    port: readPositiveInteger(env, 'PORT', 3000),
    logLevel: env.LOG_LEVEL || 'info',
    externalApi: {
      baseUrl: env.EXTERNAL_API_URL || 'https://echo-serv.tbxnet.com/v1/secret',
      // Public demo key, published in the challenge statement. In production it
      // would come from a secret manager, and the API would not start without it.
      apiKey: env.EXTERNAL_API_KEY || 'aSuperSecretKey',
      timeoutMs: readPositiveInteger(env, 'EXTERNAL_API_TIMEOUT_MS', 5000)
    },
    // Error responses point to the README heading that documents each error
    docs: {
      baseUrl: 'https://github.com/germanWalton/toolbox-fullstack-challenge'
    }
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
