# Tool choice

This page lists the tools, sandboxes, platforms, languages and frameworks PaySplit uses, and why I chose each one.

## What drove the choices

- **One person, one week.** Each tool had to be something I could ship and test properly in that time, not something to learn first.
- **Free tiers only.** Every host and sandbox below has a free plan that covers this build.
- **Real sandboxes, not mocks.** Pay-ins, payouts, name lookup, identity checks and email go through real provider sandboxes. Fake providers exist only for local runs and tests, and the API refuses to start with them in production.
- **The hard parts are graded hardest.** Money accuracy, the ledger, idempotency, webhooks and reconciliation needed a stack with transactions, row locks and reliable jobs.

## Language

| Choice | Why |
|---|---|
| **TypeScript** (strict) on both API and web | One language end to end, so the request and response shapes can be shared as code rather than copied. Strict mode catches nulls and missing cases at compile time, which matters when the values are money. |

## Repository and tooling

| Choice | Why | Considered instead |
|---|---|---|
| **pnpm workspaces + Turborepo** monorepo (`apps/api`, `apps/web`, `packages/contracts`) | One repo, one install, and one command for build, lint and test. Turborepo caches work so the shared package builds once. | Separate repos: the shared schemas would drift. |
| **zod** schemas in `packages/contracts` | One contract: the API validates requests with the same schemas the web uses for its forms and fetchers. A field rule changes in one place. | Separate DTO classes on each side. |
| **Vitest** | Fast, TypeScript-native, and one runner for unit and e2e tests across packages. | Jest: slower with TypeScript and needs more setup. |
| **Supertest** | Runs real HTTP requests against the NestJS app in e2e tests. | — |
| **Docker Compose** (Postgres 16, Redis 7) | Local and test databases match production engines. The e2e tests use a real Postgres, so locks, unique indexes and transactions behave as they will live. | SQLite or in-memory fakes: they hide exactly the concurrency bugs the tests are there to catch. |
| **Prettier** | Consistent formatting with no debate. | — |

## Backend

| Choice | Why | Considered instead |
|---|---|---|
| **Node.js 22 + NestJS 11** | Modules, dependency injection and guards suit this design. Each provider (payments, KYC, email) sits behind a port with swappable adapters, and access rules live in guards, not in each handler. | Express or Fastify on their own: quicker to start, but I'd have had to build that structure myself. |
| **PostgreSQL 16** | Transactions, row locks (`SELECT … FOR UPDATE`), unique and partial indexes, and check constraints. These are the tools that make "never pay twice" and "the ledger always balances" enforceable in the database, not just in code. | MongoDB: weaker multi-row transactions for a double-entry ledger. |
| **TypeORM** with forward-only migration files | First-class NestJS support, explicit pessimistic locks, and `synchronize` switched off so the schema only changes through reviewed migrations. A test builds a fresh database from the migrations and fails if it doesn't match the entities. | Prisma: weaker row-level locking. Drizzle: good, but less NestJS support. |
| **Redis + BullMQ** | The pay-cycle jobs need retries with backoff, a failure path, and one run at a time across restarts. These are: the 5-minute sweep, the 10-minute reconciliation, daily reminders and the monthly summary. Redis also backs the rate limits. | pg-boss (Postgres-only queue): fewer moving parts, a fair fallback. node-cron: no retries and runs twice if two servers start. |
| **@node-rs/argon2** | argon2id is the current recommendation for password hashing; this binding is fast and needs no compiler on the host. | bcrypt. |
| **helmet, @nestjs/throttler, cookie-parser** | Security headers, rate limits on sign-in and other sensitive routes, and httpOnly session cookies. The browser never holds an API token. | — |
| **nestjs-pino** | Structured JSON logs with request ids and redaction, so logs can be searched without leaking secrets. | console logging. |
| **@sentry/nestjs** | Error tracking on the free tier; it only switches on when `SENTRY_DSN` is set, and personal data is not sent. | — |
| **@nestjs/swagger** | The API is documented as OpenAPI and served at `/docs`. | Hand-written YAML: goes stale. |
| **pdfkit** | Server-side PDF receipts and statements with no headless browser. | Puppeteer: heavy and slow on a free host. |

