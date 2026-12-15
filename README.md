# PaySplit

PaySplit splits a salary the moment it lands. Each user gets a dedicated bank account for their salary. When money arrives, their split rules run in priority order. Each rule sends a fixed amount or a percentage to a savings wallet inside PaySplit, or by bank transfer to a beneficiary. Whatever is left stays in the salary account.

- **Web:** https://paysplit-olareign.vercel.app
- **API:** https://paysplit-api-rhe8.onrender.com (OpenAPI docs at `/docs`, health at `/health`)
- **Admin console:** `/admin/sign-in` on the web app

Payments and KYC run against **Paystack test mode** and the **Dojah sandbox**. No real money moves.

## Demo video

Watch the PaySplit demo: https://drive.google.com/drive/project/1B9iizi6dSHZ2iuJ1XcoqwpcB6hAxggo?usp=sharing

![Landing page](.github/screenshots/landing.jpg)

## Screens

| Dashboard | Split rules |
|---|---|
| ![Dashboard](.github/screenshots/dashboard.jpg) | ![Split rules](.github/screenshots/rules.jpg) |

| Splits | One split, rule by rule |
|---|---|
| ![Splits](.github/screenshots/splits.jpg) | ![Split detail](.github/screenshots/split-detail.jpg) |

| Transactions | Wallets and beneficiaries |
|---|---|
| ![Transactions](.github/screenshots/transactions.jpg) | ![Destinations](.github/screenshots/destinations.jpg) |

| Admin: split runs | Phone (390px) |
|---|---|
| ![Admin split runs](.github/screenshots/admin-runs.jpg) | <img src=".github/screenshots/phone-split-detail.jpg" width="260" alt="Split detail on a phone"> |

## How it works

```
Paystack (DVA credit)
   │  webhook, HMAC-SHA512 over the raw body
   ▼
provider_events (unique per event id) ──► salary_payments (one per event)
   │
   ▼  BullMQ job, one split run per salary payment (unique index)
split run ── rules in priority order ──► wallet credit   (ledger only)
                                     └─► bank transfer   (Paystack transfer)
                                              │
                         transfer.success / failed / reversed webhooks
                         + a sweep that reconciles UNCONFIRMED transfers
```

- **Double-entry ledger.** Every movement is a ledger transaction whose entries sum to zero. Balances are derived from entries and are never edited directly. Money is stored as integer kobo.
- **Idempotency everywhere money moves.**
  - Webhooks are deduplicated by provider event id.
  - Each salary payment gets at most one split run.
  - Transfer references are unique.
  - "Run split now" requires an `Idempotency-Key`, which is claimed in the database before any work starts.
- **No guessing on timeouts.** A transfer the provider has not confirmed is marked `UNCONFIRMED`. It is re-checked with the provider before anything retries or refunds it. Failed or reversed transfers return their money to the salary account.
- **Ports and adapters.** Payments, KYC and mail sit behind interfaces in `apps/api/src/providers/ports.ts`: Paystack, Dojah and Resend in production, and `noop`/`log` adapters locally. Config is validated at start-up, and production refuses `noop` providers and test keys.
- **Sessions.** The API token lives in an httpOnly cookie. The Next.js app calls the API from the server through `/api/*`, so the browser never holds the token. The session row is checked on every request.

## Tool choice

The tools, sandboxes, platforms and frameworks used, and why: [TOOL-CHOICE.md](TOOL-CHOICE.md).

## Repository layout

```
apps/api            NestJS 11, TypeORM, BullMQ, Postgres, Redis
  src/modules       auth, onboarding (KYC + account), destinations, splits, activity, admin
  src/providers     Paystack, Dojah, Resend, noop adapters
  src/migrations    forward-only SQL migrations
  test/             e2e tests against a real Postgres
apps/web            Next.js 15 (App Router), Tailwind 4
packages/contracts  zod schemas shared by the API and the web
```

## Run locally

Requirements: Node 22, pnpm 10 and Docker.

```bash
pnpm install
```

```bash
docker compose up -d
```

This starts Postgres on `localhost:55440` and Redis on `localhost:6390`.

```bash
cp apps/api/.env.example apps/api/.env
```

```bash
cp apps/web/.env.example apps/web/.env.local
```

