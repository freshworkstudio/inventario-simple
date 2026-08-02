import { defineConfig } from 'drizzle-kit'

// The platform injects DATABASE_URL and runs `drizzle-kit push` during every
// deploy, so whatever is in schema.ts is what the database looks like.
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL! },
})
