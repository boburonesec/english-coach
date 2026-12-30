# ADR 007: Focused practice and learner evidence without accounts

## Status

Accepted

## Context

Priorities have to be practised, carried into later conversations, and judged by evidence from several contexts. The project cannot pay for an AI call ([ADR 005](005-learner-carried-review.md)) and has no accounts, so nothing connected one conversation to the next.

## Decision

**Practice** is carried by the learner like a review. The application writes a practice request from the priorities that were not dismissed. The AI chat gives short situations, waits for the learner's own language before showing any answer, and reports each attempt as `used` or `not_yet`. The API keeps complete attempts for current priorities. A new import replaces the conversation's earlier practice.

**Learner identity** is a random 256-bit key in the browser's local storage. The API stores only its SHA-256 hash and no name or contact detail. Conversations saved before this decision have no learner.

**Learning targets** connect conversations. Each priority is evidence for one target. The review request lists up to ten earlier targets by number, and the answer may say that a priority repeats one of them or that one was `used` or `missed` in this conversation. A use counts only with a quote from the learner's own turn, and only for a target this learner owns and has not removed. Targets that lose all evidence when a review is replaced are deleted.

**Learner state is computed, not stored.** Each conversation gives one outcome per target, and a problem outweighs a use in the same conversation. The status looks at what happened since the last problem:

| Status | Rule |
| --- | --- |
| `primary_focus` | The latest conversation showed a problem, without successful practice since |
| `strengthening` | The latest conversation showed a use, or its priority was practised successfully |
| `stable` | Uses since the last problem weigh at least 3 and cover at least two topics |
| `maintenance` | Stable, but not seen for 30 days |

A live conversation weighs 1 and a pasted one 0.75, because the application cannot verify pasted words; stability therefore needs four pasted conversations. Practice alone never makes a target stable. The numbers are starting assumptions, not measured values.

**Recall** brings back at most three targets: those that needed work most often, then the most recent, with one place kept for a target due for maintenance. The learner sees them before choosing a topic, and the conversation request asks the AI partner to create natural chances to use them without mentioning them. The live conversation prompt does not receive them yet; the learner only sees them on the screen.

The learner can dismiss a priority or remove a target at any time, and both can be undone.

## Consequences

The whole loop works without running costs, but each step needs copying, and results depend on the chat. A chat can misjudge an attempt, miss a repeated target, or link the wrong one. Practice answers cannot be checked against a transcript.

Clearing the site's data or changing the browser starts a new learner, and the earlier evidence can then no longer be reached. Anyone using the same browser profile shares one learner. Accounts would remove these limits and could adopt an existing key.

A conversation can still be reviewed or practised only until the page is refreshed, or for 24 hours; saved evidence remains available after that.
