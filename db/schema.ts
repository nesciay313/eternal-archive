import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";

// Moments on the film reel, plus the opening "Bab I" photo (placement = "cover").
// Every visitor may create, edit and delete these. Deletes are soft (deleted_at)
// so anything removed by mistake can be restored.
export const memories = pgTable(
  "memories",
  {
    id: text().primaryKey(),
    title: text().notNull(),
    story: text().notNull().default(""),
    authorName: text("author_name").notNull().default(""),
    origin: text().notNull().default("XI.A"),
    photo: text(), // URL: /img/archive/*.jpg (seeded) or /api/photos/<key> (uploaded)
    photoPos: text("photo_pos").notNull().default("50% 50%"),
    placement: text().notNull().default("reel"), // "reel" | "cover"
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("memories_created_at_idx").on(t.createdAt)],
);

// "Penghuni" profile cards.
export const members = pgTable("members", {
  id: text().primaryKey(),
  name: text().notNull(),
  origin: text().notNull().default(""),
  quote: text().notNull().default(""),
  instagram: text().notNull().default(""),
  photo: text(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});
