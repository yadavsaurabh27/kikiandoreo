import type { Config } from '@netlify/functions'
import { getStore } from '@netlify/blobs'
import { asc, eq } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { memoryPhotos } from '../../db/schema.js'

const MAX_BYTES = 5 * 1024 * 1024

const toPublic = (row: typeof memoryPhotos.$inferSelect) => ({
  id: row.id,
  title: row.title,
  note: row.note,
  url: `/api/photos/${row.id}/image`,
  createdAt: row.createdAt,
})

export default async (req: Request) => {
  const store = getStore('memory-photos')
  const parts = new URL(req.url).pathname.replace(/\/+$/, '').split('/').slice(3)
  const id = parts[0] ? Number(parts[0]) : null

  if (parts[0] && !Number.isInteger(id)) {
    return Response.json({ error: 'Not found' }, { status: 404 })
  }

  // GET /api/photos/:id/image — serve the stored image
  if (req.method === 'GET' && id !== null && parts[1] === 'image') {
    const [row] = await db.select().from(memoryPhotos).where(eq(memoryPhotos.id, id))
    if (!row) return new Response('Not found', { status: 404 })
    const data = await store.get(row.blobKey, { type: 'arrayBuffer' })
    if (!data) return new Response('Not found', { status: 404 })
    return new Response(data, {
      headers: {
        'Content-Type': row.contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  }

  // GET /api/photos — list all added memories
  if (req.method === 'GET' && id === null) {
    const rows = await db.select().from(memoryPhotos).orderBy(asc(memoryPhotos.createdAt))
    return Response.json(rows.map(toPublic))
  }

  // POST /api/photos — add a new memory with a photo
  if (req.method === 'POST' && id === null) {
    let form: FormData
    try {
      form = await req.formData()
    } catch {
      return Response.json({ error: 'Invalid upload.' }, { status: 400 })
    }
    const file = form.get('photo')
    if (!(file instanceof File) || !file.type.startsWith('image/')) {
      return Response.json({ error: 'Please choose an image file.' }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return Response.json({ error: 'That photo is too large. Please pick one under 5 MB.' }, { status: 413 })
    }
    const title = String(form.get('title') ?? '').trim().slice(0, 120)
    const note = String(form.get('note') ?? '').trim().slice(0, 400)
    const blobKey = `photo-${Date.now()}-${crypto.randomUUID()}`

    await store.set(blobKey, await file.arrayBuffer())
    try {
      const [row] = await db
        .insert(memoryPhotos)
        .values({ title, note, blobKey, contentType: file.type })
        .returning()
      return Response.json(toPublic(row), { status: 201 })
    } catch (error) {
      await store.delete(blobKey).catch(() => {})
      throw error
    }
  }

  // DELETE /api/photos/:id — remove an added memory
  if (req.method === 'DELETE' && id !== null && !parts[1]) {
    const [row] = await db.delete(memoryPhotos).where(eq(memoryPhotos.id, id)).returning()
    if (!row) return Response.json({ error: 'Not found' }, { status: 404 })
    await store.delete(row.blobKey)
    return Response.json({ ok: true })
  }

  return Response.json({ error: 'Method not allowed' }, { status: 405 })
}

export const config: Config = {
  path: ['/api/photos', '/api/photos/*'],
}
