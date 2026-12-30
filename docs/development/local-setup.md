# Local setup

## Requirements

- Node.js 24 LTS
- pnpm 11 (the exact expected version is in the root `packageManager` field)

Topic selection runs without external services. Saving transcripts and reviews requires PostgreSQL (developed against version 17); without it, conversations still work but are not saved. A conversation held in another AI chat can be pasted in without any API key. A real WebRTC conversation requires an OpenAI project API key, GPT-Live access, microphone access, and browser audio playback on localhost or HTTPS.

## Install

```bash
corepack enable
pnpm install
```

## Realtime configuration

Create the API environment file:

```bash
cp apps/api/.env.example apps/api/.env
```

Set `OPENAI_API_KEY` in `apps/api/.env`. `OPENAI_LIVE_MODEL` defaults to `gpt-live-1`, and `WEB_ORIGIN` defaults to `http://localhost:3000`. Never place the API key in the web app or a `NEXT_PUBLIC_*` variable.

The web app defaults to `http://localhost:3001` for API requests. To override it:

```bash
cp apps/web/.env.example apps/web/.env.local
```

## Database

With PostgreSQL running, set `DATABASE_URL` in `apps/api/.env`. The user name is required; for a Homebrew installation it is your macOS user name (`whoami`). Then create the database and apply the migrations:

```bash
createdb english_coach
pnpm --filter @english-coach/api db:migrate
```

Run the `db:migrate` command again after pulling changes that add migrations.

`pnpm install` generates the Prisma client; after changing `apps/api/prisma/schema.prisma`, run `pnpm --filter @english-coach/api exec prisma migrate dev`, then `pnpm --filter @english-coach/api exec prisma generate`.

## Run

The API loads shared packages from their built output, so run `pnpm build` once after installing and after pulling changes to `packages/`.

Start all application development processes:

```bash
pnpm dev
```

Or run one process:

```bash
pnpm --filter @english-coach/web dev
pnpm --filter @english-coach/api dev
pnpm --filter @english-coach/worker dev
```

The web app defaults to <http://localhost:3000>. The API defaults to <http://localhost:3001>; `GET /health` returns `{ "status": "ok" }`. The worker prints that it is idle because nothing runs in the background. Without `OPENAI_API_KEY`, topic selection remains available and `POST /realtime/sessions` returns a controlled `503` response.

For a live smoke test, choose a topic on `/today`, start the conversation, grant microphone permission, listen for the concise opening question, speak for several turns, request one Hint, and end the conversation. Confirm the browser microphone indicator disappears, the transcript shows both speakers and reports that it was saved, and that a second conversation starts without refreshing. Then copy the review request into an AI chat, paste its answer back, and confirm that one to three priorities appear first, that you can dismiss and restore one, and that the other observations appear under your turns. Do the same with the practice request, then refresh the page and confirm that your learning points appear above the topics. If autoplay is blocked, use the displayed Play audio action.

For a check without an API key, choose a topic, copy the conversation request into an AI chat, talk, say “finish the conversation”, paste the transcript, check the preview, and save it. The review steps are the same.

## Verify

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The repository tests that need a database are skipped unless `TEST_DATABASE_URL` points to a migrated database:

```bash
TEST_DATABASE_URL=postgresql://your-database-user@localhost:5432/english_coach_test pnpm test
```

Run production builds with each workspace's `start` command after `pnpm build`:

```bash
pnpm --filter @english-coach/web start
pnpm --filter @english-coach/api start
pnpm --filter @english-coach/worker start
```

Finished transcripts and pasted reviews are stored in PostgreSQL; no audio is persisted. Priorities, practice results, and learning points are stored too and belong to a random key in the browser's local storage; clearing the site's data starts a new learner. Reviews need no API key.
