import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

// Relative base so the built page loads from a file in Electron.
export default defineConfig({
  base: './',
  publicDir: 'assets',
  build: { outDir: 'dist/frontend' },
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
  test: { include: ['tests/**/*.test.ts'] },
})
