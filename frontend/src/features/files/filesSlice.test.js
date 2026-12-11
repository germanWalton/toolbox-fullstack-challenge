import * as filesApi from './filesApi'
import filesReducer, { fetchFilesData, selectFilesData, selectRows, STATUS } from './filesSlice'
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
  it('starts idle and empty', () => {
    expect(initialState.data).toEqual({ items: [], status: STATUS.IDLE, error: null })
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