Fill in `SESSION_SECRET` and `DATA_ENCRYPTION_KEY` (the example file shows how to generate them). Set `PAYMENT_PROVIDER=noop`, `KYC_PROVIDER=noop` and `MAIL_PROVIDER=log` to run without any provider keys.

```bash
pnpm --filter api db:migrate
```

```bash
pnpm dev
```

The API runs on http://localhost:4100 and the web app on http://localhost:3100.

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to get an admin account. The migrate step creates the admin, or updates its password on each deploy. It refuses to promote an existing customer account.

## Full setup guide

This section walks through setting PaySplit up from a fresh machine, step by step. The short version is in **Run locally** above. Every value below is a placeholder: never commit real keys, and keep secrets only in `.env` files (which git ignores) or in your host's settings.

### 1. Prerequisites

| Tool | Version | Why |
|---|---|---|
| Node.js | 22.x | runs the API, the web app and the build tools |
| pnpm | 10.x (the repo pins `pnpm@10.33.0`) | workspace package manager; `corepack enable` installs the pinned version |
| Docker + Docker Compose | any recent version | runs Postgres 16 and Redis 7 for local work and e2e tests |
| OpenSSL | any | generates the secrets below |
| Git | any | clone the repo |

### 2. Clone and install

```bash
git clone https://github.com/olareign/paysplit.git
cd paysplit
corepack enable
pnpm install
```

This is a pnpm + Turborepo monorepo (`apps/api`, `apps/web`, `packages/contracts`). `pnpm install` at the root installs all three. `packages/contracts` is built first automatically whenever you run `dev`, `build`, `typecheck` or `test` through Turbo.

### 3. Start Postgres and Redis

```bash
docker compose up -d
```

| Service | Address on your machine | Login |
|---|---|---|
| Postgres 16 | `localhost:55440`, database `paysplit` | user `paysplit`, password `paysplit` (local only) |
| Redis 7 | `localhost:6390` | none |

These local credentials only exist inside the Docker container. Use your own strong credentials anywhere else.

### 4. Create the env files

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Generate the secrets and paste each result into `apps/api/.env`:

```bash
openssl rand -base64 48   # SESSION_SECRET
openssl rand -base64 32   # DATA_ENCRYPTION_KEY (must decode to exactly 32 bytes)
openssl rand -hex 32      # PROXY_SECRET (optional; put the same value in apps/web/.env.local)
```

### 5. API environment variables (`apps/api/.env`)

The API validates these at start-up (`apps/api/src/config/env.ts`) and refuses to boot if any is missing or invalid. A blank line such as `KEY=` counts as unset, so the default applies.

**Core**

| Variable | Required | Default | What it does | Local value |
|---|---|---|---|---|
| `APP_ENV` | yes | none | `local`, `test`, `staging` or `production`. There is no default on purpose, so a deploy can't fall back to local settings. `production` refuses `noop`/`log` providers. | `local` |
| `PORT` | no | `4100` | Port the API listens on. | `4100` |
| `DATABASE_URL` | yes | none | Postgres connection string. | `postgres://paysplit:paysplit@localhost:55440/paysplit` |
| `DATABASE_SSL` | no | `false` | `true` for hosted Postgres such as Neon. | `false` |
| `REDIS_URL` | yes | none | Redis connection string for BullMQ jobs and rate limits. | `redis://localhost:6390` |
| `WEB_ORIGIN` | yes | none | Web app URL. Used for CORS and for links in emails. | `http://localhost:3100` |
| `SESSION_SECRET` | yes | none | Signs session tokens. At least 32 characters. | output of `openssl rand -base64 48` |
| `DATA_ENCRYPTION_KEY` | yes | none | Encrypts stored ID numbers. Base64 of exactly 32 bytes. Don't change it after data exists, or old records can't be decrypted. | output of `openssl rand -base64 32` |
| `COOKIE_DOMAIN` | no | unset | Cookie domain for the session cookie. Leave blank unless the web and API share a parent domain. | blank |
| `PROXY_SECRET` | no | unset | Shared with the web app so the API trusts the visitor address the web app forwards (used for rate limits and audit). At least 32 characters. Must match the web value exactly. | blank, or a generated value |

**Payments (Paystack)**

