import { expect } from 'chai'
import { loadConfig } from '../../src/config.js'

describe('loadConfig', () => {
  it('starts with defaults when no environment variable is set', () => {
    expect(loadConfig({})).to.deep.equal({ port: 3000, logLevel: 'info' })
  })

  it('reads the overrides from the environment', () => {
    expect(loadConfig({ PORT: '8081', LOG_LEVEL: 'debug' })).to.deep.equal({ port: 8081, logLevel: 'debug' })
  })

  it('fails at startup when a number is not a positive integer', () => {
    expect(() => loadConfig({ PORT: 'abc' })).to.throw('PORT must be a positive integer, received "abc"')
    expect(() => loadConfig({ PORT: '0' })).to.throw('PORT must be a positive integer')
  })
})
