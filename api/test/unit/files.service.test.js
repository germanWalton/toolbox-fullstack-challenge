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
          'broken.csv': new UpstreamError('Could not fetch file broken.csv from the external API', 'The external API answered 500 for file broken.csv'),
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

describe('files service: getFilesData with a fileName', () => {
  it('downloads only that file, without listing', async () => {
    const { service, client } = createService({
      listing: new Error('the listing must not be requested'),
      files: { 'b.csv': validFile('b.csv', 'beta') }
    })

    expect(await service.getFilesData({ fileName: 'b.csv' })).to.deep.equal([
      { file: 'b.csv', lines: [{ text: 'beta', number: 1, hex: HEX }] }
    ])
    expect(client.downloaded).to.deep.equal(['b.csv'])
  })

  it('answers an empty list when the file has no valid lines', async () => {
    const { service } = createService({ listing: [], files: { 'b.csv': invalidFile('b.csv') } })

    expect(await service.getFilesData({ fileName: 'b.csv' })).to.deep.equal([])
  })

  it('fails with FileNotFoundError when the file does not exist, instead of skipping it', async () => {
    const notFound = new FileNotFoundError('missing.csv')
    const { service, logger } = createService({ listing: [], files: { 'missing.csv': notFound } })

    expect(await rejectionOf(service.getFilesData({ fileName: 'missing.csv' }))).to.equal(notFound)
    expect(logger.warnings).to.deep.equal([])
  })

  it('fails with the download error when the file fails', async () => {
    const failure = new UpstreamError('The external API answered 500 for file b.csv')
    const { service } = createService({ listing: [], files: { 'b.csv': failure } })

    expect(await rejectionOf(service.getFilesData({ fileName: 'b.csv' }))).to.equal(failure)
  })
})
