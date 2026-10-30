# Releasing

`npm publish` does not run the build. `ignore-scripts=true` skips `prepublishOnly`.

```bash
npm run release
npm run build
npm publish
```
