import { expect } from 'chai'
import nock from 'nock'
import { inspect } from 'util'
import { createFilesClient } from '../../src/files/files.client.js'
import { FileNotFoundError, UpstreamError, UpstreamTimeoutError } from '../../src/files/files.errors.js'
import { readFileFixture, readListingFixture } from '../helpers/fixtures.js'
import { rejectionOf } from '../helpers/rejection.js'

const ORIGIN = 'https://external-api.test'
const API_KEY = 'test-key'

// The real error bodies of the external API
const FILE_ERROR_BODY = { code: 'API-500', message: 'File error', details: 'FILE_ERROR', status: 500 }
const NOT_FOUND_BODY = { code: 'SYS-ERR', message: 'Not Found', details: null, status: 404 }

describe('files client', () => {
  const client = createFilesClient({ baseUrl: `${ORIGIN}/v1/secret`, apiKey: API_KEY, timeoutMs: 50 })
  // Only requests that carry the API key match
  const upstream = () => nock(ORIGIN, { reqheaders: { authorization: `Bearer ${API_KEY}` } })

  describe('listFiles', () => {
    it('returns the file names, sending the API key', async () => {
      upstream().get('/v1/secret/files').reply(200, readListingFixture())

      expect(await client.listFiles()).to.deep.equal(readListingFixture().files)
    })

    it('throws UpstreamError when the listing has an unexpected shape', async () => {
      upstream().get('/v1/secret/files').reply(200, { data: ['test1.csv'] })

      expect(await rejectionOf(client.listFiles())).to.be.instanceOf(UpstreamError)
    })

    it('throws UpstreamError when the listing is not JSON', async () => {
      upstream().get('/v1/secret/files').reply(200, 'not json')

      expect(await rejectionOf(client.listFiles())).to.be.instanceOf(UpstreamError)
    })

    it('throws UpstreamError, not FileNotFoundError, when the listing answers 404', async () => {
      upstream().get('/v1/secret/files').reply(404, NOT_FOUND_BODY)

      const error = await rejectionOf(client.listFiles())
      expect(error).to.be.instanceOf(UpstreamError)
      expect(error.message).to.equal('Could not fetch the file listing from the external API')
      expect(error.upstreamReason).to.equal('The external API answered 404 for the file listing')
    })

    it('throws UpstreamTimeoutError when the listing does not answer in time', async () => {
      upstream().get('/v1/secret/files').delay(200).reply(200, readListingFixture())

      expect(await rejectionOf(client.listFiles())).to.be.instanceOf(UpstreamTimeoutError)
    })
  })

  describe('downloadFile', () => {
    it('returns the file content as text, sending the API key', async () => {
      const csv = readFileFixture('test3.csv')
      upstream().get('/v1/secret/file/test3.csv').reply(200, csv, { 'Content-Type': 'text/csv' })

      expect(await client.downloadFile('test3.csv')).to.equal(csv)
    })

    it('encodes the file name in the URL', async () => {
      upstream().get('/v1/secret/file/my%20file.csv').reply(200, '')

      expect(await client.downloadFile('my file.csv')).to.equal('')
    })

    it('throws FileNotFoundError when the file does not exist', async () => {
      upstream().get('/v1/secret/file/test5.csv').reply(404, NOT_FOUND_BODY)

      const error = await rejectionOf(client.downloadFile('test5.csv'))
      expect(error).to.be.instanceOf(FileNotFoundError)
      expect(error.fileName).to.equal('test5.csv')
    })

    it('throws UpstreamError when the external API fails', async () => {
      upstream().get('/v1/secret/file/test4.csv').reply(500, FILE_ERROR_BODY)

      const error = await rejectionOf(client.downloadFile('test4.csv'))
      expect(error).to.be.instanceOf(UpstreamError)
      // The status stays in the reason for the logs, out of the message clients see
      expect(error.message).to.equal('Could not fetch file test4.csv from the external API')
      expect(error.upstreamReason).to.equal('The external API answered 500 for file test4.csv')
    })

    it('throws UpstreamError when the external API rejects the API key', async () => {
      nock(ORIGIN).get('/v1/secret/file/test3.csv').reply(401, { code: 'SYS-ERR', message: 'Unauthorized' })

      const wrongKeyClient = createFilesClient({ baseUrl: `${ORIGIN}/v1/secret`, apiKey: 'wrong', timeoutMs: 50 })
      expect(await rejectionOf(wrongKeyClient.downloadFile('test3.csv'))).to.be.instanceOf(UpstreamError)
    })

    it('throws UpstreamError when the external API cannot be reached', async () => {
      upstream().get('/v1/secret/file/test3.csv').replyWithError({ code: 'ENOTFOUND', message: 'getaddrinfo ENOTFOUND external-api.test' })

      const error = await rejectionOf(client.downloadFile('test3.csv'))
      expect(error).to.be.instanceOf(UpstreamError)
      // The host and the network error stay in the reason, for the logs only
      expect(error.message).to.equal('Could not fetch file test3.csv from the external API')
      expect(error.upstreamReason).to.equal('The external API could not be reached for file test3.csv: getaddrinfo ENOTFOUND external-api.test')
    })

    it('throws UpstreamTimeoutError when the file does not arrive in time', async () => {
      upstream().get('/v1/secret/file/test3.csv').delay(200).reply(200, 'late')

      expect(await rejectionOf(client.downloadFile('test3.csv'))).to.be.instanceOf(UpstreamTimeoutError)
    })

    it('never carries the API key in the error it throws, so the logs cannot leak it', async () => {
      upstream().get('/v1/secret/file/test4.csv').reply(500, FILE_ERROR_BODY)

      const error = await rejectionOf(client.downloadFile('test4.csv'))
      // Every level: the logger serializes nested properties too
      expect(inspect(error, { depth: Infinity })).not.to.include(API_KEY)
    })
  })
})
