# Aekumi

Aekumi is a desktop app for designing software systems and planning the work to build them. It brings diagrams and a Scrumban board together on one shared model, so you define a system once and reuse it everywhere.

Tasks can be linked to the diagram elements they build.

- **Diagrams:** class and architecture diagrams that share the same elements.
- **Scrumban board:** Backlog, Ready, In Progress, Review and Done. It works without any diagrams.
- **Projects:** each project is one `.aekumi` file (SQLite).

## Run

```
npm install
npm run dev      # start the app with hot reload
npm run build    # type-check and build
npm test         # unit tests, then the end-to-end test
npm run test:unit
```

## Structure

```
frontend/   UI (React): shell/, modeling/, scrumban/, core/ (model and undo)
backend/    Electron main process: window, menu, SQLite storage
shared/     Types and rules used by both sides (data schema, JSON export)
tests/      unit/, TDD/ (test-first specs), e2e/
scripts/    build and dev tooling
docs/       the user manual
assets/     app icons
local/      personal files, never committed (git-ignored)
```

See the [user manual](docs/USER_MANUAL.md) for how to use Aekumi.
