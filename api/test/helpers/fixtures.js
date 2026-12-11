import { readFileSync } from 'fs'

// Real responses captured from the external API on 2026-12-11. Tests assert on
// these files and never on the live API, whose content changes over time.
const fixture = (path) => readFileSync(new URL(`../fixtures/upstream/${path}`, import.meta.url), 'utf8')

export const readFileFixture = (fileName) => fixture(`file/${fileName}`)

export const readListingFixture = () => JSON.parse(fixture('files.json'))
