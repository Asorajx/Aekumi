# Aekumi

Aekumi is a desktop app for designing software systems and planning the work to build them. It brings diagrams and a Scrumban board together on one shared model, so you define a system once and reuse it everywhere.

Tasks can be linked to the diagram elements they build.

- **Modeling Studio:** class diagrams built on a shared semantic model.
- **Scrumban:** a Backlog, Ready, In Progress, Review, Done board. It works without any diagrams.
- Each project is one `.aekumi` file (SQLite).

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
shared/     Types used by both sides (Zod schema, ModelSpec)
tests/      unit/, TDD/ (test-first specs), e2e/
scripts/    build and dev tooling
docs/       the user manual
assets/     favicon and images
local/      personal files, never committed (git-ignored)
```

See the [user manual](docs/USER_MANUAL.md) for how to use Aekumi.
