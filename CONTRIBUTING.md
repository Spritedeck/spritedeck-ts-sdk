# Contributing

```bash
npm ci
npm run typecheck
npm run test
npm run build
```

## Releasing

`npm publish` does not run the build. Build first so a failure happens before the version bump.

```bash
npm run build
npm run release
npm publish
```
