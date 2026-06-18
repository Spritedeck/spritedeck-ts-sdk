import { describe, expect, test, vi } from 'vitest'
import {
  createClient,
  DocumentPreview,
  ObjectPlacement,
  Rectangle,
  Room,
  SpritedeckRequestError,
  Tile,
} from '../src'

describe('createClient', () => {
  test('fetches a document preview using the configured project and token', async () => {
    const preview = {
      id: 'doc_ewj4vuye4sbegwb',
      name: 'Demo document',
    }
    const fetchMock = vi.fn(async () => jsonResponse(preview))
    const client = createClient({
      projectId: 'colorful-coffee-x9rh5e',
      publicToken:
        'pubtoken_6c01986d35d942c5f7afe1a4c890e199d2ad6589a874ab18',
      fetch: fetchMock,
    })

    const result = await client.fetchDocumentPreview({
      documentId: 'doc_ewj4vuye4sbegwb',
    })

    expect(result).toBeInstanceOf(DocumentPreview)
    expect(result).toMatchObject(preview)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://preview-api.spritedeck.com/document-preview/colorful-coffee-x9rh5e/doc_ewj4vuye4sbegwb?publicToken=pubtoken_6c01986d35d942c5f7afe1a4c890e199d2ad6589a874ab18',
    )
  })

  test('hydrates document and room children into model instances', async () => {
    const preview = {
      id: 'doc_y1tu8sahjma6e88',
      name: 'New Document',
      tileSets: {
        '1': 'https://example.com/world-tileset-16px.png',
      },
      tiles: {
        tile_ezrr9kcs8i4nphv: {
          tileSet: '1',
          patternType: 'NineSlice',
        },
      },
      markers: [],
      children: [
        {
          id: 'room_xv7x1c19ogiwimm',
          type: 'Room',
          name: 'New Room',
          x: 0,
          y: 0,
          w: 480,
          h: 240,
          children: [
            {
              id: 'rect_ibtoef7i09c4q96',
              type: 'Rectangle',
              x: 384,
              y: 80,
              w: 96,
              h: 160,
              tile: 'tile_ezrr9kcs8i4nphv',
            },
            {
              id: 'object_cua17u5ihexeova',
              type: 'Object',
              x: 128,
              y: 64,
            },
          ],
        },
      ],
    } as const
    const fetchMock = vi.fn(async () => jsonResponse(preview))
    const client = createClient({
      projectId: 'project',
      publicToken: 'token',
      fetch: fetchMock,
    })

    const result = await client.fetchDocumentPreview({
      documentId: 'doc_y1tu8sahjma6e88',
    })
    const room = result.children[0]

    expect(result).toBeInstanceOf(DocumentPreview)
    expect(result.tiles.tile_ezrr9kcs8i4nphv).toBeInstanceOf(Tile)
    expect(result.tiles.tile_ezrr9kcs8i4nphv).toMatchObject({
      id: 'tile_ezrr9kcs8i4nphv',
      tileSet: '1',
      patternType: 'NineSlice',
    })

    expect(room).toBeInstanceOf(Room)
    if (!(room instanceof Room)) {
      throw new Error('Expected room child to be a Room instance.')
    }
    expect(room).toMatchObject({
      id: 'room_xv7x1c19ogiwimm',
      name: 'New Room',
      x: 0,
      y: 0,
      width: 480,
      height: 240,
    })

    const rectangle = room.children[0]
    expect(rectangle).toBeInstanceOf(Rectangle)
    expect(rectangle).toMatchObject({
      id: 'rect_ibtoef7i09c4q96',
      x: 384,
      y: 80,
      width: 96,
      height: 160,
      tileId: 'tile_ezrr9kcs8i4nphv',
    })
    expect(rectangle).toBeInstanceOf(Rectangle)
    if (!(rectangle instanceof Rectangle)) {
      throw new Error('Expected room child to be a Rectangle instance.')
    }
    expect(rectangle.tile).toBe(result.tiles.tile_ezrr9kcs8i4nphv)

    const objectPlacement = room.children[1]
    expect(objectPlacement).toBeInstanceOf(ObjectPlacement)
    expect(objectPlacement).toMatchObject({
      id: 'object_cua17u5ihexeova',
      x: 128,
      y: 64,
    })
  })

  test('supports an alternate API base URL', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true }))
    const client = createClient({
      projectId: 'project id',
      publicToken: 'public token',
      apiBaseUrl: 'http://localhost:4001',
      fetch: fetchMock,
    })

    await client.fetchDocumentPreview({ documentId: 'document/id' })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4001/document-preview/project%20id/document%2Fid?publicToken=public+token',
    )
  })

  test('throws a typed request error when the API responds with an error', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 404 }))
    const client = createClient({
      projectId: 'project',
      publicToken: 'token',
      fetch: fetchMock,
    })

    await expect(
      client.fetchDocumentPreview({ documentId: 'missing-document' }),
    ).rejects.toMatchObject({
      name: 'SpritedeckRequestError',
      status: 404,
    })

    await expect(
      client.fetchDocumentPreview({ documentId: 'missing-document' }),
    ).rejects.toBeInstanceOf(SpritedeckRequestError)
  })

  test('requires IDs and tokens to be non-empty strings', async () => {
    expect(() =>
      createClient({ projectId: '', publicToken: 'token', fetch: vi.fn() }),
    ).toThrow('`projectId` must be a non-empty string.')

    const client = createClient({
      projectId: 'project',
      publicToken: 'token',
      fetch: vi.fn(),
    })

    await expect(
      client.fetchDocumentPreview({ documentId: ' ' }),
    ).rejects.toThrow('`documentId` must be a non-empty string.')
  })
})

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    headers: { 'content-type': 'application/json' },
  })
}
