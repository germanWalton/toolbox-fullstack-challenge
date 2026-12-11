import { parseFileLines } from './files.parser.js'
import { FileNotFoundError, UpstreamError, UpstreamTimeoutError } from './files.errors.js'

// Decides what to download and what to answer when a download fails. It knows
// neither Express nor axios: it receives the client and the logger.
export function createFilesService ({ client, logger }) {
  async function getFilesData ({ fileName } = {}) {
    if (fileName !== undefined) return getFileData(fileName)

    const fileNames = await client.listFiles()
    // allSettled, not all: one broken file must not take down the whole
    // response. Results keep the listing order.
    const downloads = await Promise.allSettled(fileNames.map(fileName => client.downloadFile(fileName)))

    const files = []
    const failures = []
    for (const [index, download] of downloads.entries()) {
      const file = fileNames[index]
      if (download.status === 'fulfilled') {
        const lines = parseFileLines(download.value)
        if (lines.length > 0) files.push({ file, lines })
        continue
      }
      // Only upstream failures are skipped: a bug must not pass as a failed download
      if (!isUpstreamFailure(download.reason)) throw download.reason
      failures.push(download.reason)
      logger.warn({ file, reason: download.reason.upstreamReason ?? download.reason.message }, 'File download failed, skipping it')
    }

    // An empty list here would hide an outage: "no data" instead of "could not fetch it"
    if (fileNames.length > 0 && failures.length === fileNames.length) throw everyDownloadFailed(failures)
    return files
  }

  // The file is already known, so there is nothing to list. Here a failure is
  // the answer itself: it is not skipped.
  async function getFileData (fileName) {
    const lines = parseFileLines(await client.downloadFile(fileName))
    return lines.length > 0 ? [{ file: fileName, lines }] : []
  }

  // The names as the external API lists them, for clients to choose a file
  function listFiles () {
    return client.listFiles()
  }

  return { getFilesData, listFiles }
}

const isUpstreamFailure = (error) =>
  error instanceof FileNotFoundError || error instanceof UpstreamError || error instanceof UpstreamTimeoutError

function everyDownloadFailed (failures) {
  return failures.every(failure => failure instanceof UpstreamTimeoutError)
    ? new UpstreamTimeoutError('Every file download timed out')
    : new UpstreamError('Every file download failed')
}