| Variable | Required | Default | What it does |
|---|---|---|---|
| `PAYMENT_PROVIDER` | no | `paystack` | `paystack`, or `noop` to run with no payment keys (not allowed in production). |
| `PAYSTACK_SECRET_KEY` | when `PAYMENT_PROVIDER=paystack` | none | Paystack secret key, from the Paystack dashboard under Settings, API Keys & Webhooks. Use the **test** key (it starts with `sk_test_`) everywhere except a real live launch. It also verifies webhook signatures. |
| `PAYSTACK_PREFERRED_BANK` | no | `test-bank` | Bank used for dedicated salary accounts. Keep `test-bank` in test mode; use the bank Paystack enables for your live account. |

**KYC (Dojah)**

| Variable | Required | Default | What it does |
|---|---|---|---|
| `KYC_PROVIDER` | no | `dojah` | `dojah`, or `noop` to skip real identity checks (not allowed in production). |
| `DOJAH_APP_ID` | when `KYC_PROVIDER=dojah` | none | App ID from your Dojah dashboard. |
| `DOJAH_SECRET_KEY` | when `KYC_PROVIDER=dojah` | none | Secret key from your Dojah dashboard. Use the sandbox key with the sandbox URL. |
| `DOJAH_BASE_URL` | no | `https://sandbox.dojah.io` | Dojah API base URL. Keep the sandbox URL unless you have live access. |

**Email (Resend)**

| Variable | Required | Default | What it does |
|---|---|---|---|
| `MAIL_PROVIDER` | no | `resend` | `resend`, or `log` to print emails (such as sign-in codes) to the API console instead of sending them (not allowed in production). |
| `RESEND_API_KEY` | when `MAIL_PROVIDER=resend` | none | API key from your Resend dashboard. |
| `MAIL_FROM` | no | `PaySplit <onboarding@resend.dev>` | Sender. Resend's shared `resend.dev` sender only delivers to your own Resend account address, so verify your own domain in Resend before sending to real users. |

**Jobs, limits, monitoring and admin**

| Variable | Required | Default | What it does |
|---|---|---|---|
| `RUN_JOBS` | no | `true` | `true` runs the BullMQ worker inside this API process. Set `false` on an instance that should only serve HTTP. |
| `MAX_TRANSFER_KOBO` | no | `500000000` (₦5,000,000) | Largest single bank transfer a split rule may send, in kobo. |
| `DAILY_TRANSFER_LIMIT_KOBO` | no | `1000000000` (₦10,000,000) | Most a user can send out by bank transfer in a day, in kobo. |
| `SENTRY_DSN` | no | unset | Sentry project DSN for error reports. Leave blank to turn Sentry off. |
| `ADMIN_EMAIL` | no | unset | Email for the admin console account. |
| `ADMIN_PASSWORD` | no | unset | Admin password, at least 12 characters. With `ADMIN_EMAIL`, the migrate step creates the admin or updates its password. |

To run locally with **no provider keys at all**, set:

```env
PAYMENT_PROVIDER=noop
KYC_PROVIDER=noop
MAIL_PROVIDER=log
```

### 6. Web environment variables (`apps/web/.env.local`)

Next.js loads `.env.local` on its own.

| Variable | Required | Default | What it does | Local value |
|---|---|---|---|---|
| `API_URL` | yes in production | `http://localhost:4100` | Where the web app's `/api/*` requests are proxied. Read at build time (Turbo passes it through), so rebuild after you change it. | `http://localhost:4100` |
| `PROXY_SECRET` | no | unset | Same value as the API's `PROXY_SECRET`. Lets the web app forward the visitor address securely. Leave both blank or set both. | blank, or the same generated value |

### 7. Run the database migrations

The API scripts read settings from the process environment and don't load `apps/api/.env` by themselves, so load the file into your shell first:

```bash
pnpm --filter @paysplit/contracts build
cd apps/api
set -a; . ./.env; set +a
pnpm db:migrate
```

The first line builds the shared `packages/contracts` package, which the API needs at runtime.

