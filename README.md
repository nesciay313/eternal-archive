# Eternal·Archive

A shared class memory archive for XI.A (Av3ngers). It has a film reel of moments, an opening "Bab I" photo, and profile cards for every member. It is written together: **every visitor can add, edit and delete** moments, titles, captions, photos and profile cards. No account is needed.

## How it works

- **Frontend:** a plain HTML/CSS/JS page in `public/` with no build step. `app.js` holds the archive UI and `sound.js` manages the entry gate and soundtrack.
- **API:** a Netlify Server (`netlify/server/index.ts`) on `/api/*`.
- **Data:** Netlify Database (Postgres, via Drizzle ORM) stores memories and profile cards. Netlify Blobs stores uploaded photos, which are served from `/api/photos/<key>`.
- **Safety net:** deletes are soft. After a delete, a toast offers "Urungkan" (undo), and removed rows stay in the database with `deleted_at` set so they can be restored. Anyone can also download a JSON backup from the footer.
- **Images:** the original archive photos ship as static files in `public/img/archive/` and are served through the Netlify Image CDN. Uploads are resized in the browser before they are sent.

## Add soundtrack tracks

Add an MP3 or AAC/M4A file you have permission to share to `public/audio/`, then add an entry to `TRACKS` in `public/sound.js` with a unique `id`, display `title`, and `src` such as `/audio/new-track.mp3`. Redeploy to make it available in both the entry gate and the header’s sound settings. The first entry is selected by default, but playback always requires a visitor action. Tracks are served by the site without a streaming account or a third-party embed.

## Run locally

```bash
npm install
npx netlify dev --port 8889
```

## Database changes

Edit `db/schema.ts`, then run `npx drizzle-kit generate --name <what_changed>`. Netlify applies migrations from `netlify/database/migrations/` on deploy.

## Possible next steps

- Edit history, so a vandalized caption can be rolled back to any earlier version.
- An optional moderator login (Netlify Identity) that can permanently remove spam.
- Rate limiting per visitor if the archive becomes a target for abuse.
