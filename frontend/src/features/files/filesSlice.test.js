import * as filesApi from './filesApi'
import filesReducer, {
  fetchFileNames, fetchFilesData, fileSelected, selectFileNames, selectFilesData, selectRows, selectSelectedFileName, STATUS
} from './filesSlice'
import { createAppStore } from '../../app/store'

jest.mock('./filesApi')

const HEX = '70ad29aacf0b690b0467fe2b2767f765'
const files = [
  { file: 'test2.csv', lines: [{ text: 'a', number: 1, hex: HEX }] },
  { file: 'test3.csv', lines: [{ text: 'b', number: 2, hex: HEX }, { text: 'c', number: 3, hex: HEX }] }
]

const abortError = () => Object.assign(new Error('Aborted'), { name: 'AbortError' })
const initialState = filesReducer(undefined, { type: 'init' })
const stateWith = (data) => ({ files: { ...initialState, data: { ...initialState.data, ...data } } })

describe('filesSlice', () => {
  it('starts idle and empty, with every file selected', () => {
    expect(initialState).toEqual({
      data: { items: [], status: STATUS.IDLE, error: null },
      names: { items: [], status: STATUS.IDLE },
      selectedFileName: ''
    })
  })

  it('remembers the selected file', () => {
    const state = filesReducer(initialState, fileSelected('test3.csv'))

    expect(selectSelectedFileName({ files: state })).toBe('test3.csv')
  })

  it('requests one file when a name is given and every file when it is empty', async () => {
    filesApi.getFilesData.mockResolvedValue([])
    const store = createAppStore()

    await store.dispatch(fetchFilesData('test3.csv'))
    await store.dispatch(fetchFilesData(''))

    expect(filesApi.getFilesData.mock.calls.map(([options]) => options.fileName)).toEqual(['test3.csv', undefined])
  })

  describe('file names', () => {
    it('keeps the names when the list loads', () => {
      const loading = filesReducer(initialState, fetchFileNames.pending('request-1'))
      expect(loading.names.status).toBe(STATUS.LOADING)

      const state = filesReducer(loading, fetchFileNames.fulfilled(['test1.csv', 'test2.csv'], 'request-1'))

      expect(selectFileNames({ files: state })).toEqual(['test1.csv', 'test2.csv'])
      expect(state.names.status).toBe(STATUS.SUCCEEDED)
    })

    it('keeps no names when the list fails, without touching the table data', () => {
      const withData = filesReducer(initialState, fetchFilesData.fulfilled(files, 'request-1'))

      const state = filesReducer(withData, fetchFileNames.rejected(new Error('boom'), 'request-2'))

      expect(state.names).toEqual({ items: [], status: STATUS.FAILED })
      expect(state.data).toBe(withData.data)
    })
  })

  it('is loading while the request runs, without the previous error', () => {
    const failed = { ...initialState, data: { items: [], status: STATUS.FAILED, error: 'boom' } }

    const state = filesReducer(failed, fetchFilesData.pending('request-1'))

    expect(state.data.status).toBe(STATUS.LOADING)
    expect(state.data.error).toBeNull()
  })

  it('keeps the files exactly as the API returns them', () => {
    const state = filesReducer(initialState, fetchFilesData.fulfilled(files, 'request-1'))

    expect(state.data).toEqual({ items: files, status: STATUS.SUCCEEDED, error: null })
  })

  it('keeps the error message when the request fails', () => {
    const state = filesReducer(initialState, fetchFilesData.rejected(new Error('Every file download failed'), 'request-1'))

    expect(state.data.status).toBe(STATUS.FAILED)
    expect(state.data.error).toBe('Every file download failed')
  })

  it('ignores the rejection of an aborted request', () => {
    const loading = filesReducer(initialState, fetchFilesData.pending('request-2'))

    const state = filesReducer(loading, fetchFilesData.rejected(abortError(), 'request-1'))

    expect(state).toBe(loading)
  })

  it('does not let an aborted request overwrite the next one in a real store', async () => {
    // The first request only ends when it is aborted; the second one succeeds
    filesApi.getFilesData
      .mockImplementationOnce(({ signal }) => new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(abortError()))
      }))
      .mockResolvedValueOnce(files)
    const store = createAppStore()

    const first = store.dispatch(fetchFilesData())
    first.abort()
    const second = store.dispatch(fetchFilesData())
    expect(selectFilesData(store.getState()).status).toBe(STATUS.LOADING)

    await Promise.all([first, second])
    expect(selectFilesData(store.getState())).toEqual({ items: files, status: STATUS.SUCCEEDED, error: null })
  })

  describe('selectRows', () => {
    it('turns every line into a table row with its file name', () => {
      expect(selectRows(stateWith({ items: files }))).toEqual([
        { id: 'test2.csv-0', file: 'test2.csv', text: 'a', number: 1, hex: HEX },
        { id: 'test3.csv-0', file: 'test3.csv', text: 'b', number: 2, hex: HEX },
        { id: 'test3.csv-1', file: 'test3.csv', text: 'c', number: 3, hex: HEX }
      ])
    })

    it('returns the same array while the files do not change', () => {
      const state = stateWith({ items: files })

      expect(selectRows(state)).toBe(selectRows(state))
    })
  })
})
