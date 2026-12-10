// The project page and the libraries that Settings names. Only these addresses can be opened from the app, so a page cannot send it anywhere else.

export const WEBSITE = 'https://github.com/Asorajx/Aekumi'

export type Library = { name: string; purpose: string; licence: string; copyright: string; website: string }

// The libraries that are named in Settings. The notices of every package that is distributed with the app, these and the rest, are in
// assets/licenses/THIRD_PARTY_LICENSES.txt.
export const LIBRARIES: Library[] = [
  { name: 'React Flow', purpose: 'Interactive diagram canvas', licence: 'MIT', copyright: 'Copyright (c) 2019-2025 webkid GmbH', website: 'https://reactflow.dev' },
  { name: 'Dagre', purpose: 'Automatic diagram layout', licence: 'MIT', copyright: 'Copyright (c) 2012-2014 Chris Pettitt', website: 'https://github.com/dagrejs/dagre' },
  { name: 'Graphlib', purpose: 'Graph data structures and algorithms', licence: 'MIT', copyright: 'Copyright (c) 2012-2014 Chris Pettitt', website: 'https://github.com/dagrejs/graphlib' },
  { name: 'D3', purpose: 'Panning, zooming and dragging', licence: 'ISC and BSD 3-Clause', copyright: 'Copyright 2010-2026 Mike Bostock', website: 'https://d3js.org' },
  { name: 'Electron', purpose: 'Desktop application', licence: 'MIT', copyright: 'Copyright (c) Electron contributors', website: 'https://www.electronjs.org' },
  { name: 'React', purpose: 'User interface', licence: 'MIT', copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.', website: 'https://react.dev' },
  { name: 'Zod', purpose: 'Project data checks', licence: 'MIT', copyright: 'Copyright (c) 2025 Colin McDonnell', website: 'https://zod.dev' },
  { name: 'better-sqlite3', purpose: 'Project file storage', licence: 'MIT', copyright: 'Copyright (c) 2017 Joshua Wise', website: 'https://github.com/WiseLibs/better-sqlite3' },
  { name: 'electron-updater', purpose: 'Automatic updates', licence: 'MIT', copyright: 'Copyright (c) 2015 Loopline Systems', website: 'https://github.com/electron-userland/electron-builder' },
  { name: 'Inter', purpose: 'Typeface', licence: 'SIL OFL 1.1', copyright: 'Copyright 2016 The Inter Project Authors', website: 'https://rsms.me/inter' },
]

export const isKnownLink = (url: string) => url === WEBSITE || LIBRARIES.some((l) => l.website === url)
