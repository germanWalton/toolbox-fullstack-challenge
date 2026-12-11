import { render } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createAppStore } from '../app/store'

// Renders with a real store, so tests go through the same reducers as the app
export const renderWithStore = (ui, store = createAppStore()) => ({
  store,
  ...render(<Provider store={store}>{ui}</Provider>)
})
