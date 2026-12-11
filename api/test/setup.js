import nock from 'nock'

// Root hooks for every test file: no test may reach the real network, so the
// suite stays green even when the external API is down.
export const mochaHooks = {
  beforeAll () {
    nock.disableNetConnect()
    // supertest binds the app to an ephemeral local port
    nock.enableNetConnect('127.0.0.1')
  },
  afterEach () {
    nock.cleanAll()
  },
  afterAll () {
    nock.enableNetConnect()
  }
}
