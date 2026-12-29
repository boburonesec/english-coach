# Vertical slice order

Each slice should deliver a narrow end-to-end behavior and leave the application in a working, testable state. Avoid creating infrastructure or abstractions solely for a later slice.

1. **Repository/bootstrap — implemented.** Workspace, runnable shells, quality checks, and source-of-truth documentation are in place.
2. **Topic selection — implemented.** `/today` loads a deterministic three-topic catalogue from `GET /topics/options`; the learner's choice remains frontend-local and exposes the ID for the next slice.
3. **Realtime session establishment — implemented; live acceptance requires credentials.** The browser sends its SDP offer and selected topic ID through the backend control plane, applies the OpenAI Live answer, waits for `session.started`, and can disconnect cleanly. The microphone stays muted and conversation behavior remains disabled in this slice.
4. **Realtime voice conversation — implemented; live qualitative acceptance requires credentials.** The server-owned prompt creates a natural B1-level topic discussion with communication before correction. The browser activates the microphone only after verified session readiness, plays remote speech, supports explicit Hint and graceful End Conversation, and cleans resources for retry.
5. **Transcript/session finalization — implemented; live acceptance requires credentials.** The browser collects both speakers' transcript fragments, builds ordered turns when the session ends, shows them, and stores them once through `POST /conversations`.
6. **Post-session review — implemented without a paid AI call; accepted with one real pasted conversation and AI answer.** The learner copies a review request into any AI chat and pastes the answer back. The API stores observations that match the transcript, and the screen shows them next to the learner's words. This replaces the planned background job; see [ADR 005](../adr/005-learner-carried-review.md). A conversation held in another AI chat can be pasted in too, so the loop works without a provider key.
7. **Coaching priority selection** — choose one to three high-value priorities from review observations.
8. **Focused practice** — require active production against selected priorities.
9. **Learner-state update** — update evidence-backed beliefs without turning single observations into permanent labels.
10. **Next-session recall/reuse** — deliberately reuse prior learning in a different context.
11. **Progress/assessment later** — expose progress only after the evidence model and learning loop are validated.

Adaptive session intensity, broad assessment dashboards, and additional exercise formats remain later work unless a slice proves they are necessary.
