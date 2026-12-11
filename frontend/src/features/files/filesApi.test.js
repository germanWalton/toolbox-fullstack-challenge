import { getFileNames, getFilesData } from './filesApi'

// jsdom has no fetch: each test decides what the network answers
const jsonResponse = (status, body) => ({ ok: status < 400, status, json: async () => body })
const htmlResponse = (status) => ({
  ok: false,
  status,
  json: async () => { throw new SyntaxError('Unexpected token < in JSON at position 0') }
})

describe('getFilesData', () => {
  beforeEach(() => {
    global.fetch = jest.fn()
  })

  afterEach(() => {
    delete global.fetch
  })

  it('requests /files/data with the abort signal and returns the body', async () => {
    const files = [{ file: 'test3.csv', lines: [] }]
    fetch.mockResolvedValue(jsonResponse(200, files))
    const { signal } = new AbortController()

    expect(await getFilesData({ signal })).toEqual(files)
    expect(fetch).toHaveBeenCalledWith('/files/data', expect.objectContaining({ signal }))
  })

  it('requests a single file with fileName encoded in the query string', async () => {
    fetch.mockResolvedValue(jsonResponse(200, []))

    await getFilesData({ fileName: 'my file&x.csv' })

    expect(fetch).toHaveBeenCalledWith('/files/data?fileName=my%20file%26x.csv', expect.anything())
  })

  it('fails with a readable message when a 200 is not JSON, like a fallback HTML page', async () => {
    fetch.mockResolvedValue({ ...htmlResponse(200), ok: true })

    await expect(getFilesData()).rejects.toThrow('The server sent an unexpected response')
  })

  it('fails with a readable message when a 200 is JSON but not a list of files', async () => {
    fetch.mockResolvedValue(jsonResponse(200, null))

    await expect(getFilesData()).rejects.toThrow('The server sent an unexpected response')
  })

  it('fails with the detail of a Problem Details error', async () => {
    fetch.mockResolvedValue(jsonResponse(502, {
      type: 'https://example.test#upstream-error',
      title: 'External service error',
      status: 502,
      detail: 'Every file download failed'
    }))

    await expect(getFilesData()).rejects.toThrow('Every file download failed')
  })

  it('fails with the title when the problem has no detail', async () => {
    fetch.mockResolvedValue(jsonResponse(500, { type: 'about:blank', title: 'Internal Server Error', status: 500 }))

    await expect(getFilesData()).rejects.toThrow('Internal Server Error')
  })

  it('fails with a generic message when the error is not JSON, like a proxy HTML page', async () => {
    fetch.mockResolvedValue(htmlResponse(502))

    await expect(getFilesData()).rejects.toThrow('The server answered with status 502')
  })

  it('fails with a readable message when the server cannot be reached', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(getFilesData()).rejects.toThrow('Could not reach the server')
  })

  it('lets an aborted request fail as an abort, so it can be ignored', async () => {
    const abort = new Error('The operation was aborted')
    abort.name = 'AbortError'
    fetch.mockRejectedValue(abort)

    await expect(getFilesData()).rejects.toBe(abort)
  })
})

describe('getFileNames', () => {
  beforeEach(() => {
    global.fetch = jest.fn()
  })

  afterEach(() => {
    delete global.fetch
  })

  it('requests /files/list with the abort signal and returns the names', async () => {
    fetch.mockResolvedValue(jsonResponse(200, { files: ['test1.csv', 'test2.csv'] }))
    const { signal } = new AbortController()

    expect(await getFileNames({ signal })).toEqual(['test1.csv', 'test2.csv'])
    expect(fetch).toHaveBeenCalledWith('/files/list', expect.objectContaining({ signal }))
  })

  it('fails with a readable message when the answer is not a list of names', async () => {
    fetch.mockResolvedValue(jsonResponse(200, { files: 'test1.csv' }))

    await expect(getFileNames()).rejects.toThrow('The server sent an unexpected response')
  })
})
