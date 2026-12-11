# Grabarz Garden & Pantry — Cloudflare setup

The storefront runs on Cloudflare Workers with D1 and R2. The production Worker is
`grabarz-garden-pantry`; its D1 binding `DB` uses `grabarz-checkout-test`.

The storefront supports Cloudflare Access sign-in and a password-based Owner session. The Access-authenticated Owner session can also preview the storefront while it is hidden from the public.

## What changed

- Vite/Worker configuration targets the owner's Cloudflare account, existing D1 database, and R2 bucket.
- Owner authorization verifies Cloudflare Access JWT signatures, issuer, audience, expiry, and the explicitly allowed owner email. An authenticated Access session or password session can preview the storefront during Coming Soon mode.
- Password sign-in uses the `OWNER_PASSWORD` Worker secret and an expiring, HttpOnly session cookie. Do not commit the password or set it as a plaintext Wrangler variable.
- Storefront visibility is stored in the D1 `settings` table. Migration `0007_storefront_mode.sql` initializes the store to Coming Soon; the Owner dashboard can switch it to Open to Public.
- Per-category visibility is stored in the D1 `category_visibility` table. Categories default to visible, and the Owner dashboard can hide them without changing their products.
- Custom category cover image keys are stored in D1 `settings` and the images in R2; the Owner dashboard replaces old covers after saving the new image.
- Product and storefront-mode APIs verify owner authorization.
- Cross-origin product mutations are rejected. Photo MIME types are restricted to JPG, PNG, WebP.
- Products support dedicated subcategory pages, grouped customer choices, optional R2 thumbnails, per-choice pricing, and per-choice stock. Leave a choice price blank to use the product price; use pricing and stock in at most one choice group per product. Stock must be set on every choice in its group, and product availability is the sum of those choice quantities.

## Setup and operations

1. Install dependencies with Node 22.13+ and pnpm 11.25: `pnpm install --frozen-lockfile`.
2. Configure a Cloudflare Access self-hosted application for the chosen hostname's `/owner` and `/api/owner/*` paths, including any additional hostnames used for administration. Allow ONLY `grabarzfarmstand@gmail.com`, with email one-time PIN or another explicitly chosen login method. Keep public storefront paths outside this policy. Do not create an Allow Everyone or Bypass rule for owner paths.
3. Set `ACCESS_TEAM_DOMAIN` (hostname only, ending in `.cloudflareaccess.com`) and `ACCESS_AUD` (the application's audience tag) in wrangler.jsonc. These are configuration identifiers, not API secrets. Verify the account's plan and any charge before enabling services.
4. Run `pnpm build`. Deploy through Cloudflare Workers, not Pages ZIP upload: `pnpm deploy`. This requires the owner's Cloudflare authorization. Never put API tokens in this repository or in chat.
5. Apply all pending D1 migrations to the existing database: `pnpm exec wrangler d1 migrations apply grabarz-checkout-test --remote`. Migration `0004` preserves the previous `orders` table as `orders_legacy`; `0005` adds the selected fulfillment method and fee to recent orders; `0007` seeds Coming Soon mode; `0008` seeds the Farmstand Announcement; `0009` creates the category visibility table; `0010` adds product subcategories and customer-choice options. For local development, use `pnpm exec wrangler d1 migrations apply grabarz-checkout-test --local`.
6. To enable password sign-in when Cloudflare Access does not intercept a request, add a Production Worker secret named `OWNER_PASSWORD` with a strong random value of at least 32 characters. Use Cloudflare Worker Settings → Variables and Secrets, or run `pnpm exec wrangler secret put OWNER_PASSWORD`. Keep the value private; do not put it in `wrangler.jsonc`, `.dev.vars`, or Git.
7. Configure these Stripe Worker variables in Cloudflare's Worker settings (or locally in the ignored `.dev.vars` file):
   - `STRIPE_SECRET_KEY`: Stripe secret key, stored as a secret.
   - `STRIPE_WEBHOOK_SECRET`: signing secret for the configured Stripe webhook endpoint, stored as a secret.
   - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`: Stripe publishable key. It is public, but must be from the same Stripe mode as the secret key.
   Use matching test keys while testing and matching live keys only after test checkout and webhook delivery work. Never commit or share the secret keys.
8. In Stripe's Webhooks settings, add `https://YOUR_PRODUCTION_HOST/api/stripe/webhook` and subscribe to `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Use the endpoint's signing secret as `STRIPE_WEBHOOK_SECRET`. Test and live mode have separate webhook endpoints/secrets.
9. Test the Coming Soon page on `/`, `/shop`, `/soap`, and category routes; verify `/about` and `/contact` remain available. Sign in as the owner and confirm you can preview the full storefront, switch to Open to Public, and switch back. Test category cover upload/replacement and confirm homepage cards and category headers show the new photos. Test product/subcategory management, `/category/{category}/{subcategory}` pages and `?subcategory=` filters, customer-choice thumbnails, per-choice pricing and stock, gallery navigation/lightbox, cart choice details, and sold-out behavior. Run a Stripe test checkout for pickup, shipping, and eligible local-delivery tiers; verify only the purchased choice stock is decremented and the paid order appears in Recent Orders with customer and fulfillment details. For pantry cottage-food orders, verify the Oregon shipping address before fulfillment. Confirm logout/expiry denies owner changes. Review draft image access (current image URLs are publicly readable if known).
10. Connect and verify the custom domain only after testing. Verify domain ownership and DNS state; a domain appearing in the dashboard is not proof of registration.

## Important limitations

This package is source code, not a drag-and-drop static website. GitHub must contain the unpacked source files, with package.json and wrangler.jsonc at repository root. Retain the old ZIP as a backup.

Stripe Checkout uses server-side product prices, offers eligible pickup and shipping methods, and filters local-delivery tiers by cart subtotal. It collects a US address and phone number. Cottage-food mail orders display an Oregon-only notice; because Stripe Checkout cannot restrict U.S. addresses by state, the Owner dashboard flags pantry orders that need Oregon-address verification before shipping. A signed webhook records selected product choices and fulfillment, records paid orders in D1, and decrements stock. Refunds and fulfillment coordination remain manual. Product photos have a 12 MB per-file limit and choice thumbnails have a 2 MB per-file limit; automatic compression is not implemented. Cloudflare free limits and possible R2 overages still apply; this migration is not a guarantee of zero costs or unlimited usage.

Legacy Sites helper files are retained for source completeness but the new build/owner paths do not use ChatGPT authentication. Do not publish via the legacy .openai manifest or old Sites scripts. Use only the build/deploy commands above.
