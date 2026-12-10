# Aekumi

**Download:** get the latest installer from the [Releases page](https://github.com/Asorajx/Aekumi/releases).

Aekumi is a desktop app for designing software systems and planning the work to build them. It brings diagrams and a Scrumban board together on one shared model, so you define a system once and reuse it everywhere.

Each project is stored in a single file on your computer.

## Overview

Aekumi has two views of one project. In Model, you draw class, architecture, use case, sequence and wireframe diagrams. Each element, such as a class, a container or an actor, is defined once in the project and can appear on any diagram that suits it. In Board, you plan work on a Scrumban board with the columns Backlog, Ready, In Progress, Review and Done, and link each task to the elements it builds.

The board works on its own, so a project does not need any diagrams.

## Goals

- Define each element once and reuse it on every diagram
- Keep the design and the planned work together
- Keep each project in a single file on the user's computer
- Make editing quick, directly on the diagram
- Keep the interface small and familiar

## Features

- Desktop application for Windows
- Class, architecture, use case, sequence and wireframe diagrams
- Elements shared between diagrams
- Connections that snap to anchor points, with rules for which elements can be linked
- Names and attributes edited directly on the diagram
- Copy and paste for elements and the connections between them
- A page that grows with the diagram, with an optional grid and snap to grid
- Automatic arrangement of a diagram or of the boxes picked
- Wireframes made of screens and parts, with events between screens and a full screen present mode
- A tree of diagrams and their elements, with search
- Scrumban board with tasks linked to diagram elements
- Undo and redo for every change
- Save, Save as and a list of recent projects
- Templates: the project, a diagram or an element as text that can be copied, changed and pasted back, with a guide to give to an AI
- Export of a diagram as PNG, JPEG or SVG
- Light and dark modes with a choice of colours

## Technology Stack

| Technology | Purpose |
| --- | --- |
| Electron | Desktop window and installer |
| React | Application interface |
| TypeScript | Logic and type safety |
| CSS | Styling and design tokens |
| Vite | Development server and production build |
| React Flow | Diagram canvas |
| SQLite | Project file storage |
| Zod | Checking that stored data has the right shape |
| Vitest, Playwright | Unit tests and the end-to-end test |
| electron-builder | Windows installer |

## Getting started

To run Aekumi locally, clone or download the repository and follow the steps below.

You'll need Node.js 24 and npm. Nothing else needs installing, because Electron and the database module come prebuilt. Open a terminal in the project folder.

Install the dependencies:

```bash
npm install
```

Start the desktop application:

```bash
npm run dev
```

Other useful commands:

```bash
npm run dev:web   # run only the interface in a browser, with sample data
npm run build     # type-check and build
npm test          # unit tests, then the end-to-end test
npm run test:unit # unit tests only
npm run pack      # build an unpacked app to try
npm run dist      # build the Windows installer
npm run licences:generate  # rewrite the third-party licence notices
```

Run `npm run licences:generate` when a package that ships with the app is added, removed or updated, then commit `assets/licenses/THIRD_PARTY_LICENSES.txt`. The unit tests fail when the file is out of date.

If PowerShell blocks npm, use `npm.cmd` instead of `npm`.

## Documentation

User manual: [USER_MANUAL.md](docs/USER_MANUAL.md)

Testing: [TESTING.md](tests/TESTING.md)

Full project report: [P07-aekumi.md](docs/P07-aekumi.md)
