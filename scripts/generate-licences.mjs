import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

// Writes assets/licenses/THIRD_PARTY_LICENSES.txt from the packages that are installed. Run it with npm run licences:generate whenever a package that
// ships with the app is added, removed or updated. It is never run by the build or the tests.
//
// A package ships when the code of the app imports it, or when a package that ships depends on it. Electron has its own notice, so it is left
// out, and so are type definitions (@types) and type-only imports. Anything that cannot be listed properly is reported rather than skipped.

const OUTPUT = 'assets/licenses/THIRD_PARTY_LICENSES.txt'
const SOURCES = ['frontend', 'shared', 'backend']
const NOT_LISTED = ['electron']

// Notes that belong to one package.
const NOTES = { 'better-sqlite3': 'It contains SQLite, which is in the public domain.' }

// Packages that come without a licence file. The copyright is the one in the header of their source files, and the licence text is the one of the
// package named, which is from the same owner and under the same licence. Each is reported when the notices are generated, so it is looked at again.
const WITHOUT_LICENCE_FILE = {
  'react-compiler-runtime': { copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.', textOf: 'react' },
  // The copyright is the author named in its package.json, as its source files have no header. The MIT text is the one of electron-updater, which uses it.
  'lazy-val': { copyright: 'Copyright (c) Vladimir Krivosheev', textOf: 'electron-updater' },
}

const HEADER = `Third-party software used by Aekumi: licence and copyright notices

Aekumi is built with the packages below. Each is listed with its version and its copyright notice, grouped by the licence it is distributed under. The full text of each licence follows its group.

Aekumi runs on Electron, Copyright (c) Electron contributors, whose licence and the licences of the Chromium components it contains are in the files LICENSE.electron.txt and LICENSES.chromium.html that are installed with the application.

Tools used only to build Aekumi, and type definitions, are not part of the application and are not listed.
`


/* =========================
   Finding the packages
   ========================= */

// The packages that the code of the app imports.
function importedPackages() {
  const found = new Set()
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name)
      if (entry.isDirectory()) walk(file)
      else if (/\.tsx?$/.test(entry.name)) {
        for (const [, name] of fs.readFileSync(file, 'utf8').matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
          if (name.startsWith('.') || name.startsWith('node:')) continue
          found.add(name.startsWith('@') ? name.split('/').slice(0, 2).join('/') : name.split('/')[0])
        }
      }
    }
  }
  SOURCES.forEach(walk)
  return [...found].filter((name) => !NOT_LISTED.includes(name))
}

// Those packages and everything they depend on, with what is known about each. A package that is not installed is a problem.
function shippedPackages(problems) {
  const packages = new Map()
  const visit = (name) => {
    if (packages.has(name) || name.startsWith('@types/')) return
    const folder = path.join('node_modules', name)
    if (!fs.existsSync(path.join(folder, 'package.json'))) {
      problems.errors.push(`${name} is needed but is not installed, so its notice cannot be written. Run npm install.`)
      return
    }
    const info = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'))
    packages.set(name, { name, folder, version: info.version, licence: info.license?.type ?? info.license })
    Object.keys(info.dependencies ?? {}).forEach(visit)
  }
  importedPackages().forEach(visit)
  return [...packages.values()].sort((a, b) => a.name.localeCompare(b.name))
}


/* =========================
   Reading the licences
   ========================= */

// The licence text of a package, without the lines that name the title and the copyright holders, and those lines apart from it.
function readLicence(pkg, problems) {
  const files = fs.readdirSync(pkg.folder).filter((f) => /^(licen[cs]e|copying)(\.[a-z]+)?$/i.test(f)).sort()
  const stand = WITHOUT_LICENCE_FILE[pkg.name]
  if (!files.length && stand) {
    problems.warnings.push(`${pkg.name} has no licence file. The licence of ${stand.textOf} and the copyright written in generate-licences.mjs are used.`)
    return { copyright: [stand.copyright], text: readLicence({ name: stand.textOf, folder: path.join('node_modules', stand.textOf) }, problems).text }
  }
  if (!files.length) {
    problems.errors.push(`${pkg.name} ${pkg.version} has no licence file.`)
    return null
  }
  if (files.length > 1) problems.warnings.push(`${pkg.name} has more than one licence file (${files.join(', ')}). ${files[0]} was used.`)
  const lines = fs.readFileSync(path.join(pkg.folder, files[0]), 'utf8').replace(/\r\n/g, '\n').trim().split('\n')
  const copyright = []
  // The title and the copyright lines are at the top. A line that starts with Copyright further down is part of the licence and stays.
  const text = lines.filter((line, i) => {
    if (i < 8 && /^\s*(copyright\b|all rights reserved)/i.test(line)) return copyright.push(line.trim()), false
    return !(i === 0 && /^.{0,40}licen[cs]e( \(.{1,20}\))?$/i.test(line.trim()))
  })
  if (!copyright.length) problems.warnings.push(`${pkg.name} has no copyright line in its licence file.`)
  return { copyright, text: text.join('\n').replace(/\n{3,}/g, '\n\n').trim() }
}


/* =========================
   Writing the notices
   ========================= */

// The text of the notices, and what is wrong with them. Packages with the same licence text are listed together, with the text once.
export function generate() {
  const problems = { errors: [], warnings: [] }
  const groups = new Map() // The text with its spacing made equal, then the group
  for (const pkg of shippedPackages(problems)) {
    const licence = readLicence(pkg, problems)
    if (!licence) continue
    if (!pkg.licence) problems.warnings.push(`${pkg.name} does not say which licence it is under in its package.json.`)
    const key = licence.text.replace(/\s+/g, ' ').toLowerCase()
    if (!groups.has(key)) groups.set(key, { text: licence.text, names: new Set(), members: [] })
    const group = groups.get(key)
    group.names.add(pkg.licence ?? 'Unknown licence')
    group.members.push(`- ${pkg.name} ${pkg.version}: ${licence.copyright.join(' ') || 'No copyright notice was found'}${NOTES[pkg.name] ? `\n  ${NOTES[pkg.name]}` : ''}`)
  }
  const parts = [HEADER]
  for (const group of [...groups.values()].sort((a, b) => [...a.names].join().localeCompare([...b.names].join()))) {
    const title = [...group.names].join(' / ')
    if (group.names.size > 1) problems.warnings.push(`Packages with the same licence text give different licences in their package.json (${title}).`)
    parts.push(`${title}\n${'='.repeat(title.length)}\n\n${group.members.join('\n')}\n\n${group.text}\n`)
  }
  return { text: parts.join('\n\n'), problems }
}


/* =========================
   Running it
   ========================= */

// Run directly (npm run licences:generate): write the file, and report anything that needs a look.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { text, problems } = generate()
  problems.warnings.forEach((w) => console.warn(`Check: ${w}`))
  if (problems.errors.length) {
    problems.errors.forEach((e) => console.error(`Error: ${e}`))
    console.error(`${OUTPUT} was not written.`)
    process.exit(1)
  }
  fs.writeFileSync(OUTPUT, text)
  console.log(`${OUTPUT} written${problems.warnings.length ? `, with ${problems.warnings.length} to check` : ''}.`)
}
