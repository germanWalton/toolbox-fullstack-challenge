import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit'
import { getFileNames, getFilesData } from './filesApi'

export const STATUS = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed'
})

export const fetchFilesData = createAsyncThunk(
  'files/fetchData',
  // '' means every file. The signal lets the page cancel the request when the
  // filter changes before it answers.
  (fileName, { signal }) => getFilesData({ fileName: fileName || undefined, signal })
)

export const fetchFileNames = createAsyncThunk(
  'files/fetchNames',
  (_, { signal }) => getFileNames({ signal })
)

const initialState = {
  data: { items: [], status: STATUS.IDLE, error: null },
  // Its own state: if the list fails, the table still works
  names: { items: [], status: STATUS.IDLE },
  // Next to the data it produced, so the filter and the table always agree
  selectedFileName: ''
}

const filesSlice = createSlice({
  name: 'files',
  initialState,
  reducers: {
    fileSelected (state, action) {
      state.selectedFileName = action.payload
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchFilesData.pending, (state) => {
        state.data.status = STATUS.LOADING
        state.data.error = null
      })
      .addCase(fetchFilesData.fulfilled, (state, action) => {
        state.data.status = STATUS.SUCCEEDED
        state.data.items = action.payload
      })
      .addCase(fetchFilesData.rejected, (state, action) => {
        // An aborted request was replaced by a newer one that owns the state
        if (action.meta.aborted) return
        state.data.status = STATUS.FAILED
        state.data.error = action.error.message
      })
      .addCase(fetchFileNames.pending, (state) => {
        state.names.status = STATUS.LOADING
      })
      .addCase(fetchFileNames.fulfilled, (state, action) => {
        state.names.status = STATUS.SUCCEEDED
        state.names.items = action.payload
      })
      .addCase(fetchFileNames.rejected, (state, action) => {
        if (action.meta.aborted) return
        // No error message: the filter just offers "All files"
        state.names.status = STATUS.FAILED
        state.names.items = []
      })
  }
})

export const { fileSelected } = filesSlice.actions
export default filesSlice.reducer

export const selectFilesData = (state) => state.files.data
export const selectFileNames = (state) => state.files.names.items
export const selectSelectedFileName = (state) => state.files.selectedFileName

// One row per line. Memoized so the same files always give the same array,
// which keeps react-redux from re-rendering on every store update.
export const selectRows = createSelector(
  (state) => state.files.data.items,
  (files) => files.flatMap(({ file, lines }) =>
    lines.map((line, index) => ({ id: `${file}-${index}`, file, ...line }))
  )
)
