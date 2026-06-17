# Spritedeck TypeScript SDK

Client SDK for fetching Spritedeck document previews.

## Usage

```ts
import { createClient } from 'spritedeck'

const client = createClient({
  projectId: 'colorful-coffee-x9rh5e',
  publicToken: 'pubtoken_...',
})

const result = await client.fetchDocumentPreview({
  documentId: 'doc_ewj4vuye4sbegwb',
})
```

`result` is typed as `DocumentPreview`:

```ts
interface DocumentPreview {
  id: string
  name: string
}
```

If your runtime does not expose `globalThis.fetch`, pass a compatible `fetch`
implementation to `createClient`.

## Development

```bash
npm install
npm run typecheck
npm run test
npm run build
```
