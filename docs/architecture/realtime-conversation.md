# Realtime conversation

Realtime speech-to-speech over WebRTC is the primary conversation path. Persistence happens only after the session ends; review and learner-state work stay outside the realtime path.

```text
Browser
   |
   | control/signaling
   v
Backend
   |
   v
OpenAI Live

Browser <==== WebRTC audio ====> OpenAI Live
```

## Implemented conversation flow

1. The browser requests microphone access, creates an `RTCPeerConnection`, adds the audio track in a disabled state, and creates the `oai-events` data channel.
2. The browser creates an SDP offer, sets it locally, waits for ICE gathering to complete, and sends only `{ topicId, sdp }` to `POST /realtime/sessions`.
3. The backend validates the request and resolves the curated topic by ID. Browser-supplied topic text is never trusted.
4. The backend builds the conversation instructions from the trusted topic. They define an adult B1-level discussion, a concise opening, communication-before-correction behavior, varied follow-ups, and explicit-request-only hints.
5. The concrete provider adapter calls OpenAI Live `POST /live/sessions` through the official SDK with those server-owned instructions, a narrow data-channel event allowlist, model configuration, and the WebRTC offer.
6. The backend returns only `{ sessionId, sdp }`, where `sdp` is the provider answer.
7. The browser applies the remote answer and waits for both the WebRTC connection and the Live `session.started` data-channel event before enabling meaningful microphone transmission.
8. The browser enables the negotiated microphone track and sends a fixed `session.commentary.append` signal asking the model to begin. The full prompt and trusted topic remain server-side.
9. A Hint click sends another fixed commentary signal. The server-owned prompt limits the result to a short phrase starter, word, or sentence structure and prohibits automatic hints.
10. The opening acknowledgement only confirms that the command entered the provider timeline. The UI remains in `opening` until both command acceptance and the first non-empty `session.output_transcript.delta` have arrived, in either order. After acceptance, a bounded watchdog fails and cleans up the session if assistant output never starts; it does not estimate audio playback completion.
11. End Conversation disables the microphone immediately, sends `session.close`, waits for `session.closed` where possible, then releases all local and remote media resources. If the close command cannot be sent, local cleanup completes immediately.

The backend is the trusted control plane. `OPENAI_API_KEY` and provider response details remain server-side. The browser receives only the normalized session identifier and SDP answer needed to complete the peer connection.

The backend does not proxy realtime audio. Direct browser-to-provider media avoids avoidable latency, bandwidth, and operational complexity.

## Transcript finalization

- The data channel delivers `session.input_transcript.delta` (learner) and `session.output_transcript.delta` (partner). The browser keeps the fragments in memory; nothing is sent to the backend during the conversation.
- When the session ends for any reason, including a failure, the browser builds turns. Each speaker's fragments stay in delivery order, and session timestamps order the two speakers. The provider has no transcript-done event, so waiting for `session.closed` is what lets late fragments arrive.
- The transcript is shown immediately. If it contains learner speech, the browser sends `{ source: "live", sessionId, topicId, accessToken, turns }` to `POST /conversations`.
- The backend validates it and writes the conversation and its turns in one transaction. The provider session ID is unique, so a retry returns the existing record and never overwrites it.
- A database failure does not affect live conversation. The learner sees that saving failed and can retry until they start another conversation or leave the page.

Closing the tab mid-conversation loses that transcript. The transcript comes from the browser and there are no user accounts yet, so stored conversations have no owner and the API does not expose them for reading. The access token, created by the browser and stored only as a hash, permits adding a review and nothing else. Both must be settled before the product serves more than one local learner.

## Pasted conversations

A conversation can also be held in another AI chat, without this realtime path. The browser builds the conversation request, reads the pasted transcript, and shows a preview. It reads `LEARNER:` and `PARTNER:` labels first, then common English chat labels such as `You said:`. Saving uses the same `POST /conversations` with `source: "pasted"`, a browser-made session ID, and null timing.

## Review

1. After the transcript is saved, the browser builds a review request from the turns it already holds. The learner copies it into an AI chat.
2. The learner pastes the answer back. The browser sends `{ answer }` to `PUT /conversations/:id/review` with the access token in the `Authorization` header.
3. The API finds the JSON in the answer and keeps observations whose quote appears in the learner turn they name. An answer with none is rejected with `422` and nothing is stored.
4. The response contains the stored observations and how many were left out. The screen shows each one under the turn it refers to.

The screen shows whether the review is waiting for an answer, saving, ready, or failed. After a failure the pasted text stays in place, so the learner can fix it or try again.

## Provider behavior

The adapter follows the current [OpenAI Live API](https://developers.openai.com/api/reference/typescript/resources/live): WebRTC session creation starts the session, and `session.started` signals readiness; the browser does not send another `session.start`. Current Live sessions do not emit an opening-audio-completed event. The implementation therefore does not invent a timing delay or claim exact turn-state precision: the microphone is disabled through connection startup, then enabled when the ready session is asked to open the conversation, as required by the provider's greeting guidance. `session.commentary.appended` is treated only as command acceptance; the first assistant output transcript delta is the available evidence that opening output has begun, not that playback has finished.
