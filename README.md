# Spritedeck TypeScript SDK

Client SDK for fetching and hydrating Spritedeck document previews.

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

`result` is a hydrated `DocumentPreview` instance. It exposes document
metadata plus hydrated tile sets, tiles, markers, and child objects:

```ts
import { Rectangle, Room } from 'spritedeck'

console.log(result.id, result.name)

await result.loadAssets()

for (const child of result.children) {
  if (child instanceof Room) {
    console.log(child.name, child.children.length)
  }

  if (child instanceof Rectangle) {
    const renderData = child.getRenderData()
  }
}
```

If your runtime does not expose `globalThis.fetch`, pass a compatible `fetch`
implementation to `createClient`.

```ts
import { createClient, SpritedeckRequestError } from 'spritedeck'

const client = createClient({
  projectId: 'colorful-coffee-x9rh5e',
  publicToken: 'pubtoken_...',
  fetch: customFetch,
})

try {
  await client.fetchDocumentPreview({ documentId: 'doc_ewj4vuye4sbegwb' })
} catch (error) {
  if (error instanceof SpritedeckRequestError) {
    console.error(error.status, error.statusText)
  }
}
```

## Types

The package exports the hydrated model classes, their raw API data interfaces,
and client helper types from the root module.

### Client

```ts
type FetchLike = typeof fetch

interface CreateClientOptions {
  projectId: string
  publicToken: string
  apiBaseUrl?: string
  fetch?: FetchLike
}

interface FetchDocumentPreviewOptions {
  documentId: string
}

interface SpritedeckClient {
  fetchDocumentPreview<TResponse = DocumentPreview>(
    options: FetchDocumentPreviewOptions,
  ): Promise<TResponse>
}
```

`SpritedeckRequestError` is thrown for non-2xx responses and includes
`status` and `statusText`.

### Document Preview

```ts
interface DocumentPreviewData {
  id: string
  name: string
  tileSets?: Record<string, string>
  tiles?: Record<string, TileData>
  markers?: unknown[]
  children?: DocumentChildData[]
}

class DocumentPreview {
  readonly id: string
  readonly name: string
  readonly tileSets: Record<string, TileSet>
  readonly tiles: Record<string, Tile>
  readonly markers: unknown[]
  readonly children: DocumentChild[]

  loadAssets(): Promise<void>
}
```

`DocumentChild` is a union of `Room | Rectangle | ObjectPlacement | Path`.
The matching raw API union is `DocumentChildData`.

### Child Models

```ts
interface RoomData {
  id: string
  type: 'Room'
  name?: string
  x?: number
  y?: number
  w?: number
  h?: number
  children?: DocumentChildData[]
}

class Room {
  readonly id: string
  readonly type: 'Room'
  readonly name?: string
  readonly x?: number
  readonly y?: number
  readonly width?: number
  readonly height?: number
  readonly children: DocumentChild[]
}

interface RectangleData {
  id: string
  type: 'Rectangle'
  x: number
  y: number
  w: number
  h: number
  tile?: string
}

class Rectangle {
  readonly id: string
  readonly type: 'Rectangle'
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly tile?: Tile

  getRenderData(): RenderData[]
}

interface ObjectPlacementData {
  id: string
  type: 'Object'
  objectType: string
  variant?: string | null
  x: number
  y: number
  events?: SpritedeckEvent[]
}

class ObjectPlacement {
  readonly id: string
  readonly type: 'Object'
  readonly objectTypeId: string
  readonly variantId: string | null
  readonly x: number
  readonly y: number
  readonly events: SpritedeckEvent[]
}

interface PathData {
  id: string
  type: 'Path'
}

class Path {
  readonly id: string
  readonly type: 'Path'
}
```

### Tiles and Rendering

```ts
type PatternType = 'NineSlice' | 'Stamp' | 'VerticalThree' | 'HorizontalThree'
type SourceRect = [x: number, y: number, width: number, height: number]
type RenderRect = [x: number, y: number, width: number, height: number]

interface TileData {
  tileSet: string
  patternType?: PatternType
  drawLayer?: number
  tags?: string[]
  frames?: TileFrameData[]
}

class Tile {
  readonly id: string
  readonly tileSet?: TileSet
  readonly patternType?: PatternType
  readonly drawLayer?: number
  readonly tags: string[]
  readonly frames: TileFrameData[]
}

class TileSet {
  readonly id: string
  readonly url: string
  image?: HTMLImageElement

  loadImage(): Promise<HTMLImageElement>
}

interface RenderData {
  image: HTMLImageElement
  imageUrl: string
  source: SourceRect
  dests: RenderRect[]
}
```

The SDK also exports `TileSourceData`, `TileFrameLayerData`,
`TileAnimationFrameData`, `TileFrameData`, `SpritedeckEvent`,
`SpritedeckEventTrigger`, `SpritedeckEventAction`, `HydrationContext`, and
`createDocumentChild`.

## Development

```bash
npm install
npm run typecheck
npm run test
npm run build
```