`db:migrate` builds the API and applies the forward-only migrations in `apps/api/src/database/migrations`. If `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set, it also creates or updates the admin account. It won't promote an existing customer account; to do that on purpose, run `pnpm seed:admin` with the same variables set.

### 8. Start the apps

Run each app in its own terminal. In the shell from step 7 (still in `apps/api`, with the env loaded):

```bash
pnpm dev
```

In a second terminal, from the repo root:

```bash
pnpm --filter @paysplit/web dev
```

`pnpm dev` at the repo root starts both through Turbo, but Turbo 2 can leave out environment variables it wasn't told about, so the API may not see the values you exported. The two-terminal way avoids that.

| App | URL |
|---|---|
| Web | http://localhost:3100 |
| API | http://localhost:4100 |
| API docs (OpenAPI) | http://localhost:4100/docs |
| Health check | http://localhost:4100/health |
| Admin console | http://localhost:3100/admin/sign-in |

With `MAIL_PROVIDER=log`, sign-in and verification codes appear in the API console.

### 9. Run the tests

```bash
docker compose up -d
pnpm typecheck
pnpm test
```

The e2e tests need the Docker Postgres and Redis running. They build their own settings in code (no `.env` is read), create a separate local `paysplit_test` database, and refuse to run against anything that isn't a local `*_test` database. No real provider is called.

### 10. Deploy

**Database (Neon Postgres).** Create a project and copy its connection string into the API's `DATABASE_URL`, and set `DATABASE_SSL=true`.

**Redis.** Create a Redis instance (for example on Render or Upstash) and put its URL in `REDIS_URL`.

**API on Render.** Create a Web Service from this repo:

| Setting | Value |
|---|---|
| Root directory | repo root (leave blank) |
| Build command | `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @paysplit/contracts build && pnpm --filter @paysplit/api build` |
| Start command | `cd apps/api && node dist/migrate.js && node dist/main.js` |
| Health check path | `/health` (recommended) |
| Environment | every API variable from step 5, with `APP_ENV=production` (or `staging`), real provider names (`paystack`, `dojah`, `resend`), `WEB_ORIGIN` set to your web URL, and fresh secrets that you don't reuse from local |

**Web on Vercel.** Import the repo and set the root directory to `apps/web`. Add `API_URL` (your Render API URL) and, if you use it, the same `PROXY_SECRET` as the API. Redeploy after changing `API_URL`.

**Paystack webhook.** In the Paystack dashboard, set the webhook URL to `<your-api-url>/webhooks/payments/paystack` (or `<your-web-url>/api/webhooks/payments/paystack`).

**Admin.** Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` on Render. Each deploy's migrate step keeps the admin in sync.

### Troubleshooting

- **`Invalid environment configuration`** at start-up: the message names each missing or invalid variable. The usual causes are an empty `APP_ENV`, a short `SESSION_SECRET`, or a `DATA_ENCRYPTION_KEY` that isn't 32 bytes in base64.
- **`production refuses noop/log providers`**: production needs `paystack`, `dojah` and `resend` with their keys.
- **Web pages can't reach the API**: check `API_URL`, then rebuild the web app.
- **Rate limits hit everyone at once in production**: set the same `PROXY_SECRET` on both Render and Vercel.
- **Can't connect to Postgres or Redis locally**: run `docker compose up -d` and check ports `55440` and `6390` are free.

## Tests

```bash
pnpm typecheck
```

```bash
pnpm test
```

API tests run with Vitest and cover two levels:
- **Unit tests** for the allocation maths, transfer references, webhook signatures and env validation.
- **e2e tests** against a disposable Postgres database. They cover:
  - duplicate and concurrent webhooks
  - one run per salary payment
  - "run now" replay and races
  - ledger invariants
  - transfer success, failure and reversal races
  - concurrent wallet withdrawals
  - the KYC gate

## Deploy

| Part | Host | Notes |
|---|---|---|
| Web | Vercel | root `apps/web`, env `API_URL` |
| API + worker | Render | start runs `node dist/migrate.js && node dist/main.js` |
| Database | Neon Postgres | migrations run before the server starts |
| Queue | Redis | BullMQ jobs and rate limits |

Secrets live only in the host settings. Set the Paystack webhook URL to `<api>/webhooks/payments/paystack` (or `<web>/api/webhooks/payments/paystack`, which the web app rewrites to the API unchanged).

## Not verified

- Live (non-test) money movement and real bank settlement timing.
- Provider behaviour beyond the Paystack test mode and the Dojah sandbox.
- Real devices beyond browser emulation at 390, 768 and 1280px.
