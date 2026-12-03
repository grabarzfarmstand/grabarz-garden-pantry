CREATE TABLE IF NOT EXISTS category_visibility (
  category_slug TEXT PRIMARY KEY NOT NULL,
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1))
);
