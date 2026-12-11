# Project 07 - Aekumi

Duration: 26 November - 10 December 2026

Source code: [github.com/Asorajx/Aekumi](https://github.com/Asorajx/Aekumi)

## 1. Overview

Aekumi is a Windows desktop app for designing software systems and planning the work to build them.

It brings class, architecture, use case, sequence and wireframe diagrams together with a Scrumban board, on one shared model. Each project is stored in a single file on the user's computer.

### 1.1 Problem

When design diagrams are drawn as separate drawings, the same class has to be drawn again on each diagram that shows it, and renaming it means finding and changing every copy by hand. Planned work kept in a separate tool has no link back to the parts of the design it builds.

As a result, diagrams can fall out of step with each other, and the link between tasks and the design is not recorded anywhere.

### 1.2 Solution

Aekumi keeps one model of the system. Each element, such as a class, a container or an actor, is defined once and can appear on any diagram that suits it. Renaming it in one place renames it everywhere.

A Scrumban board sits beside the model, and each task can be linked to the elements it builds. Clicking a linked element on a card opens the diagram that shows it.

### 1.3 Goals

- Define each element once and reuse it on every diagram
- Keep the design and the planned work together
- Keep each project in a single file on the user's computer
- Edit names, attributes and lines directly on the diagram
- Keep the interface small and familiar

### 1.4 Key Features

| Feature | Description |
|---|---|
| Shared Model | Each class, container or actor is defined once and can appear on any diagram that suits it. |
| Five Diagram Types | Class, architecture, use case, sequence and wireframe diagrams, with diagrams that can be filled in from a use case. |
| Direct Editing | Names, attributes and lines are edited on the diagram, with automatic arrangement and undo for every change. |
| Scrumban Board | Tasks move from Backlog to Done and link to the elements they build. |
| Templates | A project, diagram or element can be copied out as JSON text, changed by hand or by an AI, and pasted back. |
| Export | Diagrams can be saved as PNG, JPEG or SVG images. |
| Data Safety | Changes are saved as you work, failed saves are retried, and unsaved projects survive a crash. |
| Automatic Updates | New versions download in the background and install on restart. |

## 2. Scope

The current implementation does not provide:

- Accounts, cloud storage or live collaboration
- Two people editing the same project at once (a second computer is warned, not blocked)
- Platforms other than Windows
- Code generation from diagrams, or diagrams read from code
- Diagram types other than the five listed
- Export to formats other than PNG, JPEG, SVG and JSON templates

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement |
|---|---|
| FR-01 | Create, open, save and save as projects, each stored as a single `.aekumi` file. |
| FR-02 | Write each change to the project file as it is made, once the project has been saved. |
| FR-03 | Store each element once, so renaming it updates every diagram that shows it. |
| FR-04 | Provide class, architecture, use case, sequence and wireframe diagrams, each limited to its own kinds of element. |
| FR-05 | Refuse a line that the connection rules do not allow, and give a short reason. |
| FR-06 | Join a sequence diagram call to the operation it names. A name alone is joined only when exactly one operation has it. |
| FR-07 | Suggest controller and page classes from a use case diagram, and fill in a sequence diagram from one use case. |
| FR-08 | Undo and redo every change. Typing in the same field within one second counts as one step. |
| FR-09 | Arrange a whole diagram, or the boxes picked, automatically as one undo step. |
| FR-10 | Move tasks between Backlog, Ready, In Progress, Review and Done, reorder them within a column, and link them to elements. |
| FR-11 | Open the diagram that shows a linked element from a task, and list the tasks that use an element. |
| FR-12 | Review a pasted template as a list of changes before applying it, refuse a template with problems, and apply accepted changes as one undo step. |
| FR-13 | Export a diagram as PNG, JPEG or SVG. |
| FR-14 | List up to 10 recent projects, with Open, Show in folder and Remove from list. |
| FR-15 | Open a `.aekumi` file dropped onto the home screen, and ignore files dropped anywhere else. |
| FR-16 | Offer an unsaved project left behind by a crash on the home screen, with Restore and Discard. |
| FR-17 | Warn when a project is already open on another computer. |
| FR-18 | Update a project file from an older version when it is opened, and keep a backup copy next to it. |
| FR-19 | Check for updates when the installed app starts, download them in the background, and install them on restart. |

### 3.2 Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Reliability | A change that cannot be written is held and retried every 5 seconds, and later changes wait behind it, so the file never has a gap. |
| NFR-02 | Reliability | The changes from one command are written together or not at all. |
| NFR-03 | Security | The backend only opens files and links it already knows about, and checks elements, relationships, tasks and lines with Zod before writing them. |
| NFR-04 | Security | Template text longer than 500,000 characters is refused before it is read. |
| NFR-05 | Privacy | Projects are stored only as local files, with no accounts. The app goes online only to check for updates and to open links the user clicks. |
| NFR-06 | Usability | Controls use short labels and familiar patterns, and common commands have keyboard shortcuts shown in menus and tooltips. |
| NFR-07 | Compatibility | Runs on Windows 10 and 11 (64-bit). |
| NFR-08 | Maintainability | Type-checking, the build and the unit tests run on every push and pull request. |
| NFR-09 | Maintainability | Third-party licence notices are generated by a script, and the unit tests fail when they are out of date. |

## 4. Setup & Design

### 4.1 Technology Stack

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

### 4.2 System Architecture

Aekumi is two programs in one window, joined by Electron.

- The backend runs in Electron's main process. It opens and writes the project file, shows the Windows file dialogs, keeps the recent list and checks for updates.
- The frontend is the interface the user sees. It holds the project in memory and asks the backend to write each change.
- A project file is a SQLite database. Every change is a short list of small steps, and the same steps update the screen and the file, so the two cannot drift apart.
- Code that both sides use, such as the data shapes, the connection rules and the templates, lives in a shared folder.
- The backend only opens files and links it already knows about, such as projects on the recent list, and checks elements, relationships, tasks and lines with Zod before writing them.

### 4.3 Design Decisions

- An element is stored once. A diagram only stores where it is drawn, so a rename reaches every diagram at once.
- The connection rules are kept in code, not in the database, because they are expected to change.
- Changes are written to the file as the user works, so there is no Save button for a project that already has a file.
- A new project lives in the app's data folder until it is saved, so a crash before the first save loses nothing.
- Diagrams made from other diagrams only suggest classes the names make clear. Entity classes are left for the user to add.
- Light, dark and system themes, following Windows by default, with a choice of accent colours.

### 4.4 Installation & Usage

To install Aekumi, download `Aekumi-Setup-<version>.exe` from the [latest release](https://github.com/Asorajx/Aekumi/releases/latest) and run it. Later versions install themselves on restart.

To run it from source, you need Node.js 24 and npm. Electron and the database module come prebuilt, so nothing else needs installing. Run `npm install`, then `npm run dev` to start the app. `npm run dev:web` runs only the interface in a browser, with sample data.

Run `npm test` for the unit tests and the end-to-end test, and `npm run dist` to build the Windows installer. See [DEVELOPMENT.md](DEVELOPMENT.md) for all commands and the release steps.

## 5. Methodology

Aekumi was built one diagram type at a time, starting with class diagrams and the shared model. Each new diagram type reused the same model, selection, undo history and editing commands, so features such as copy and paste, align and arrangement reached every diagram once built.

Each feature was added together with its tests and its section of the user manual. The app was then used for real work, and the issues found were fixed and covered by new tests.

GitHub Actions runs type-checking, the build and the unit tests on Windows for every push and pull request. The end-to-end test needs a real app window, so it is run by hand before a release. Releases are made by pushing a version tag, which builds the installer and attaches it to a draft release that is published by hand.

## 6. Testing & Findings

Aekumi has 924 unit tests and an end-to-end test of 19 sections with 805 checks, all passing.

The unit tests cover the model, undo history, connection rules, templates, arrangement, export and the derived diagrams. The template guide's example is checked by the tests, so it cannot go out of date.

The end-to-end test opens the real app and works through each area: creating and saving projects, drawing every diagram type, the board, templates, export, crash recovery, failed writes, settings and the home screen. It also checks that a project file dropped onto the home screen opens.

The automated tests are in [tests/unit](../tests/unit) and [tests/e2e/smoke.mjs](../tests/e2e/smoke.mjs). See [TESTING.md](../tests/TESTING.md) for how to run them.

## 7. Limitations & Risks

- Only one person should edit a project at a time. Opening it on a second computer shows a warning, but changes made in both places could clash.
- Keeping projects in a synced cloud folder works, but the sync can conflict if the same project is open on two computers.
- Diagrams made from a use case only suggest controllers, pages and the calls between them. The rest of the design is left to the user.
- Templates do not carry tasks, line styles, fragments or positions.
- The installer is not code-signed, so Windows may show a warning the first time it is run.
- Version 0.1.0 has no updater, so moving from it to 0.2.0 needs one manual install.
- Automatic updates have only been tested up to the update check. A full download and install will first happen with the next release.
- The app is only built and tested for Windows.

## 8. Challenges

| Challenge | How it was handled |
|---|---|
| A failed write, such as a full disk, could lose changes or leave a gap in the file. | Changes are held in order and retried every 5 seconds, and a red strip says what went wrong. |
| A new id made only of digits was placed first by JavaScript object ordering, so a newer line could be drawn before older ones. | Ids made only of digits are never generated. |
| Fit to window left no space around the diagram, because React Flow rounded a small padding number down to zero. | The padding is given as a percentage instead. |
| Dropping a file anywhere in the window replaced the app with the file. | The window ignores dropped files, and only the home screen opens them. |
| The database module is a native file that cannot run from inside the app's packed archive. | It is unpacked next to the archive, and only the Windows build of it is shipped. |

## 9. Lessons Learned

- Settle the core data model before building on it. Storing each element once made every later diagram type easier to add, and changing that later would have meant rewriting most of them.
- Design for failure from the start. Holding changes after a failed write was added once the app already worked, and it touched how every change is saved.
- Plan short rounds of real use alongside automated tests. Using the app for real work found problems the tests did not, such as typing going in front of a new name.
- Use unit tests for logic and end-to-end tests for whole tasks. End-to-end tests catch what matters most to users, but they are slower and easier to break.
- Ship the update mechanism in the first release. Version 0.1.0 had none, so moving from it needs a manual install.

## 10. Future Improvements

- **Home Screen**
  - Pin favourite projects to the top of the recent list.
  - Start a new project from a template.
- **Navigation**
  - Add a clearer way back to the home screen from an open project.
- **Release**
  - Test a full automatic update when the next version is released.
  - Sign the installer so Windows does not warn on first run.
