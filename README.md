# English Coach

English Coach is a conversation-first product designed to help people become more comfortable using English in professional and everyday situations. The current vertical slice supports choosing a curated topic and holding a live, speech-to-speech English conversation over WebRTC, keeping its transcript, and reviewing it with an AI chat of your choice.

## Workspace

- `apps/web` — Next.js topic-selection and live-conversation experience
- `apps/api` — NestJS control plane for topics, realtime session establishment, finished conversations, and reviews
- `apps/worker` — runnable background-worker shell
- `packages/contracts` — shared API contracts
- `packages/domain` — shared product/domain types
- `packages/ai` — narrow OpenAI Live provider boundary
- `docs` — product, architecture, ADR, and development source of truth

## Quick start

Requirements: Node.js 24 LTS and pnpm 11. Saving transcripts and reviews also requires PostgreSQL; see [local setup](docs/development/local-setup.md#database).

```bash
pnpm install
pnpm dev
```

The web app runs at <http://localhost:3000> and the API at <http://localhost:3001>. See [local setup](docs/development/local-setup.md) for individual commands and verification checks.

## Repository checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Before making meaningful product or architecture changes, read `AGENTS.md` and the relevant documents under `docs/`.

## Current scope

Task 006 is implemented: the backend owns the conversation prompt and provider credentials, browser audio travels directly to OpenAI Live, and the finished transcript is shown to the learner and stored in PostgreSQL. Live qualitative acceptance requires a valid `OPENAI_API_KEY`. A conversation held in another AI chat can be pasted in instead, which needs no key. The learner can copy a review request into any AI chat and paste the answer back; the application makes no AI call for either. Coaching and learner-state updates remain future vertical slices.
