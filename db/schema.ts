import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'

export const memoryPhotos = pgTable('memory_photos', {
  id: serial().primaryKey(),
  title: text().notNull().default(''),
  note: text().notNull().default(''),
  blobKey: text('blob_key').notNull(),
  contentType: text('content_type').notNull().default('image/jpeg'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})
