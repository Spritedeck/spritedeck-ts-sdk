# Contributing

```bash
npm ci
npm run typecheck
npm run test
npm run build
```

## Releasing

`npm publish` does not run the build. Run it yourself first.

```bash
npm run release
npm run build
npm publish
```
