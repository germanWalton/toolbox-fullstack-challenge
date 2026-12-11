import { expect } from 'chai'
import { loadConfig } from '../../src/config.js'

describe('loadConfig', () => {
  it('starts with defaults when no environment variable is set', () => {
    expect(loadConfig({})).to.deep.equal({
      port: 3000,
      logLevel: 'info',
      externalApi: {
        baseUrl: 'https://echo-serv.tbxnet.com/v1/secret',
        apiKey: 'aSuperSecretKey',
        timeoutMs: 5000
      },
      docs: {
        baseUrl: 'https://github.com/germanWalton/toolbox-fullstack-challenge'
      }
    })
  })

  it('reads the overrides from the environment', () => {
    const config = loadConfig({
      PORT: '8081',
      LOG_LEVEL: 'debug',
      EXTERNAL_API_URL: 'http://localhost:4000/v1/secret',
      EXTERNAL_API_KEY: 'another-key',
      EXTERNAL_API_TIMEOUT_MS: '1500'
    })

    expect(config.port).to.equal(8081)
    expect(config.logLevel).to.equal('debug')
    expect(config.externalApi).to.deep.equal({
      baseUrl: 'http://localhost:4000/v1/secret',
      apiKey: 'another-key',
      timeoutMs: 1500
    })
  })

  it('fails at startup when a number is not a positive integer', () => {
    expect(() => loadConfig({ PORT: 'abc' })).to.throw('PORT must be a positive integer, received "abc"')
    expect(() => loadConfig({ PORT: '0' })).to.throw('PORT must be a positive integer')
    expect(() => loadConfig({ EXTERNAL_API_TIMEOUT_MS: '2.5' })).to.throw('EXTERNAL_API_TIMEOUT_MS must be a positive integer')
  })
})
