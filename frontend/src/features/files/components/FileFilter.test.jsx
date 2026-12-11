import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FileFilter from './FileFilter'

describe('FileFilter', () => {
  it('offers "All files" and then every name', () => {
    render(<FileFilter names={['test1.csv', 'test2.csv']} value='' onChange={() => {}} />)

    const options = screen.getAllByRole('option')
    expect(options.map(option => [option.textContent, option.value])).toEqual([
      ['All files', ''],
      ['test1.csv', 'test1.csv'],
      ['test2.csv', 'test2.csv']
    ])
    expect(screen.getByRole('combobox', { name: 'Filter by file' })).toHaveValue('')
  })

  it('passes the chosen name to onChange, and "" for "All files"', async () => {
    const user = userEvent.setup()
    const onChange = jest.fn()
    render(<FileFilter names={['test1.csv', 'test2.csv']} value='test1.csv' onChange={onChange} />)

    await user.selectOptions(screen.getByRole('combobox'), 'test2.csv')
    await user.selectOptions(screen.getByRole('combobox'), 'All files')

    expect(onChange.mock.calls).toEqual([['test2.csv'], ['']])
  })
})
