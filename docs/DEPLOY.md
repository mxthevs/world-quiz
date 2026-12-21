# Deploying

The site and the daily challenge API run as one Cloudflare Worker with static assets, on the Workers free plan. `wrangler.jsonc` configures it and the `deploy` job in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) publishes it after every green push to `main`.

## How requests are served

- **Static assets** (`dist/`, built with `BASE_PATH=/`): every page, script, image and the service worker. They are free, unlimited and do not count towards the Worker's request limit.
- **`public/_redirects`** rewrites each daily URL to its locale's daily page (`/en/daily/2027-01-05/flag/` serves `/en/daily/` with status 200). Cloudflare reads the file and does not serve it.
- **`public/_headers`** sets response headers: map tiles get `Content-Type: application/x-protobuf`, a type Cloudflare compresses (it has none for `.pbf`). Cloudflare reads the file and does not serve it.
- **The Worker** (`worker/index.ts`) runs only for `/api/*` (`run_worker_first`). See [Daily challenge](ARCHITECTURE.md#daily-challenge).
- Unknown paths get `dist/404.html` with status 404 (`not_found_handling`).

On the free plan the Worker gets 100,000 requests a day, reset at 00:00 UTC. Past that, `/api/*` answers 429 while pages keep loading; the site shows the daily challenge as unavailable, and days already played keep working. If traffic gets near the limit, move to Workers Paid: no code change is needed.

## One-time setup

### Cloudflare

1. Create an account and pick a `workers.dev` subdomain (**Workers & Pages**). The site is served at `https://wq.<subdomain>.workers.dev`.
2. Note the **Account ID** (Workers & Pages sidebar, or the account home page).
3. Create an API token for CI: **Manage account → Account API Tokens → Create Token**, template **Edit Cloudflare Workers**, restricted to this account (and to the zone of a custom domain, if any).
4. Create a KV namespace (**Storage & Databases → Workers KV → Create**) and put its ID in `kv_namespaces` in `wrangler.jsonc`. The ID is not a secret.

### GitHub

In **Settings → Secrets and variables → Actions**:

| Kind     | Name                    | Value                                                     |
| -------- | ----------------------- | --------------------------------------------------------- |
| Secret   | `CLOUDFLARE_API_TOKEN`  | The token from step 3                                     |
| Secret   | `CLOUDFLARE_ACCOUNT_ID` | The account ID from step 2                                |
| Variable | `CLOUDFLARE_ENABLED`    | `true` (turns the deploy job on)                          |
| Variable | `SITE_URL`              | The public URL, e.g. `https://wq.<subdomain>.workers.dev` |

`SITE_URL` is used at build time for the sitemap, canonical URLs and share images; the deploy fails without it.

### After the first deploy

1. **Set `DAILY_SECRET`.** Generate a value and add it as a secret on the Worker (**Workers & Pages → wq → Settings → Variables and Secrets → Add**, type **Secret**), or run `pnpm exec wrangler secret put DAILY_SECRET`:

   ```bash
   openssl rand -base64 32
   ```

   Keep a copy in a password manager. Secrets persist across deploys. Until it is set, the API answers 503 for released days. Never commit it or pass it through CI.

2. **Custom domain (optional).** With the domain on Cloudflare, add it in **wq → Settings → Domains & Routes → Add → Custom domain**, then update the `SITE_URL` variable and redeploy: **Actions → CI → Run workflow** on `main` (variables are read at build time, so a change takes effect only with the next deploy).

3. **Turn GitHub Pages off** once the Worker serves the site: delete the `PAGES_ENABLED` variable if it exists, and disable Pages in **Settings → Pages**.

## Rotating `DAILY_SECRET`

Set a new value as above. Days already frozen in KV keep their questions; every day not yet served changes. Rotate only if the secret leaks.

## Local checks

`pnpm run dev`, `pnpm run preview` and the end-to-end tests use the local stand-in in `tools/local-cloudflare.mjs` (see [Local development](ARCHITECTURE.md#daily-challenge)). To run the real Cloudflare runtime against a build:

```bash
pnpm run build
pnpm exec wrangler dev --var DAILY_SECRET:local-dev-secret
```

`pnpm exec wrangler deploy --dry-run` bundles the Worker without an account and lists its bindings.
