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

  it('does not reveal the framework in its headers', async () => {
    const response = await request(app).get('/unknown')

    expect(response.headers).not.to.have.property('x-powered-by')
  })
})
