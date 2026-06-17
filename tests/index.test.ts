import { describe, expect, test, vi } from 'vitest'
import { createClient, SpritedeckRequestError } from '../src'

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

    expect(result).toEqual(preview)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://spritedeck-sdk-api.vercel.app/document-preview/colorful-coffee-x9rh5e/doc_ewj4vuye4sbegwb?publicToken=pubtoken_6c01986d35d942c5f7afe1a4c890e199d2ad6589a874ab18',
    )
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
