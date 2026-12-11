import axios from 'axios'
import { FileNotFoundError, UpstreamError, UpstreamTimeoutError } from './files.errors.js'

// The only module that speaks HTTP to the external API. It translates every
// upstream failure into an error without HTTP status: the upstream status, the
// host and the network error are never forwarded to our clients.
export function createFilesClient ({ baseUrl, apiKey, timeoutMs }) {
  const http = axios.create({
    baseURL: baseUrl,
    // axios waits forever by default: a hung upstream would hang our clients too
    timeout: timeoutMs,
    headers: { authorization: `Bearer ${apiKey}` }
  })

  async function listFiles () {
    const { data } = await send('the file listing', () => http.get('/files', { responseType: 'json' }))
    if (!isFileListing(data)) throw new UpstreamError('The external API returned an invalid file listing')
    return data.files
  }

  async function downloadFile (fileName) {
    const { data } = await send(
      `file ${fileName}`,
      () => http.get(`/file/${encodeURIComponent(fileName)}`, { responseType: 'text' }),
      () => new FileNotFoundError(fileName)
    )
    return data
  }

  return { listFiles, downloadFile }
}

async function send (resource, request, onNotFound) {
  try {
    return await request()
  } catch (error) {
    throw translate(error, resource, onNotFound)
  }
}

// The axios error is not attached to the new one: its config carries the API
// key, and it would end up in the logs.
function translate (error, resource, onNotFound) {
  if (!axios.isAxiosError(error)) return error

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new UpstreamTimeoutError(`The external API did not answer in time for ${resource}`)
  }
  const status = error.response?.status
  if (status === 404 && onNotFound) return onNotFound()
  const message = `Could not fetch ${resource} from the external API`
  if (status) return new UpstreamError(message, `The external API answered ${status} for ${resource}`)
  return new UpstreamError(message, `The external API could not be reached for ${resource}: ${error.message}`)
}

const isFileListing = (data) =>
  Array.isArray(data?.files) && data.files.every(fileName => typeof fileName === 'string')
