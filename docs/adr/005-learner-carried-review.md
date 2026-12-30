# ADR 005: Learner-carried AI conversations and reviews

## Status

Accepted

## Context

ADR 004 places detailed review outside the realtime path. The original plan was a background job calling a paid model. The project must not incur running costs, so the application cannot call a paid AI provider for reviews. The live conversation of ADR 002 is also paid, so without a provider key there would be no transcript to review.

## Decision

The application makes no AI call for a review. The browser builds a review request containing the instructions and the numbered transcript. The learner copies it into any AI chat they choose and pastes the answer back. The API checks the answer against the stored transcript and saves it.

- An observation is kept only if its category is known and its quote appears in the learner turn it points to.
- The pasted answer is stored unchanged with the accepted observations. A new import replaces the previous review in one transaction.
- The conversation itself can also be held in another AI chat. The learner copies a conversation request, asks that chat for a labelled transcript, checks a preview, and saves it. The conversation is stored with source `pasted` and without timing. The live path of ADR 002 is unchanged and optional.
- The same answer also proposes coaching priorities; see [ADR 006](006-coaching-priority-selection.md).
- There is no queue, worker job, or shared database package, because nothing runs in the background.
- Until accounts exist, the browser creates a random 256-bit token for each conversation and keeps it in memory. The API stores only its SHA-256 hash and accepts a review only with the token, within 24 hours of finalization.

## Consequences

Reviews cost the project nothing and work with any AI chat, but they need manual steps, and answer quality depends on the chat the learner uses. The learner decides whether the transcript leaves the application; whatever they paste is subject to that chat's own terms.

For a pasted conversation the application cannot verify the words: the other chat may have corrected them, or the learner may have typed instead of spoken. Later learner-state work must weigh `pasted` evidence accordingly.

Quote checking proves that the words are in the stored transcript. It does not prove that the note about them is right, so observations remain evidence, not learner state.

Refreshing or closing the page loses the token, and that conversation can then no longer be reviewed. Accounts would remove this limit. If automatic review becomes affordable, the parser and tables can be reused; a background job then needs its own queue decision.
