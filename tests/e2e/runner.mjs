// The sections of the end-to-end tests, and the one report that comes out of them.
//
// Each section opens its own app with its own settings folder and project file, so a section can be run on its own and one that fails does not
// change the next. Choose what to run with --only (section names or tags, separated by commas), skip some with --skip, and list them with --list.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const sections = []
let current = null
let checks = 0

// How long the apps of a section took to start, so the cost of starting one for each section can be seen.
export const startup = { count: 0, ms: 0 }

// The assertions of node, counted, so the report can say how many checks a section made.
export const check = new Proxy(assert, {
  apply: (target, self, args) => { checks++; return target(...args) },
  get: (target, name) => (typeof target[name] === 'function' ? (...args) => { checks++; return target[name](...args) } : target[name]),
})

// Adds a section. A tag such as quick puts it in a smaller run, for example --only quick.
export const section = (name, tags, run) => sections.push({ name, tags, run })

const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`

// The place in the test file where an error came from, with its line.
const whereIs = (error) => (String(error?.stack ?? '').match(/smoke\.mjs:\d+/) ?? ['unknown place'])[0]

// The values of --name a,b or --name=a,b, as a list.
const options = (name) => {
  const at = process.argv.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`))
  if (at < 0) return []
  const value = process.argv[at].includes('=') ? process.argv[at].split('=')[1] : (process.argv[at + 1] ?? '')
  return value.split(',').map((v) => v.trim()).filter(Boolean)
}

// Runs the chosen sections one after the other. before and after are called around each one, describe says what the window was like when a
// section failed.
export async function runSections({ before, after, describe }) {
  const chosen = options('only')
  const skipped = options('skip')
  const names = sections.map((s) => s.name)
  const unknown = [...chosen, ...skipped].filter((c) => !names.includes(c) && !sections.some((s) => s.tags.includes(c)))
  if (unknown.length) {
    console.error(`No section or tag called ${unknown.join(', ')}. The sections are: ${names.join(', ')}.`)
    process.exit(2)
  }
  const wanted = (s, list) => list.includes(s.name) || s.tags.some((t) => list.includes(t))
  const toRun = sections.filter((s) => (!chosen.length || wanted(s, chosen)) && !wanted(s, skipped))
  if (process.argv.includes('--list')) {
    for (const s of sections) console.log(`${s.name.padEnd(14)}${s.tags.join(', ')}`)
    return
  }

  const results = []
  const started = Date.now()
  const ordinaryTemporary = os.tmpdir()
  // A run that was stopped part-way leaves its folder, so those that are over an hour old are removed first.
  for (const name of fs.readdirSync(ordinaryTemporary)) {
    const old = path.join(ordinaryTemporary, name)
    try {
      if (/^aekumi-e2e-/.test(name) && Date.now() - fs.statSync(old).mtimeMs > 60 * 60 * 1000) fs.rmSync(old, { recursive: true, force: true })
    } catch {}
  }
  const runFolder = fs.mkdtempSync(path.join(ordinaryTemporary, 'aekumi-e2e-'))

  // An error that nothing caught ends the run, but the report of what happened so far is still written.
  const fatal = async (error) => {
    if (!current) throw error
    console.error(error)
    results.push({ name: current.name, status: 'failed', ms: Date.now() - current.at, checks, starts: startup.count, startMs: startup.ms, where: whereIs(error), message: `${String(error?.message ?? error).split('\n')[0]} (${await describe()})` })
    report(results, started, toRun)
    process.exit(1)
  }
  process.on('uncaughtException', fatal)
  process.on('unhandledRejection', fatal)

  for (const s of toRun) {
    current = { name: s.name, at: Date.now() }
    checks = 0
    startup.count = 0
    startup.ms = 0
    process.stdout.write(`> ${s.name}\n`)
    const result = { name: s.name, status: 'passed', ms: 0, checks: 0 }
    // The section has a temporary folder of its own, which is removed afterwards, so nothing a failed section leaves behind is seen by the next.
    // Its name is a number, because the name of a section in a path could match a name that a test looks for on the screen.
    const folder = path.join(runFolder, `s${toRun.indexOf(s)}`)
    fs.mkdirSync(folder)
    process.env.TEMP = process.env.TMP = folder
    try {
      await before(s.name)
      await s.run()
    } catch (error) {
      result.status = 'failed'
      result.where = whereIs(error)
      result.message = `${error?.message ?? error}`
      try { result.message += `\n(${await describe()})` } catch {}
    }
    try { await after(s.name) } catch {}
    process.env.TEMP = process.env.TMP = ordinaryTemporary
    fs.rmSync(folder, { recursive: true, force: true })
    result.ms = Date.now() - current.at
    result.checks = checks
    result.starts = startup.count
    result.startMs = startup.ms
    results.push(result)
    console.log(`${result.status === 'passed' ? 'ok  ' : 'FAIL'} ${s.name}  ${seconds(result.ms)}  ${checks} checks  ${startup.count} starts, ${seconds(startup.ms)}${result.status === 'failed' ? `  at ${result.where}` : ''}`)
    current = null
  }
  fs.rmSync(runFolder, { recursive: true, force: true })
  report(results, started, toRun)
  process.exit(results.some((r) => r.status === 'failed') ? 1 : 0)
}

// The report: what ran and how long it took, what failed and where, and the command that runs a failed section again.
function report(results, started, toRun) {
  const lines = ['', 'Section         Result  Time     Checks  Starts']
  for (const r of results) lines.push(`${r.name.padEnd(15)} ${r.status.padEnd(7)} ${seconds(r.ms).padEnd(8)} ${String(r.checks).padEnd(7)} ${r.starts} (${seconds(r.startMs ?? 0)})`)
  for (const s of toRun.filter((s) => !results.some((r) => r.name === s.name))) lines.push(`${s.name.padEnd(15)} not run`)
  const failed = results.filter((r) => r.status === 'failed')
  lines.push('', `${results.length - failed.length} passed, ${failed.length} failed, ${toRun.length - results.length} not run, ${results.reduce((n, r) => n + r.checks, 0)} checks in ${seconds(Date.now() - started)}`)
  lines.push(`Starting the apps took ${seconds(results.reduce((n, r) => n + (r.startMs ?? 0), 0))} of that, in ${results.reduce((n, r) => n + (r.starts ?? 0), 0)} starts`)
  for (const r of failed) {
    lines.push('', `FAILED ${r.name} at ${r.where}`, ...r.message.split('\n').slice(0, 14).map((l) => `  ${l}`), `  Run it again: node tests/e2e/smoke.mjs --only ${r.name}`)
  }
  console.log(lines.join('\n'))
}
