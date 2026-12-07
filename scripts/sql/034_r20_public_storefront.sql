-- 034_r20_public_storefront.sql — R20-P2 · D-36
-- Regresi nyata: `GET /public/storefront/:slug` (tanpa sesi) mengembalikan 404 karena RLS hanya
-- mengizinkan baris sesuai app.workspace_id, sedangkan permintaan publik tidak punya tenant
-- (.checkpoints/R20-P2/34-smoke-v6-final5.log, sisa 1 kegagalan).
--
-- Keputusan D-36: etalase publik MEMANG data publik — tetapi hanya yang sudah diterbitkan.
-- Kebijakan aditif ini membuka SELECT untuk:
--   * storefronts dengan is_published = true,
--   * products aktif yang workspace-nya punya storefront terbit,
--   * businesses yang memiliki storefront terbit (hanya untuk nama/mata uang/zona waktu).
-- Baris yang belum diterbitkan, dan semua tabel lain, tetap tertutup kebijakan tenant.
DO $$
BEGIN
  IF to_regclass('public.storefronts') IS NULL THEN RETURN; END IF;

  EXECUTE 'DROP POLICY IF EXISTS storefronts_public_read ON storefronts';
  EXECUTE 'CREATE POLICY storefronts_public_read ON storefronts FOR SELECT USING (is_published)';

  IF to_regclass('public.products') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS products_public_read ON products';
    EXECUTE $p$CREATE POLICY products_public_read ON products FOR SELECT USING (
      is_active AND EXISTS (SELECT 1 FROM storefronts s WHERE s.workspace_id = products.workspace_id AND s.is_published))$p$;
  END IF;

  IF to_regclass('public.businesses') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS businesses_public_read ON businesses';
    EXECUTE $p$CREATE POLICY businesses_public_read ON businesses FOR SELECT USING (
      EXISTS (SELECT 1 FROM storefronts s WHERE s.business_id = businesses.id AND s.is_published))$p$;
  END IF;
END $$;