### Money and ledger rules (choices, not libraries)

- Amounts are **integers in kobo**, never floats, and the currency is stored with them.
- A **double-entry ledger**: every movement is a set of postings that must balance, and balances are derived from it. A correction is a new reversing entry, never an edit.
- **Idempotency keys** on run-now and wallet withdrawals. **Unique references** on salary payments and transfers. **Row locks** wherever two requests could race.

## Sandboxes and providers

| Choice | Used for | Why | Considered instead |
|---|---|---|---|
| **Paystack (test mode)** | Dedicated virtual account per user (salary pay-in), bank list, account-name lookup, transfer recipients and transfers (payouts), signed webhooks | One Nigerian provider covers the whole money path in its sandbox: collection account, name lookup and payouts. Pay-ins fund the split, so the user's own bank account is never debited. Webhooks are checked with HMAC-SHA512 over the raw body. | Flutterwave: similar features, but I already had a Paystack account set up. |
| **Dojah (sandbox)** | BVN and NIN lookup, selfie liveness and face match | Covers Nigerian IDs and liveness from one vendor with a free sandbox. It sits behind a verification port, and a country router sends other regions a clear "not available yet" message instead of a wrong check. | Paystack BVN match: no NIN and no liveness. Prembly or Smile ID: similar coverage; Dojah's sandbox had published test numbers I could build against. |
| **Resend** | Transactional email: verification code, welcome, KYC result, receipts, failed-transfer alerts, upcoming split, monthly summary, new sign-in | Simple API, free tier, good deliverability, and I already had an account. In-app notifications are a table in our own database, so no extra vendor. | SendGrid, Postmark, Mailtrap. |

Each provider has a **noop/log adapter** for local runs and tests. Config is checked at start-up: a provider switched on without its keys stops the app, and a fake provider is refused in production.

## Frontend

| Choice | Why | Considered instead |
|---|---|---|
| **Next.js 15 (App Router) + React 19** | Server-side calls to the API with the session in an httpOnly cookie, so the browser never sees a token. The web host can also forward `/api` to the private API. The admin console is a route group in the same app: one deploy, shared components. | A single-page app holding a bearer token in the browser. |
| **Tailwind CSS 4** | Made it practical to match the Figma board pixel for pixel, with the design's own colours and spacing as tokens. | A component kit (MUI, shadcn): faster to start, but further from the Figma. |
| **SWR** | Client data fetching with loading, error and revalidation states, and stale answers ignored. | React Query: equally good; SWR is smaller. |
| **Recharts** | The dashboard donut and bar charts. | Chart.js. |
| **lucide-react** | Icons. | — |

## Hosting and platforms

| Choice | Hosts | Why | Considered instead |
|---|---|---|---|
| **Vercel** | Web app | Best-supported host for Next.js, free tier, deploys on every push, preview URLs per branch. | Netlify. |
| **Render** | API (and the job worker in the same process on the free plan) | Runs a long-lived Node server with background jobs, which serverless functions can't. Database migrations run before the server starts, so a deploy never serves an old schema. | Fly.io, Railway. |
| **Neon** | PostgreSQL | Free managed Postgres that doesn't expire, with branching for safe testing. | Render Postgres: its free database expires. |
| **Render Key Value** | Redis for BullMQ and rate limits | Free, and in the same network as the API. | Upstash. |
| **GitHub** | Source, with `dev → staging → main` branches | Render and Vercel deploy from it. | — |

## Trade-offs I accepted

- **API and worker share one process** on Render's free plan. On a paid plan the worker would be its own service. The jobs are already idempotent and claim their work, so splitting them later is a config change.
- **Free hosts sleep when idle**, so the first request after a quiet period is slow. That's fine for a demo, and the first thing to upgrade before real users.
- **Production identity checks:** the Dojah adapter is built and tested against its sandbox rules. Production stays on the noop provider until the Dojah keys are set on the host.
- **No continuous integration workflow in the repo yet.** Lint, typecheck, the production build and all tests are run before each push; the commands are in the README.
