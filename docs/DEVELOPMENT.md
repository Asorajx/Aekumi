# Development

How to build, test and release Aekumi from source.

## Setup

You'll need Node.js 24 and npm. Nothing else needs installing, because Electron and the database module come prebuilt. Open a terminal in the project folder and install the dependencies:

```bash
npm install
```

If PowerShell blocks npm, use `npm.cmd` instead of `npm`.

## Commands

```bash
npm run dev       # start the desktop app
npm run dev:web   # run only the interface in a browser, with sample data
npm run build     # type-check and build
npm test          # unit tests, then the end-to-end test
npm run test:unit # unit tests only
npm run pack      # build an unpacked app to try
npm run dist      # build the Windows installer
npm run licences:generate  # rewrite the third-party licence notices
```

See [TESTING.md](../tests/TESTING.md) for running parts of the end-to-end test.

## Licence notices

Run `npm run licences:generate` when a package that ships with the app is added, removed or updated, then commit `assets/licenses/THIRD_PARTY_LICENSES.txt`. The unit tests fail when the file is out of date.

## Releasing

1. Raise the version in `package.json` and `package-lock.json` with `npm version <version> --no-git-tag-version`.
2. Commit it, then push a tag that matches the version, such as `v0.2.0`.
3. GitHub Actions builds the installer and attaches it to a draft release.
4. Check the draft on GitHub, add release notes and publish it. Installed copies then update themselves.
