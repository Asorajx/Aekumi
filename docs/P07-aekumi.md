# Project 07 - Aekumi

Duration: 26 November - 10 December 2026

Source code: [github.com/Asorajx/Aekumi](https://github.com/Asorajx/Aekumi)

## 1. Overview

Aekumi is a Windows desktop app for designing software systems and planning the work to build them.

It brings class, architecture, use case, sequence and wireframe diagrams together with a Scrumban board, on one shared model. Each project is stored in a single file on the user's computer.

### 1.1 Problem

Software design is often spread across separate drawings. A class drawn on one diagram has to be drawn again on the next, and when it is renamed, every copy has to be found and changed by hand. The planned work usually sits in yet another place, with no link back to the parts of the design it builds.

This makes the design drift out of date, and makes it harder to see which tasks belong to which part of the system.

### 1.2 Solution

Aekumi keeps one model of the system. Each element, such as a class, a container or an actor, is defined once and can appear on any diagram that suits it. Renaming it in one place renames it everywhere.

A Scrumban board sits beside the model, and each task can be linked to the elements it builds. Clicking a linked element on a card opens the diagram that shows it.

### 1.3 Goals

- Define each element once and reuse it on every diagram
- Keep the design and the planned work together
- Keep each project in a single file on the user's computer
- Make editing quick, directly on the diagram
- Keep the interface small and familiar

### 1.4 Features

| Feature | Description |
|---|---|
| Class Diagrams | Classes with attributes, operations and stereotypes, joined by associations, generalisations and other UML lines. |
| Architecture Diagrams | Systems, containers, datastores and external systems, with datastores drawn as cylinders. |
| Use Case Diagrams | Actors, use cases and system boundaries, with include and extend lines. |
| Sequence Diagrams | Lifelines, calls, replies, asynchronous messages, and alt, loop and opt fragments. Calls are joined to the operations of the class they reach. |
| Wireframes | Screens made of parts such as buttons, fields and tables, with events between screens, ready-made patterns and a full screen present mode. |
| Diagrams From Other Diagrams | A use case diagram can suggest controller and page classes, and one use case can fill in a sequence diagram. |
| Connection Rules | Lines snap to anchor points, and a line that is not allowed between two elements is refused with a short reason. |
| Editing | Names and attributes edited on the diagram, copy and paste, align and distribute, automatic arrangement, snap to grid, and undo and redo for every change. |
| Scrumban Board | Backlog, Ready, In Progress, Review and Done columns, with cards that can be reordered and linked to elements. |
| Templates | A project, diagram or element as JSON text that can be copied out, changed by hand or by an AI, reviewed, and pasted back. |
| Export | A diagram as PNG, JPEG or SVG. |
| Crash Recovery | An unsaved project left behind by a crash or a power cut is offered back on the home screen. |
| Home Screen | Recent projects with how long ago each was changed, a right-click menu, and opening a project file by dropping it onto the screen. |
| Workspace | Dockable panels, light and dark modes with a choice of colours, keyboard shortcuts, and each diagram remembering where it was left. |
| Automatic Updates | New versions download in the background and install on restart. |

## 2. Scope

The current implementation does not provide:

- Accounts, cloud storage or live collaboration
- Two people editing the same project at once (a second computer is warned, not blocked)
- Platforms other than Windows
- Code generation from diagrams, or diagrams read from code
- Diagram types other than the five listed
- Export to formats other than PNG, JPEG, SVG and JSON templates

## 3. Setup & Design

### 3.1 Technology Stack

| Technology | Purpose |
|---|---|
| Electron | Desktop window, file access and installer |
| React | Application interface |
| TypeScript | Logic and type safety |
| CSS | Styling and design tokens |
| Vite | Development server and production build |
| React Flow | Diagram canvas |
| Dagre | Automatic diagram arrangement |
| SQLite (better-sqlite3) | Project file storage |
| Zod | Checking that stored and pasted data has the right shape |
| electron-updater | Automatic updates from GitHub Releases |
| electron-builder | Windows installer |
| Vitest, Playwright | Unit tests and end-to-end tests |

### 3.2 System Architecture

Aekumi is two programs in one window, joined by Electron.

- The backend runs in Electron's main process. It opens and writes the project file, shows the Windows file dialogs, keeps the recent list and checks for updates.
- The frontend is the interface the user sees. It holds the project in memory and asks the backend to write each change.
- A project file is a SQLite database. Every change is a short list of small steps, and the same steps update the screen and the file, so the two cannot drift apart.
- Code that both sides use, such as the data shapes, the connection rules and the templates, lives in a shared folder.
- The backend checks every request from the interface before acting on it.

| Area | Contains |
|---|---|
| `backend` | The main process, the bridge to the interface, and the project file |
| `frontend/core` | The model, undo history, selection, shortcuts and settings |
| `frontend/modeling` | The diagram canvas, boxes and lines |
| `frontend/scrumban` | The board and the task panel |
| `frontend/shell` | The home screen, title bar, panels and settings |
| `shared` | Data shapes, connection rules, templates, arrangement and export |
| `tests` | Unit tests and the end-to-end test |

### 3.3 Design Decisions

- An element is stored once. A diagram only stores where it is drawn, so a rename reaches every diagram at once.
- The connection rules are kept in code, not in the database, because they are expected to change.
- Changes are written to the file as the user works, so there is no Save button for a project that already has a file.
- If a change cannot be written, it is held and retried, the user is told in plain words, and later changes wait behind it so the file never has a gap.
- A new project lives in the app's data folder until it is saved, so a crash before the first save loses nothing.
- A project open on one computer is marked, so opening it on a second shows a warning.
- An older project file is updated when it is opened, and a backup copy is kept next to it.
- A template is checked in full and shown as a list of changes before anything is applied, and applying it is one undo step.
- Diagrams made from other diagrams only suggest classes the names make clear. Entity classes are left for the user to add.
- Controls are label-only, with familiar patterns instead of explanatory text.
- Light, dark and system themes, following Windows by default, with a choice of accent colours.

### 3.4 Running the Project

Aekumi needs Windows, Node.js 24 and npm. Electron and the database module come prebuilt, so nothing else needs installing.

Install the project dependencies with `npm install`, then run `npm run dev` to start the desktop app. `npm run dev:web` runs only the interface in a browser, with sample data.

Run `npm test` for the unit tests and the end-to-end test, and `npm run dist` to build the Windows installer.

## 4. Methodology

Aekumi was built one diagram type at a time, starting with class diagrams and the shared model. Each new diagram type reused the same model, selection, undo history and editing commands, so features such as copy and paste, align and arrangement reached every diagram once built.

Each feature was added together with its tests and its section of the user manual. The app was then used for real work, and the issues found were fixed and covered by new tests.

GitHub Actions runs type-checking, the build and the unit tests on Windows for every push and pull request. The end-to-end test needs a real app window, so it is run by hand before a release. Releases are made by pushing a version tag, which builds the installer and attaches it to a draft release that is published by hand.

## 5. Limitations & Risks

- Only one person should edit a project at a time. Opening it on a second computer shows a warning, but changes made in both places could clash.
- Keeping projects in a synced cloud folder works, but the sync can conflict if the same project is open on two computers.
- Diagrams made from a use case only suggest controllers, pages and the calls between them. The rest of the design is left to the user.
- Templates do not carry tasks, line styles, fragments or positions.
- The installer is not code-signed, so Windows may show a warning the first time it is run.
- Version 0.1.0 has no updater, so moving from it to 0.2.0 needs one manual install.
- Automatic updates have only been tested up to the update check. A full download and install will first happen with the next release.
- The app is only built and tested for Windows.

## 6. Testing and Findings

Aekumi has 924 unit tests and an end-to-end test of 19 sections with 805 checks, all passing.

- Run `npm run test:unit` to run the unit tests.
- Run `npm run test:e2e` to build the app and run the end-to-end test in a real Electron window.
- Run `npm run test:e2e -- --only sequence,export` to run selected sections.

The unit tests cover the model, undo history, connection rules, templates, arrangement, export and the derived diagrams. The template guide's example is checked by the tests, so it cannot go out of date.

The end-to-end test opens the real app and works through each area: creating and saving projects, drawing every diagram type, the board, templates, export, crash recovery, failed writes, settings and the home screen. It also checks that a project file dropped onto the home screen opens.

## 7. Challenges

| Challenge | How it was handled |
|---|---|
| A failed write, such as a full disk, could lose changes or leave a gap in the file. | Changes are held in order and retried every few seconds, and a red strip says what went wrong. |
| A crash before the first save would lose a new project. | A new project lives in the app's data folder and is offered back on the home screen after a crash. |
| A new id made only of digits was sorted first by JavaScript, so a newer line could be drawn before older ones. | Ids that are only digits are never used. |
| Fit to window left no space around the diagram, because React Flow rounded a small padding number down to zero. | The padding is given as a percentage instead. |
| Dropping a file anywhere in the window replaced the app with the file. | The window ignores dropped files, and only the home screen opens them. |
| Uploading the release files from electron-builder could split them over two drafts. | The installer is built first, then all files are uploaded to one draft in a single step. |
| The database module is a native file that cannot run from inside the app's packed archive. | It is unpacked next to the archive, and only the Windows build of it is shipped. |

## 8. Lessons Learned

- Deciding early that each element is stored once made every later diagram type easier to add. Changing that after several diagram types were built would have meant rewriting most of them.
- Holding changes after a failed write was added once the app already worked, and it touched how every change is saved. Planning for failures earlier would have made it simpler.
- Using the app for real work found problems the tests did not, such as typing going in front of a new name, or Fit to window leaving no space. Short rounds of real use are worth planning for.
- End-to-end tests in a real window caught the issues that matter most to users, but they are slower and easier to break. Keeping unit tests for the logic and end-to-end tests for whole tasks kept both useful.
- A small, consistent interface took more effort than adding features. Most fixes made the app clearer rather than bigger.
- An updater has to ship before the first release that needs it. Version 0.1.0 had none, so its users have to install the next version by hand.

## 9. Improvements

- **Home Screen**
  - Pin favourite projects to the top of the recent list.
  - Start a new project from a template.
- **Navigation**
  - Add a clearer way back to the home screen from an open project.
- **Release**
  - Test a full automatic update when the next version is released.
  - Sign the installer so Windows does not warn on first run.
