-- Custom SQL migration file, put your code below! --
-- Seed the archive with the content of the original Eternal·Archive page:
-- the Bab I opening photo, the six X-A film frames, and the two memories
-- that were already submitted. Photos are shipped as static files.
INSERT INTO "memories" ("id", "title", "story", "author_name", "origin", "photo", "photo_pos", "placement", "created_at", "updated_at") VALUES
  ('x0', 'lab fisika', '', '', 'X-A', '/img/archive/x0.jpg', '50% 50%', 'cover', '2025-06-07T00:00:00Z', NULL),
  ('x1', 'maulid', '', '', 'X-A', '/img/archive/x1.jpg', '50% 78%', 'reel', '2025-06-06T00:00:00Z', NULL),
  ('x2', 'post-dance', '', '', 'X-A', '/img/archive/x2.jpg', '50% 55%', 'reel', '2025-06-05T00:00:00Z', NULL),
  ('x3', 'teachers'' day', '', '', 'X-A', '/img/archive/x3.jpg', '50% 40%', 'reel', '2025-06-04T00:00:00Z', NULL),
  ('x4', 'post-drama', '', '', 'X-A', '/img/archive/x4.jpg', '50% 72%', 'reel', '2025-06-03T00:00:00Z', NULL),
  ('x5', 'munggahan', '', '', 'X-A', '/img/archive/x5.jpg', '50% 60%', 'reel', '2025-06-02T00:00:00Z', NULL),
  ('x6', 'iftar', '', '', 'X-A', '/img/archive/x6.jpg', '50% 70%', 'reel', '2025-06-01T00:00:00Z', NULL),
  ('hu9dlmfzydxz9clbong6', 'teachers'' day', 'Juara 1 Bazar nih bos senggol dong', '', 'XI.A', '/img/archive/hu9dlmfzydxz9clbong6.jpg', 'center', 'reel', to_timestamp(1795856652.755), to_timestamp(1795868417.891)),
  ('6z3tr9226ap7fw8jgs0v', 'aloalo', 'aiaiia', 'aiaia', 'XI.A', '/img/archive/6z3tr9226ap7fw8jgs0v.jpg', 'center', 'reel', to_timestamp(1795856453.184), NULL)
ON CONFLICT ("id") DO NOTHING;
