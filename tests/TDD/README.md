# TDD specs

Tests written before the feature exists, so they are expected to fail (red) until the code is done.

- Run them with `npm run test:tdd`.
- `npm test` runs only `tests/unit` and `tests/e2e`, so an unfinished spec here never blocks the normal run.
- Name files `*.test.ts`, and mirror the source folders (for example `tests/TDD/shared/relationshipRules.test.ts`).
- When a spec passes, move it to the matching folder under `tests/unit`.
