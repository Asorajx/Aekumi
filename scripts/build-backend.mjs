import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

// Electron and the native database module are left out of the bundle. Everything else is included.
export const buildBackend = () =>
  Promise.all(
    ['main', 'preload'].map((name) =>
      build({
        entryPoints: [`backend/${name}.ts`],
        outfile: `dist/backend/${name}.cjs`,
        bundle: true,
        platform: 'node',
        format: 'cjs',
        external: ['electron', 'better-sqlite3'],
      }),
    ),
  )

// Run directly (npm run build): build once.
if (import.meta.url === pathToFileURL(process.argv[1]).href) await buildBackend()
