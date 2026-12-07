# Deploy

Cutroom deploys to Cloudflare Pages via GitHub Actions (`.github/workflows/deploy.yml`).

## Secrets

Add these two repository secrets (Settings → Secrets and variables → Actions):

| Secret | Description | How to obtain |
|--------|-------------|---------------|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token with permission to deploy Pages projects. | Cloudflare dashboard → My Profile → API Tokens → Create Token. Use the "Cloudflare Pages" template scoped to your account, or a custom token with `Cloudflare Pages:Edit` and `Cloudflare Workers:Scripts:Edit` on the account. |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID. | Cloudflare dashboard → select your account → the ID shown on the right-hand side of the overview page (or in the URL). |

## Triggers

The deploy workflow runs on:

- Pushes to `main` (after CI passes)
- Manual `workflow_dispatch` from the Actions tab

It does **not** run on pull requests.

## How it works

1. Checkout the repository.
2. Set up Node 22 and install dependencies (`npm ci --ignore-scripts`).
3. Download AI models (`node scripts/fetch-models.mjs`).
4. Build the static site (`npm run build`) into `out/`.
5. Deploy `out/` to Cloudflare Pages using `cloudflare/wrangler-action@v3` with `wrangler deploy`, per `wrangler.jsonc` (assets directory `./out`, 404-page fallback).

No secrets are hardcoded in the workflow; both are read from GitHub Actions secrets at runtime.
