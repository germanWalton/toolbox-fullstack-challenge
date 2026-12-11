import { expect } from 'chai'
import request from 'supertest'
import { createApp } from '../../src/app.js'
import { loadConfig } from '../../src/config.js'
import { createLogger } from '../../src/shared/logger.js'

describe('app', () => {
  const app = createApp({ config: loadConfig({}), logger: createLogger({ level: 'silent' }) })

  it('answers an unknown route with a 404 problem in JSON', async () => {
    const response = await request(app).get('/unknown?page=2')

    expect(response.status).to.equal(404)
    expect(response.headers['content-type']).to.equal('application/json; charset=utf-8')
    expect(response.body).to.deep.equal({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'No route matches GET /unknown'
    })
  })

  // Express answers OPTIONS on its own with 200 text/html and the body
  // "GET,HEAD": the only response that would not be JSON
  for (const path of ['/files/data', '/files/list']) {
    it(`answers OPTIONS ${path} with 204, no body and the allowed methods`, async () => {
      const response = await request(app).options(path)

      expect(response.status).to.equal(204)
      expect(response.headers.allow).to.equal('GET, HEAD')
      expect(response.headers).not.to.have.property('content-type')
      expect(response.text).to.equal('')
    })
  }

  it('answers OPTIONS on an unknown route with a 404 problem in JSON', async () => {
    const response = await request(app).options('/unknown')

    expect(response.status).to.equal(404)
    expect(response.headers['content-type']).to.equal('application/json; charset=utf-8')
  })

  it('does not reveal the framework in its headers', async () => {
    const response = await request(app).get('/unknown')

    expect(response.headers).not.to.have.property('x-powered-by')
  })
})
