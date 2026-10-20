-- Add optional images without changing existing recipes, accounts, or sessions.
CREATE TABLE recipe_images (
  recipe_id TEXT PRIMARY KEY REFERENCES recipes(id) ON DELETE CASCADE,
  data BLOB NOT NULL CHECK (length(data) BETWEEN 1 AND 512000),
  version TEXT NOT NULL
);
