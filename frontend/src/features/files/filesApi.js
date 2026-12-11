// The only module that knows the API URLs and turns failures into readable messages

const UNEXPECTED_RESPONSE = 'The server sent an unexpected response'

const readErrorMessage = async (response) => {
  try {
    const problem = await response.json()
    const message = problem && (problem.detail || problem.title)
    if (message) return message
  } catch {
    // Not JSON, for example the HTML error page of a proxy
  }
  return `The server answered with status ${response.status}`
}

const request = async (url, { signal } = {}) => {
  let response
  try {
    response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  } catch (error) {
    // An abort is not a failure: the caller started a newer request
    if (error.name === 'AbortError') throw error
    throw new Error('Could not reach the server')
  }

  if (!response.ok) throw new Error(await readErrorMessage(response))

  try {
    return await response.json()
  } catch {
    // A 200 that is not JSON, for example a proxy's fallback HTML page
    throw new Error(UNEXPECTED_RESPONSE)
  }
}

// The shape is checked at the boundary, so the store only ever holds lists
export const getFilesData = async ({ fileName, signal } = {}) => {
  const url = fileName ? `/files/data?fileName=${encodeURIComponent(fileName)}` : '/files/data'
  const files = await request(url, { signal })
  if (!Array.isArray(files)) throw new Error(UNEXPECTED_RESPONSE)
  return files
}

export const getFileNames = async ({ signal } = {}) => {
  const body = await request('/files/list', { signal })
  const names = body && body.files
  if (!Array.isArray(names) || !names.every(name => typeof name === 'string')) {
    throw new Error(UNEXPECTED_RESPONSE)
  }
  return names
}
