# AGENTS.md

## Architecture
- `public/index.html`: the single page (all CSS is inline). `public/app.js` handles data and UI. `public/sound.js` handles the entry gate and Web Audio music, and depends on the global `$` from app.js, so app.js must load first.
- `netlify/server/index.ts`: the Netlify Server, a plain fetch handler on `/api/*`. Routes:
  - `GET /api/archive` returns `{ cover, memori[], anggota[] }`.
  - `POST /api/memories`, `PATCH|DELETE /api/memories/:id`, `POST /api/memories/:id/restore`.
  - The same four routes exist for `/api/members`.
  - `GET /api/photos/:key` serves a photo from Netlify Blobs (store `photos`, immutable keys).
- `db/schema.ts`: the Drizzle schema (`memories`, `members`). Migrations live in `netlify/database/migrations/` (generated with drizzle-kit). The `seed_archive_photos` migration seeds the original archive content.

## Conventions and decisions
- **Open editing is intentional.** The owner wants every visitor to be able to insert, edit and delete. There is no auth and no ownership check. Don't add restrictions unless asked.
- Deletes are soft (`deleted_at`). The restore endpoints power the undo toast. Never hard-delete rows or blobs.
- `memories.placement` is either `cover` (the single "Bab I" opening photo) or `reel`. Creating or restoring a cover soft-deletes the previous one.
- Photos are sent as JPEG data URLs (resized client-side, max 200 KB on the server), stored in Blobs, and saved on the row as a URL. Seeded photos use `/img/archive/*.jpg` and go through the Image CDN (see `img()` in app.js).
- API field names match the original page's Indonesian names (`judul`, `cerita`, `nama`, `asal`, `foto`, `kutip`, `ig`). DB columns are English snake_case.
- UI copy is in Indonesian.
- "Profilku": the browser remembers its own profile id in localStorage (`ea-profil`). Anyone can still edit any card.
