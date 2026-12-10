-- Galeria de imagens por produto (até cinco imagens).
-- Aplicar exclusivamente no D1 do ambiente Preview.
ALTER TABLE products ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]';
