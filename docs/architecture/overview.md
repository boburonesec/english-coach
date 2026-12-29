# Architecture overview

English Coach is a modular monolith. The API and worker are separate runtime processes from the web application, but backend product logic remains one deployable codebase with explicit module boundaries—not a collection of services.

## Logical modules

- **RealtimeSession** establishes and controls a realtime session, including provider authorization and lifecycle events. It does not proxy media.
- **Conversation** owns the conversation record and finalization lifecycle.
- **Topic** selects and describes useful conversation choices.
- **Review** checks and records observations about a completed session.
- **Coaching** selects one to three priorities and creates focused practice.
- **Learner** maintains evidence-backed beliefs about current capability and future recall needs.

The implemented modules are **Topic**, **RealtimeSession**, **Conversation**, and **Review**. `GET /topics/options` returns a deterministic, curated catalogue of exactly three choices—one each for work, opinion, and personal story. Selection remains local to the web app until a realtime session actually needs the selected topic ID.

These are planned boundaries, not empty modules to generate before behavior exists. Conversation Partner, Session Reviewer, Learning Coach, and Learner Model are separate AI responsibilities inside these boundaries; they are not separate services.

```mermaid
flowchart LR
    Web[Web browser] -->|control and data| API[Backend control plane]
    API -->|short-lived authorization and signaling| AI[Realtime AI provider]
    Web <-->|WebRTC media| AI
    API --> DB[(PostgreSQL)]
    Web -.->|learner copies request and answer| Chat[AI chat chosen by the learner]
```

The realtime path remains lightweight. The browser carries audio directly to OpenAI Live over WebRTC, while the backend protects credentials, resolves the selected topic, and exchanges the browser's SDP offer for a provider SDP answer. When the session ends, the browser submits the transcript to the Conversation module, which stores it in PostgreSQL. A conversation held in another AI chat can be pasted in and stored through the same module, marked as `pasted`. The learner can then have the conversation reviewed in an AI chat of their choice and paste the answer back; the Review module checks and stores it. The application makes no AI call for this ([ADR 005](../adr/005-learner-carried-review.md)). Coaching and learner-state updates remain later work outside the realtime hot path.
