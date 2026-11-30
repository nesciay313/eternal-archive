import type { Config } from "@netlify/server";
import { getStore } from "@netlify/blobs";
import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { db } from "../../db/index.js";
import { memories, members } from "../../db/schema.js";

// Open archive: every visitor may add, edit and delete moments, captions,
// photos and profile cards. Deletes are soft so they can be undone.

const photos = getStore("photos");

const MEMORY_ORIGINS = ["XI.A", "X-A", "X-B", "X-C", "X-D", "X-E", "X-F", "X-G", "X-H", "X-I", "X-J", "X-K"];
const MEMBER_ORIGINS = MEMORY_ORIGINS.slice(1).concat("Lainnya");
const MAX_BODY = 400_000;
const MAX_PHOTO_BYTES = 200_000;

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 20);

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function readBody(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new HttpError(413, "Data terlalu besar.");
  try {
    const body = JSON.parse(text || "{}");
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new HttpError(400, "Format data tidak valid.");
  }
}

// `foto` in a request: absent = keep current photo, null = remove, data URL = new upload.
async function resolvePhoto(foto: unknown): Promise<string | null | undefined> {
  if (foto === undefined) return undefined;
  if (foto === null) return null;
  if (typeof foto !== "string" || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(foto)) {
    throw new HttpError(400, "Foto harus berupa JPEG.");
  }
  const bytes = Buffer.from(foto.slice(foto.indexOf(",") + 1), "base64");
  if (bytes.length > MAX_PHOTO_BYTES) throw new HttpError(413, "Foto terlalu besar.");
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new HttpError(400, "Foto harus berupa JPEG.");
  const key = `${crypto.randomUUID()}.jpg`;
  await photos.set(key, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  return `/api/photos/${key}`;
}

type MemoryRow = typeof memories.$inferSelect;
type MemberRow = typeof members.$inferSelect;

const toMemory = (m: MemoryRow) => ({
  id: m.id,
  judul: m.title,
  cerita: m.story,
  nama: m.authorName,
  asal: m.origin,
  foto: m.photo,
  pos: m.photoPos,
  placement: m.placement,
  ts: m.createdAt.getTime(),
  edited: m.updatedAt ? m.updatedAt.getTime() : null,
});

const toMember = (p: MemberRow) => ({
  id: p.id,
  nama: p.name,
  asal: p.origin,
  kutip: p.quote,
  ig: p.instagram,
  foto: p.photo,
  ts: p.createdAt.getTime(),
});

function memoryFields(body: Record<string, unknown>) {
  const title = str(body.judul, 80);
  if (!title) throw new HttpError(400, "Judul tidak boleh kosong.");
  const origin = str(body.asal, 10);
  return {
    title,
    story: str(body.cerita, 1500),
    authorName: str(body.nama, 40),
    origin: MEMORY_ORIGINS.includes(origin) ? origin : "XI.A",
  };
}

function memberFields(body: Record<string, unknown>) {
  const name = str(body.nama, 40);
  if (!name) throw new HttpError(400, "Nama tidak boleh kosong.");
  const instagram = str(body.ig, 31).replace(/^@/, "");
  if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) throw new HttpError(400, "Nama Instagram tidak valid.");
  const origin = str(body.asal, 10);
  return {
    name,
    origin: MEMBER_ORIGINS.includes(origin) ? origin : MEMBER_ORIGINS[0],
    quote: str(body.kutip, 100),
    instagram,
  };
}

async function getArchive() {
  const [mem, ppl] = await Promise.all([
    db.select().from(memories).where(isNull(memories.deletedAt)).orderBy(desc(memories.createdAt)).limit(500),
    db.select().from(members).where(isNull(members.deletedAt)).orderBy(members.name).limit(500),
  ]);
  return {
    cover: mem.filter((m) => m.placement === "cover").map(toMemory)[0] ?? null,
    memori: mem.filter((m) => m.placement !== "cover").map(toMemory),
    anggota: ppl.map(toMember),
  };
}

