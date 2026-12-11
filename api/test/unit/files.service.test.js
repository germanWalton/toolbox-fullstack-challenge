import { expect } from 'chai'
import { createFilesService } from '../../src/files/files.service.js'
import { FileNotFoundError, UpstreamError, UpstreamTimeoutError } from '../../src/files/files.errors.js'
import { rejectionOf } from '../helpers/rejection.js'

const HEX = '70ad29aacf0b690b0467fe2b2767f765'
const validFile = (name, text) => `file,text,number,hex\n${name},${text},1,${HEX}`
const invalidFile = (name) => `file,text,number,hex\n${name},broken`
const delayed = (ms, value) => new Promise(resolve => setTimeout(() => resolve(value), ms))

// A client with the same shape as the real one. Each file maps to its content,
// to an error it fails with, or to a promise for a slow download.
function createFakeClient ({ listing, files = {} }) {
  const downloaded = []
  return {
    downloaded,
    listFiles: async () => {
      if (listing instanceof Error) throw listing
      return listing
    },
    downloadFile: async (fileName) => {
      downloaded.push(fileName)
      const result = await files[fileName]
      if (result instanceof Error) throw result
      return result
    }
  }
}

function createFakeLogger () {
  const warnings = []
  return { warnings, warn: (fields, message) => warnings.push({ ...fields, message }) }
}

function createService (clientOptions) {
  const client = createFakeClient(clientOptions)
  const logger = createFakeLogger()
  return { client, logger, service: createFilesService({ client, logger }) }
}

describe('files service', () => {
  describe('getFilesData', () => {
    it('returns every file with its valid lines, in the listing order', async () => {
      const { service } = createService({
        listing: ['a.csv', 'b.csv'],
        // a.csv arrives last: the order still follows the listing
        files: { 'a.csv': delayed(20, validFile('a.csv', 'first')), 'b.csv': validFile('b.csv', 'second') }
      })

      expect(await service.getFilesData()).to.deep.equal([
        { file: 'a.csv', lines: [{ text: 'first', number: 1, hex: HEX }] },
        { file: 'b.csv', lines: [{ text: 'second', number: 1, hex: HEX }] }
      ])
    })

    it('skips a failed download, logs it and keeps the other files', async () => {
      const { service, logger } = createService({
        listing: ['a.csv', 'broken.csv', 'missing.csv'],
        files: {
          'a.csv': validFile('a.csv', 'first'),
          'broken.csv': new UpstreamError('The external API answered 500 for file broken.csv'),
          'missing.csv': new FileNotFoundError('missing.csv')
        }
      })

      const data = await service.getFilesData()

      expect(data.map(item => item.file)).to.deep.equal(['a.csv'])
      expect(logger.warnings.map(warning => warning.file)).to.deep.equal(['broken.csv', 'missing.csv'])
      expect(logger.warnings[0].reason).to.equal('The external API answered 500 for file broken.csv')
    })

    it('omits a file without valid lines', async () => {
      const { service } = createService({
        listing: ['a.csv', 'empty.csv', 'invalid.csv'],
        files: { 'a.csv': validFile('a.csv', 'first'), 'empty.csv': '', 'invalid.csv': invalidFile('invalid.csv') }
      })

      expect((await service.getFilesData()).map(item => item.file)).to.deep.equal(['a.csv'])
    })

    it('returns an empty list when every file downloads but none has valid lines', async () => {
      const { service } = createService({ listing: ['empty.csv'], files: { 'empty.csv': '' } })

      expect(await service.getFilesData()).to.deep.equal([])
    })

    it('returns an empty list, downloading nothing, when the listing is empty', async () => {
      const { service, client } = createService({ listing: [] })

      expect(await service.getFilesData()).to.deep.equal([])
      expect(client.downloaded).to.deep.equal([])
    })

    it('throws UpstreamError when every download fails', async () => {
      const { service } = createService({
        listing: ['a.csv', 'b.csv'],
        files: { 'a.csv': new UpstreamTimeoutError('timeout'), 'b.csv': new FileNotFoundError('b.csv') }
      })

      const error = await rejectionOf(service.getFilesData())
      expect(error).to.be.instanceOf(UpstreamError)
      expect(error.message).to.equal('Every file download failed')
    })

    it('throws UpstreamTimeoutError when every download timed out', async () => {
      const { service } = createService({
        listing: ['a.csv', 'b.csv'],
        files: { 'a.csv': new UpstreamTimeoutError('timeout'), 'b.csv': new UpstreamTimeoutError('timeout') }
      })

      const error = await rejectionOf(service.getFilesData())
      expect(error).to.be.instanceOf(UpstreamTimeoutError)
      expect(error.message).to.equal('Every file download timed out')
    })

    it('propagates a listing failure without downloading anything', async () => {
      const listingError = new UpstreamTimeoutError('The external API did not answer in time for the file listing')
      const { service, client } = createService({ listing: listingError })

      expect(await rejectionOf(service.getFilesData())).to.equal(listingError)
      expect(client.downloaded).to.deep.equal([])
    })

    it('rethrows an unexpected error instead of skipping the file as a failed download', async () => {
      const bug = new TypeError('Cannot read properties of undefined')
      const { service } = createService({
        listing: ['a.csv', 'b.csv'],
        files: { 'a.csv': validFile('a.csv', 'first'), 'b.csv': bug }
      })

      expect(await rejectionOf(service.getFilesData())).to.equal(bug)
    })
  })
})

describe('files service: listFiles', () => {
  it('returns the file names exactly as the external API lists them', async () => {
    const { service, client } = createService({ listing: ['test2.csv', 'test1.csv', 'test2.csv'] })

    expect(await service.listFiles()).to.deep.equal(['test2.csv', 'test1.csv', 'test2.csv'])
    expect(client.downloaded).to.deep.equal([])
  })

  it('fails with the listing error', async () => {
    const failure = new UpstreamTimeoutError('The external API did not answer in time for the file listing')
    const { service } = createService({ listing: failure })

    expect(await rejectionOf(service.listFiles())).to.equal(failure)
  })
})
