import { expect } from 'chai'
import nock from 'nock'
import request from 'supertest'
import { createApp } from '../../src/app.js'
import { loadConfig } from '../../src/config.js'
import { createLogger } from '../../src/shared/logger.js'
import { readListingFixture } from '../helpers/fixtures.js'

const ORIGIN = 'https://echo-serv.tbxnet.com'
const DOCS = 'https://github.com/germanWalton/toolbox-fullstack-challenge'

const app = createApp({
  config: loadConfig({ EXTERNAL_API_TIMEOUT_MS: '50' }),
  logger: createLogger({ level: 'silent' })
})
const upstream = () => nock(ORIGIN, { reqheaders: { authorization: 'Bearer aSuperSecretKey' } })

describe('GET /files/list', () => {
  it('answers the upstream file names as they are, without downloading any file', async () => {
    const listing = readListingFixture()
    upstream().get('/v1/secret/files').reply(200, listing)

    const response = await request(app).get('/files/list')

    expect(response.status).to.equal(200)
    expect(response.headers['content-type']).to.equal('application/json; charset=utf-8')
    expect(response.body).to.deep.equal({ files: listing.files })
    // nock answers no other request: a download attempt would have failed the call
    expect(nock.isDone()).to.equal(true)
  })

  it('answers a 502 problem when the listing fails', async () => {
    upstream().get('/v1/secret/files').reply(500, { code: 'API-500', message: 'Error' })

    const response = await request(app).get('/files/list')

    expect(response.status).to.equal(502)
    expect(response.body).to.deep.equal({
      type: `${DOCS}#upstream-error`,
      title: 'External service error',
      status: 502,
      detail: 'Could not fetch the file listing from the external API'
    })
  })

  it('answers a 504 problem when the listing does not arrive in time', async () => {
    upstream().get('/v1/secret/files').delay(200).reply(200, readListingFixture())

    const response = await request(app).get('/files/list')

    expect(response.status).to.equal(504)
    expect(response.body.type).to.equal(`${DOCS}#upstream-timeout`)
  })
})
