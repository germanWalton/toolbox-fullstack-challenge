import { expect } from 'chai'
import nock from 'nock'
import request from 'supertest'
import { createApp } from '../../src/app.js'
import { loadConfig } from '../../src/config.js'
import pino from 'pino'
import { createLogger } from '../../src/shared/logger.js'
import { readFileFixture, readListingFixture } from '../helpers/fixtures.js'

const ORIGIN = 'https://echo-serv.tbxnet.com'
const DOCS = 'https://github.com/germanWalton/toolbox-fullstack-challenge'
// The real error bodies of the external API
const FILE_ERROR_BODY = { code: 'API-500', message: 'File error', details: 'FILE_ERROR', status: 500 }
const NOT_FOUND_BODY = { code: 'SYS-ERR', message: 'Not Found', details: null, status: 404 }

const app = createApp({
  config: loadConfig({ EXTERNAL_API_TIMEOUT_MS: '50' }),
  logger: createLogger({ level: 'silent' })
})
// Only requests that carry the default API key match
const upstream = () => nock(ORIGIN, { reqheaders: { authorization: 'Bearer aSuperSecretKey' } })

function mockListing (files) {
  upstream().get('/v1/secret/files').reply(200, { files })
}

function mockFile (fileName) {
  upstream().get(`/v1/secret/file/${fileName}`).reply(200, readFileFixture(fileName), { 'Content-Type': 'text/csv' })
}

describe('GET /files/data', () => {
  it('answers the valid lines of the real files in JSON, skipping the ones that fail', async () => {
    const { files } = readListingFixture()
    mockListing(files)
    upstream().get('/v1/secret/file/test4.csv').reply(500, FILE_ERROR_BODY)
    upstream().get('/v1/secret/file/test5.csv').reply(404, NOT_FOUND_BODY)
    files.filter(fileName => !['test4.csv', 'test5.csv'].includes(fileName)).forEach(mockFile)

    const response = await request(app).get('/files/data')

    expect(response.status).to.equal(200)
    expect(response.headers['content-type']).to.equal('application/json; charset=utf-8')
    expect(response.body.map(({ file, lines }) => [file, lines.length])).to.deep.equal([
      ['test2.csv', 1],
      ['test3.csv', 2],
      ['test9.csv', 10]
    ])
    expect(response.body[1]).to.deep.equal({
      file: 'test3.csv',
      lines: [
        { text: 'mpEIsE', number: 8, hex: '826004f40e740902b3470a3c5a9a86ad' },
        { text: 'aVcLjjeyyZIpXFy', number: 762670327, hex: 'e7cbfd43edaed2392ec4aa370ecb4598' }
      ]
    })
  })

  it('answers an empty list when the external API has no files', async () => {
    mockListing([])

    const response = await request(app).get('/files/data')

    expect(response.status).to.equal(200)
    expect(response.body).to.deep.equal([])
  })

  it('answers a 502 problem, not a 401, when the external API rejects the API key', async () => {
    upstream().get('/v1/secret/files').reply(401, { code: 'SYS-ERR', message: 'Unauthorized' })

    const response = await request(app).get('/files/data')

    expect(response.status).to.equal(502)
    expect(response.headers['content-type']).to.equal('application/json; charset=utf-8')
    expect(response.body).to.deep.equal({
      type: `${DOCS}#upstream-error`,
      title: 'External service error',
      status: 502,
      detail: 'Could not fetch the file listing from the external API'
    })
  })

  it('answers a 502 problem when every download fails', async () => {
    mockListing(['test4.csv', 'test5.csv'])
    upstream().get('/v1/secret/file/test4.csv').reply(500, FILE_ERROR_BODY)
    upstream().get('/v1/secret/file/test5.csv').reply(404, NOT_FOUND_BODY)

    const response = await request(app).get('/files/data')

    expect(response.status).to.equal(502)
    expect(response.body).to.deep.equal({
      type: `${DOCS}#upstream-error`,
      title: 'External service error',
      status: 502,
      detail: 'Every file download failed'
    })
  })

  it('hides the network error from the client and keeps it in the logs', async () => {
    const lines = []
    const logged = createApp({
      config: loadConfig({ EXTERNAL_API_TIMEOUT_MS: '50' }),
      logger: pino({ level: 'info' }, { write: line => lines.push(line) })
    })
    upstream().get('/v1/secret/files').replyWithError({ code: 'ECONNREFUSED', message: 'connect ECONNREFUSED 10.0.0.7:443' })

    const response = await request(logged).get('/files/data')

    expect(response.status).to.equal(502)
    expect(response.body.detail).to.equal('Could not fetch the file listing from the external API')
    expect(JSON.stringify(response.body)).not.to.include('10.0.0.7')
    expect(lines.join('')).to.include('connect ECONNREFUSED 10.0.0.7:443')
  })

  it('answers a 504 problem when the listing does not arrive in time', async () => {
    upstream().get('/v1/secret/files').delay(200).reply(200, readListingFixture())

    const response = await request(app).get('/files/data')

    expect(response.status).to.equal(504)
    expect(response.body).to.deep.equal({
      type: `${DOCS}#upstream-timeout`,
      title: 'External service timeout',
      status: 504,
      detail: 'The external API did not answer in time for the file listing'
    })
  })

  it('answers a 504 problem when every download times out', async () => {
    mockListing(['test2.csv', 'test3.csv'])
    upstream().get('/v1/secret/file/test2.csv').delay(200).reply(200, 'late')
    upstream().get('/v1/secret/file/test3.csv').delay(200).reply(200, 'late')

    const response = await request(app).get('/files/data')

    expect(response.status).to.equal(504)
    expect(response.body.detail).to.equal('Every file download timed out')
  })
})

