import { configureStore } from '@reduxjs/toolkit'
import filesReducer from '../features/files/filesSlice'

// A factory, so each test gets its own store
export const createAppStore = () => configureStore({
  reducer: { files: filesReducer }
})
