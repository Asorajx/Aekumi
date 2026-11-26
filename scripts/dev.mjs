import { spawn } from 'node:child_process'
import electron from 'electron'
import { createServer } from 'vite'
import { buildBackend } from './build-backend.mjs'

// Starts Vite, builds the Electron files, then opens the app pointed at Vite.
const server = await createServer()
await server.listen()
await buildBackend()

const child = spawn(String(electron), ['.', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_URL: server.resolvedUrls.local[0] },
})
child.on('exit', async () => {
  await server.close()
  process.exit()
})
