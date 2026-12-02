import { describe, expect, it } from 'vitest'
import { generate } from '../../../scripts/generate-licences.mjs'
import notices from '../../../assets/licenses/THIRD_PARTY_LICENSES.txt?raw'
import { LIBRARIES, WEBSITE, isKnownLink } from '../../../shared/licences'


/* =========================
   Licences
   ========================= */

// The package.json of every installed package, by path.
const installed = import.meta.glob<{ version: string }>(['/node_modules/*/package.json', '/node_modules/@*/*/package.json'], { eager: true, import: 'default' })

describe('links', () => {
  it('opens the project page and the website of each library', () => {
    expect(isKnownLink(WEBSITE)).toBe(true)
    for (const library of LIBRARIES) expect(isKnownLink(library.website)).toBe(true)
  })

  it('refuses any other address', () => {
    expect(isKnownLink('https://reactflow.dev.example.com')).toBe(false)
    expect(isKnownLink('https://reactflow.dev/')).toBe(false)
    expect(isKnownLink('file:///C:/Windows')).toBe(false)
  })
})

describe('notices', () => {
  it('are the ones the installed packages give, so none is missing or out of date', () => {
    // When this fails, run npm run licences:generate and commit the file.
    const { text, problems } = generate()
    expect(problems.errors).toEqual([])
    expect(notices.replaceAll('\r\n', '\n')).toBe(text)
  })

  it('give the installed version of every package they list', () => {
    const listed = [...notices.matchAll(/^- (\S+) (\d+\.\d+\.\d+)/gm)]
    expect(listed.length).toBeGreaterThan(0)
    for (const [, name, version] of listed) {
      expect(installed[`/node_modules/${name}/package.json`]?.version, name).toBe(version)
    }
  })

  it('hold the copyright notice of each library named in Settings', () => {
    for (const library of LIBRARIES) expect(notices, library.name).toContain(library.copyright.replace(/^Copyright (\(c\) )?/, ''))
  })
})