async function handleMemories(req: Request, id: string | undefined, action: string | undefined) {
  const live = (mid: string) => and(eq(memories.id, mid), isNull(memories.deletedAt));

  if (!id && req.method === "POST") {
    const body = await readBody(req);
    const fields = memoryFields(body);
    const photo = await resolvePhoto(body.foto);
    const placement = body.placement === "cover" ? "cover" : "reel";
    if (placement === "cover") {
      // Only one opening photo at a time: the new one replaces any existing cover.
      await db.update(memories).set({ deletedAt: new Date() }).where(and(eq(memories.placement, "cover"), isNull(memories.deletedAt)));
    }
    const [row] = await db
      .insert(memories)
      .values({ id: newId(), ...fields, photo: photo ?? null, placement, photoPos: "center" })
      .returning();
    return json(toMemory(row), 201);
  }

  if (id && !action && req.method === "PATCH") {
    const body = await readBody(req);
    const fields = memoryFields(body);
    const photo = await resolvePhoto(body.foto);
    const patch: Partial<MemoryRow> = { ...fields, updatedAt: new Date() };
    if (photo !== undefined) {
      patch.photo = photo;
      patch.photoPos = "center";
    }
    const [row] = await db.update(memories).set(patch).where(live(id)).returning();
    if (!row) throw new HttpError(404, "Momen ini sudah tidak ada.");
    return json(toMemory(row));
  }

  if (id && !action && req.method === "DELETE") {
    const [row] = await db.update(memories).set({ deletedAt: new Date() }).where(live(id)).returning();
    if (!row) throw new HttpError(404, "Momen ini sudah tidak ada.");
    return json({ ok: true, id });
  }

  if (id && action === "restore" && req.method === "POST") {
    const [row] = await db.update(memories).set({ deletedAt: null }).where(eq(memories.id, id)).returning();
    if (!row) throw new HttpError(404, "Momen ini tidak ditemukan.");
    if (row.placement === "cover") {
      // Restoring a cover makes it the opening photo again.
      await db
        .update(memories)
        .set({ deletedAt: new Date() })
        .where(and(eq(memories.placement, "cover"), isNull(memories.deletedAt), ne(memories.id, id)));
    }
    return json(toMemory(row));
  }

  throw new HttpError(405, "Metode tidak didukung.");
}

async function handleMembers(req: Request, id: string | undefined, action: string | undefined) {
  const live = (mid: string) => and(eq(members.id, mid), isNull(members.deletedAt));

  if (!id && req.method === "POST") {
    const body = await readBody(req);
    const fields = memberFields(body);
    const photo = await resolvePhoto(body.foto);
    const [row] = await db.insert(members).values({ id: newId(), ...fields, photo: photo ?? null }).returning();
    return json(toMember(row), 201);
  }

  if (id && !action && req.method === "PATCH") {
    const body = await readBody(req);
    const fields = memberFields(body);
    const photo = await resolvePhoto(body.foto);
    const patch: Partial<MemberRow> = { ...fields, updatedAt: new Date() };
    if (photo !== undefined) patch.photo = photo;
    const [row] = await db.update(members).set(patch).where(live(id)).returning();
    if (!row) throw new HttpError(404, "Profil ini sudah tidak ada.");
    return json(toMember(row));
  }

  if (id && !action && req.method === "DELETE") {
    const [row] = await db.update(members).set({ deletedAt: new Date() }).where(live(id)).returning();
    if (!row) throw new HttpError(404, "Profil ini sudah tidak ada.");
    return json({ ok: true, id });
  }

  if (id && action === "restore" && req.method === "POST") {
    const [row] = await db.update(members).set({ deletedAt: null }).where(eq(members.id, id)).returning();
    if (!row) throw new HttpError(404, "Profil ini tidak ditemukan.");
    return json(toMember(row));
  }

  throw new HttpError(405, "Metode tidak didukung.");
}

async function servePhoto(key: string) {
  if (!/^[0-9a-f-]{36}\.jpg$/.test(key)) return new Response("Not found", { status: 404 });
  const data = await photos.get(key, { type: "arrayBuffer" });
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(data, {
    headers: {
      "content-type": "image/jpeg",
      // Keys are unique per upload, so the bytes behind a URL never change.
      "cache-control": "public, max-age=31536000, immutable",
      "netlify-cdn-cache-control": "public, max-age=31536000, immutable, durable",
    },
  });
}

export default async (req: Request) => {
  const { pathname } = new URL(req.url);
  const [, , resource, id, action] = pathname.split("/"); // "", "api", resource, id?, action?

  try {
    if (resource === "archive" && !id && req.method === "GET") return json(await getArchive());
    if (resource === "memories") return await handleMemories(req, id || undefined, action || undefined);
    if (resource === "members") return await handleMembers(req, id || undefined, action || undefined);
    if (resource === "photos" && id && req.method === "GET") return await servePhoto(id);
    return json({ error: "Tidak ditemukan." }, 404);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Terjadi kesalahan di server. Coba lagi." }, 500);
  }
};

export const config: Config = { path: "/api/*" };