describe('GET /files/data?fileName=', () => {
  it('answers only the requested file, without listing', async () => {
    mockFile('test3.csv')

    const response = await request(app).get('/files/data').query({ fileName: 'test3.csv' })

    expect(response.status).to.equal(200)
    expect(response.body.map(({ file, lines }) => [file, lines.length])).to.deep.equal([['test3.csv', 2]])
    expect(nock.isDone()).to.equal(true)
  })

  it('accepts a file name with spaces, as the listing may return it', async () => {
    upstream().get('/v1/secret/file/ciudad%20nueva.csv').reply(200, readFileFixture('test3.csv').replace(/test3\.csv/g, 'ciudad nueva.csv'))

    const response = await request(app).get('/files/data').query({ fileName: 'ciudad nueva.csv' })

    expect(response.status).to.equal(200)
    expect(response.body.map(({ file }) => file)).to.deep.equal(['ciudad nueva.csv'])
  })

  it('answers an empty list when the file has no valid lines', async () => {
    mockFile('test1.csv')

    const response = await request(app).get('/files/data?fileName=test1.csv')

    expect(response.status).to.equal(200)
    expect(response.body).to.deep.equal([])
  })

  it('answers a 404 problem when the file does not exist in the external API', async () => {
    upstream().get('/v1/secret/file/test5.csv').reply(404, NOT_FOUND_BODY)

    const response = await request(app).get('/files/data?fileName=test5.csv')

    expect(response.status).to.equal(404)
    expect(response.headers['content-type']).to.equal('application/json; charset=utf-8')
    expect(response.body).to.deep.equal({
      type: `${DOCS}#file-not-found`,
      title: 'File not found',
      status: 404,
      detail: 'File test5.csv does not exist in the external API'
    })
  })

  it('answers a 502 problem when the requested file fails', async () => {
    upstream().get('/v1/secret/file/test4.csv').reply(500, FILE_ERROR_BODY)

    const response = await request(app).get('/files/data?fileName=test4.csv')

    expect(response.status).to.equal(502)
    expect(response.body.detail).to.equal('Could not fetch file test4.csv from the external API')
  })

  const invalid = [
    ['empty', '?fileName=', 'fileName must not be empty'],
    ['repeated', '?fileName=a.csv&fileName=b.csv', 'fileName must be sent once, as plain text'],
    ['an object', '?fileName[x]=1', 'fileName must be sent once, as plain text'],
    ['a path going up', '?fileName=..%2Fsecret.csv', 'fileName must be a .csv file name, without slashes or a leading dot']
  ]
  for (const [name, query, detail] of invalid) {
    it(`answers a 400 problem, without calling the external API, when fileName is ${name}`, async () => {
      const response = await request(app).get(`/files/data${query}`)

      expect(response.status).to.equal(400)
      expect(response.body).to.deep.equal({
        type: `${DOCS}#validation-error`,
        title: 'Invalid request parameters',
        status: 400,
        detail
      })
    })
  }
})
