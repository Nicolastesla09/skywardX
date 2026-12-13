# SkywardX v3.1 Cloudflare Worker Backend (Auth, Billing, D1 & R2)

## Deploy Steps
1. Create D1 & R2 resources:
   ```bash
   wrangler d1 create skywardx-licenses
   wrangler d1 execute skywardx-licenses --file=schema.sql
   wrangler r2 bucket create skywardx-pro-assets
   ```
2. Update `database_id` and `R2_ENDPOINT` inside `wrangler.toml`, and map Custom Domain `api.skywardx.app` (required for `SameSite=Lax; HttpOnly` cookies on Safari/iOS).
3. Configure secrets (never commit to Git):
   ```bash
   wrangler secret put JWT_SECRET
   wrangler secret put POLAR_WEBHOOK_SECRET
   wrangler secret put PAYOS_CHECKSUM_KEY
   wrangler secret put R2_ACCESS_KEY_ID
   wrangler secret put R2_SECRET_ACCESS_KEY
   ```
4. Upload Pro KTX2 Multi-Wavelength maps (`hi21_4k.ktx2`, `cmb_planck_4k.ktx2`, `xray_erosita_4k.ktx2`, `gamma_fermi_4k.ktx2`) to the private `skywardx-pro-assets` R2 bucket.
5. Deploy: `wrangler deploy`.
