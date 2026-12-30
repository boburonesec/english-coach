# ADR 006: Coaching priority selection

## Status

Accepted

## Context

A review can hold many observations, but the learner should work on one to three. Choosing needs judgement about what matters most in a conversation. The application cannot pay for an AI call ([ADR 005](005-learner-carried-review.md)), and the stored observations carry no severity from which code could rank them or honestly explain a choice. Observations also mixed things that worked with things to improve.

## Decision

The AI chat proposes priorities in the same answer as the observations, code checks them, and the learner can dismiss them.

- Each observation has a kind, `strength` or `improvement`. An observation without a known kind is kept as unmarked.
- A priority has a short focus, a one-sentence reason, and the observations it rests on. It is kept only if at least one of those observations was accepted and is an improvement. One observation supports at most one priority.
- The first three usable priorities are kept in the answer's order. Code never adds one: if none is usable, the observations are saved and the screen says that there is no priority.
- A dismissed priority stays stored as dismissed and can be restored. Nothing takes its place, because the next candidate would be something the AI did not consider important enough.
- Observations and priorities are replaced in one transaction. Priorities get new IDs with every import, so a stale page cannot change a newer selection. Replacing a review also discards its dismissals.
- Reviews saved before this decision keep unmarked observations and no priorities. Nothing is guessed from their text.
- Selection lives in the Review module because it arrives in the same answer and must be replaced atomically with the observations. A Coaching module starts with focused practice.

## Consequences

Selection needs no extra copying and costs nothing. Its quality depends on the chat the learner uses: code proves that a priority is linked to the learner's own words, not that the note, the kind, or the choice is right. It also cannot check that the reason is really one plain sentence; it only limits its length.

A priority is a choice for one conversation. It is not learner state, and later slices must not treat it, or its dismissal, as a lasting conclusion about the learner.
