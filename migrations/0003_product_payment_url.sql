-- Adiciona link externo de pagamento por produto.
-- Aplicar somente no banco D1 do ambiente Preview.
ALTER TABLE products ADD COLUMN payment_url TEXT;
