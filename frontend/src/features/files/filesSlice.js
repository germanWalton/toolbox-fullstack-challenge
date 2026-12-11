import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit'
import { getFilesData } from './filesApi'

export const STATUS = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed'
})

export const fetchFilesData = createAsyncThunk(
  'files/fetchData',
  // The signal lets the page cancel the request when it starts a newer one
  (_, { signal }) => getFilesData({ signal })
)

const initialState = {
  data: { items: [], status: STATUS.IDLE, error: null }
}

const filesSlice = createSlice({
  name: 'files',
  initialState,
  reducers: {},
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
  }
})

export default filesSlice.reducer

export const selectFilesData = (state) => state.files.data

// One row per line. Memoized so the same files always give the same array,
// which keeps react-redux from re-rendering on every store update.
export const selectRows = createSelector(
  (state) => state.files.data.items,
  (files) => files.flatMap(({ file, lines }) =>
    lines.map((line, index) => ({ id: `${file}-${index}`, file, ...line }))
  )
)
