/**
 * Unit tests never touch Supabase: each test file gets its own in-memory Postgres (PGlite) with the schema
 * from supabase/migrations. Tests that read book content set PGLITE_DIR to the local copy loaded by
 * `npm run db:load` (and skip when it is not there).
 */
delete process.env.DATABASE_URL;
process.env.PGLITE_DIR ??= "memory";
