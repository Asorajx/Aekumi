import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Relative base so the built page loads from a file in Electron.
export default defineConfig({
  base: './',
  publicDir: 'assets',
  build: { outDir: 'dist/frontend' },
  plugins: [react()],
  test: { include: ['tests/**/*.test.ts'] },
})
